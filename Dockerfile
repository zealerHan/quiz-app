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
    && npm install --omit=dev

# 独立校验：任何一个模块 require 不了就中断构建，防止假成功
RUN node -e "require('better-sqlite3'); console.log('OK better-sqlite3')" \
    && node -e "require('sharp'); console.log('OK sharp')" \
    && node -e "require('express'); console.log('OK express')" \
    && node -e "require('ws'); console.log('OK ws')" \
    && node -e "require('exceljs'); console.log('OK exceljs')"

COPY app/ ./

RUN mkdir -p /app/data /app/logs

EXPOSE 3000

CMD ["node", "server/index.js"]
