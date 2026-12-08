# 乘务系统生产镜像
#
# ═══════════════════════════════════════════════════════════════════════════
# 2026-12-09 改多阶段：镜像自包含前端构建产物
#
# 改之前的问题：app/dist/ 被 .gitignore 挡住（不入库），Dockerfile 直接
#   COPY app/ ./ 从宿主机工作区拿 dist，镜像内不构建前端。结果：
#   · 工作区 dist 残缺 → 重建后首页 Cannot GET /，而容器仍 healthy
#   · 别人 clone 仓库后根本构建不出可用的镜像
#   （2026-12-09 实际踩过：index.html 丢失，线上 404）
#
# 现在：builder 阶段跑 vite build，只把产物 dist/ 拷进运行阶段。
#   运行阶段依然 --omit=dev，所以最终镜像不会因为多装 vite 而变大
#   （vite/react 等开发依赖全部留在 builder 层，不进最终镜像）。
#   代价是构建时间增加（多装一次开发依赖 + 跑 vite）。
# ═══════════════════════════════════════════════════════════════════════════

# ── 阶段 1：构建前端 ───────────────────────────────────────────────────────
FROM node:20-bookworm-slim AS frontend-builder

WORKDIR /build

COPY app/package.json app/package-lock.json ./

# 只装构建前端真正需要的包：react + react-dom + vite + plugin-react。
# 前端源码只 import 了 react / react-dom/client（已核对 src/），
# 后端那些原生模块（better-sqlite3 / sharp / exceljs）一个都用不上。
#
# ⚠️ 必须加 --ignore-scripts：package.json 的 dependencies 里含
#    better-sqlite3 和 sharp，npm install 会顺带装上它们并触发
#    node-gyp 编译（prebuild-install 超时后回退源码编译，而 slim 镜像
#    没有 python3/make/g++）→ 构建失败。2026-12-09 第一次改多阶段时
#    就踩了这个坑。--ignore-scripts 让它们只下载不编译，够用。
#
# ⚠️ 不能只写 `npm install vite @vitejs/plugin-react` 而不带 --ignore-scripts：
#    那样仍然会把 dependencies 全装一遍并编译。
RUN npm config set registry https://registry.npmmirror.com \
    && npm install --no-audit --no-fund --ignore-scripts \
       react@^18.2.0 react-dom@^18.2.0 vite@^5.1.4 @vitejs/plugin-react@^4.2.1

COPY app/index.html app/vite.config.js ./
COPY app/src ./src
COPY app/public ./public

RUN npm run build

# 产物自检：index.html 和它引用的 chunk 必须都在，否则直接中断构建。
# 对应 2026-12-09 那次 404：宁可构建失败，也不要推出一个首页打不开的镜像。
RUN test -s dist/index.html \
    && node -e "\
const fs=require('fs');\
const html=fs.readFileSync('dist/index.html','utf8');\
const refs=[...html.matchAll(/\/assets\/[A-Za-z0-9._-]+\.(?:js|css)/g)].map(m=>m[0]);\
if(!refs.length) throw new Error('dist/index.html 里没有 /assets/ 引用，构建产物异常');\
const missing=refs.filter(r=>!fs.existsSync('dist'+r));\
if(missing.length) throw new Error('index.html 引用了不存在的资源: '+missing.join(', '));\
console.log('OK 前端产物完整, index.html ' + fs.statSync('dist/index.html').size + ' bytes, 引用 ' + refs.length + ' 个资源');\
"

# ── 阶段 2：运行时 ─────────────────────────────────────────────────────────
FROM node:20-bookworm-slim

# 换清华源（Debian 官方源在国内慢，apt update 会拖到十几分钟）
RUN sed -i 's|deb.debian.org|mirrors.tuna.tsinghua.edu.cn|g; s|security.debian.org|mirrors.tuna.tsinghua.edu.cn|g' \
    /etc/apt/sources.list.d/debian.sources 2>/dev/null || true

RUN apt-get update -o Acquire::Retries=3 -o Acquire::http::Timeout=20 \
    && apt-get install -y --no-install-recommends python3 make g++ ca-certificates fonts-noto-cjk fonts-noto-color-emoji fontconfig \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY app/package.json app/package-lock.json ./

# 注意：不要设 npm_config_build_from_source（它是全局开关，会把 sharp 也强推源码编译而失败）
# 默认行为即可：sharp 用官方预编译二进制，better-sqlite3 自动回退源码编译
RUN npm config set registry https://registry.npmmirror.com \
    && npm install --omit=dev \
    && npm cache clean --force

# 独立校验：任何一个模块 require 不了就中断构建，防止假成功
RUN node -e "require('better-sqlite3'); console.log('OK better-sqlite3')" \
    && node -e "require('sharp'); console.log('OK sharp')" \
    && node -e "require('express'); console.log('OK express')" \
    && node -e "require('ws'); console.log('OK ws')" \
    && node -e "require('exceljs'); console.log('OK exceljs')"

COPY app/ ./

# 用 builder 阶段的产物覆盖掉可能跟着 COPY app/ 进来的旧 dist
# （宿主机 dist 已被 .gitignore 挡住，正常不会进上下文，但 .dockerignore 里
#   有人手动放行过类似目录时仍可能混入，覆盖是最稳的）
RUN rm -rf /app/dist
COPY --from=frontend-builder /build/dist ./dist

RUN mkdir -p /app/data /app/logs

# 运行时自检：dist 必须完整，否则容器起来也是 404 白屏。
# 放在构建期而不是启动期，是为了让问题在 deploy 时就暴露。
RUN test -s /app/dist/index.html \
    && echo "OK 运行时 dist 就位: $(ls -1 /app/dist | wc -l) 项, index.html $(stat -c%s /app/dist/index.html) bytes"

EXPOSE 3000

CMD ["node", "server/index.js"]
