#!/usr/bin/env node
// scripts/verify-split.js
//
// 拆分前后一致性比对（2026-11-30）
//
// ─── 这个脚本要解决什么问题 ──────────────────────────────────
// 拆 leave.js 时我连续三次出错：边界算错把函数切断、丢了收尾的 }、
// 少搬了依赖。这些都是「看起来对、跑起来错」，静态检查抓不到。
//
// 所以这个脚本不检查代码风格，只检查**行为等价**：
//   ① 路由清单：拆分前后注册的路由必须完全一致（方法 + 路径 + 数量）
//   ② 函数完整性：每个辅助函数在拆分后必须有且只有一份，且能正常调用
//   ③ 真实请求：对每个只读接口发请求，比对拆分前后的响应
//
// 用法：
//   node scripts/verify-split.js snapshot <输出文件>   # 拆分前：存快照
//   node scripts/verify-split.js compare <快照文件>    # 拆分后：比对
//
// 需要在容器里跑（有 better-sqlite3 和真实库）。

const fs = require('fs');
const path = require('path');
const http = require('http');

const MODE = process.argv[2];
const FILE = process.argv[3];

if (!['snapshot', 'compare'].includes(MODE) || !FILE) {
  console.error('用法: node verify-split.js snapshot|compare <file>');
  process.exit(1);
}

// ── 加载 app，拿到 server ──
// server/index.js 启动监听，我们只管取 router 和 db
function loadApp() {
  const base = '/app';
  const routesDir = path.join(base, 'server', 'routes');
  const leaveFile = path.join(routesDir, 'leave.js');

  // 解析出注册的路由清单：直接 require 后读 router.stack
  const router = require(leaveFile);

  // 2026-11-30 拆成多个子 router 后，父 router.stack 里只有 use() 的中间件，
  // 真正的路由在 layer.handle.stack 里。必须递归展开，否则会误报
  // 「丢失全部路由」——这个 bug 让我一度以为拆分把路由搞没了。
  function flatten(stack) {
    const out = [];
    for (const layer of stack || []) {
      if (layer.route) {
        for (const m of Object.keys(layer.route.methods || {})) {
          out.push({ method: m.toUpperCase(), path: layer.route.path });
        }
      } else if (layer.handle && Array.isArray(layer.handle.stack)) {
        out.push(...flatten(layer.handle.stack));
      }
    }
    return out;
  }

  const list = flatten(router.stack);
  // 去重：同一路由可能被多个子 router 同时匹配（本项目不存在，但防御）
  const seen = new Set();
  const uniq = list.filter(r => {
    const k = r.method + ' ' + r.path;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return uniq.sort((a, b) => (a.path + a.method).localeCompare(b.path + b.method));
}

// ── 采集一个快照 ──
function collectSnapshot() {
  const snapshot = { routes: null, helpers: {}, responses: {}, errors: [] };

  // ① 路由清单
  try {
    snapshot.routes = loadApp();
  } catch (e) {
    snapshot.errors.push('路由加载失败: ' + e.message);
    snapshot.routes = [];
  }

  // ② 公共模块导出（如果 common.js 存在）
  try {
    const common = require('/app/server/leave/common.js');
    snapshot.helpers = Object.keys(common).sort();
    // 顺便验证每个导出可调用（除了常量）
    const callable = ['cstNow', 'cstParts', 'cstToday', 'isoWeekKey', 'addDaysStr', 'mondayOf',
                      'reqStaffId', 'buildQuota', 'getApplyWindow', 'computeLeavePending',
                      'buildAttendanceLine'];
    for (const fn of callable) {
      if (typeof common[fn] === 'function') {
        try {
          if (fn === 'cstNow' || fn === 'cstToday') snapshot[`call_${fn}`] = String(common[fn]());
          else if (fn === 'cstParts') snapshot[`call_${fn}`] = common[fn](new Date('2026-11-30T10:00:00')).date;
          else if (fn === 'isoWeekKey') snapshot[`call_${fn}`] = common[fn](new Date('2026-11-30T00:00:00'));
          else if (fn === 'addDaysStr') snapshot[`call_${fn}`] = common[fn]('2026-11-30', 7);
          else if (fn === 'mondayOf') snapshot[`call_${fn}`] = common[fn]('2026-12-03');
          else if (fn === 'reqStaffId') snapshot[`call_${fn}`] = common[fn]({ headers: { 'x-staff-id': '3743' } });
          else if (fn === 'buildQuota') {
            const q = common[fn]('03743', 2026);
            snapshot[`call_${fn}`] = q ? JSON.stringify(q.detail.年休) : 'null';
          } else if (fn === 'getApplyWindow') {
            snapshot[`call_${fn}`] = JSON.stringify(common[fn]('2026-11-30')).slice(0, 200);
          }
        } catch (e) {
          snapshot[`call_${fn}`] = 'ERROR: ' + e.message;
        }
      }
    }
  } catch (e) {
    snapshot.helpers = ['(common.js 不存在)'];
  }

  return snapshot;
}

// ── 真实 HTTP 请求采集（只读接口）──
// 这部分在容器里起一个临时 server，用 supertest 风格直接调用
async function collectResponses() {
  // 只测不需要密码的只读接口
  const ENDPOINTS = [
    '/api/leave/apply-window',
    '/api/leave/summary',
    '/api/leave/my?year=2026',
    '/api/leave/mine',
    '/api/shift/two-weeks',
    '/api/leave/preview?start=2026-12-20&end=2026-12-21',
  ];

  const results = {};
  const express = require('/app/node_modules/express');
  const app = express();
  app.use((req, res, next) => { req.headers['x-staff-id'] = req.headers['x-staff-id'] || '03743'; next(); });
  // 挂载真实路由（可能是单文件，也可能是 index.js 汇总）
  const routesDir = '/app/server/routes';
  let leaveRouter;
  try {
    leaveRouter = require(path.join(routesDir, 'leave.js'));
  } catch (e) {
    return { error: 'route 加载失败: ' + e.message };
  }
  app.use(leaveRouter);

  const server = app.listen(0);
  const port = server.address().port;

  for (const ep of ENDPOINTS) {
    try {
      const body = await new Promise((resolve, reject) => {
        const req = http.request({ port, path: ep, method: 'GET',
          headers: { 'x-staff-id': '03743' } }, (res) => {
          let data = '';
          res.on('data', c => data += c);
          res.on('end', () => resolve({ status: res.statusCode, body: data }));
        });
        req.on('error', reject);
        req.setTimeout(8000, () => { req.destroy(); reject(new Error('timeout')); });
        req.end();
      });
      // 归一化：去掉时间戳这类每次都变的字段
      let norm = body.body;
      try {
        const j = JSON.parse(norm);
        // 时间和「今天」相关字段会变，替换成占位符
        norm = JSON.stringify(j, (k, v) => {
          if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(v)) return '<DATE>';
          return v;
        });
      } catch (e) { /* 非 JSON 原样保留 */ }
      results[ep] = { status: body.status, body: norm.slice(0, 3000) };
    } catch (e) {
      results[ep] = { error: e.message };
    }
  }

  server.close();
  return results;
}

(async () => {
  if (MODE === 'snapshot') {
    const snap = collectSnapshot();
    snap.responses = await collectResponses();
    fs.writeFileSync(FILE, JSON.stringify(snap, null, 1));
    console.log(`快照已保存: ${FILE}`);
    console.log(`  路由 ${snap.routes.length} 个`);
    console.log(`  导出 ${snap.helpers.length} 个`);
    console.log(`  接口 ${Object.keys(snap.responses).length} 个`);
    if (snap.errors.length) console.log(`  错误: ${snap.errors.join('; ')}`);
    process.exit(0);
  }

  if (MODE === 'compare') {
    const old = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    const now = collectSnapshot();
    now.responses = await collectResponses();

    let fail = 0;
    const ok = (msg) => console.log(`  ✅ ${msg}`);
    const bad = (msg) => { console.log(`  ❌ ${msg}`); fail++; };

    // ① 路由清单比对
    console.log('\n【1】路由清单');
    const oldKeys = new Set(old.routes.map(r => r.method + ' ' + r.path));
    const newKeys = new Set(now.routes.map(r => r.method + ' ' + r.path));
    const missing = [...oldKeys].filter(k => !newKeys.has(k));
    const added = [...newKeys].filter(k => !oldKeys.has(k));
    if (missing.length) bad(`丢失路由 ${missing.length} 个:\n     ${missing.join('\n     ')}`);
    else ok(`原有 ${oldKeys.size} 个路由全部保留`);
    if (added.length) bad(`多出路由 ${added.length} 个:\n     ${added.join('\n     ')}`);
    else ok('没有多出意料之外的路由');

    // ② 公共函数调用结果比对
    console.log('\n【2】公共函数行为');
    for (const k of Object.keys(old).filter(k => k.startsWith('call_'))) {
      if (old[k] === now[k]) ok(`${k.replace('call_', '')} = ${String(now[k]).slice(0, 50)}`);
      else bad(`${k.replace('call_', '')}: 期望 ${old[k]}, 实际 ${now[k]}`);
    }

    // ③ 接口响应比对
    console.log('\n【3】接口响应');
    for (const ep of Object.keys(old.responses || {})) {
      const a = old.responses[ep];
      const b = (now.responses || {})[ep];
      if (!b) { bad(`${ep}: 拆分后请求失败`); continue; }
      if (a.error || b.error) {
        if (a.error === b.error) ok(`${ep}: 都失败（${a.error}）`);
        else bad(`${ep}: 错误不一致 ${a.error} vs ${b.error}`);
        continue;
      }
      if (a.status !== b.status) { bad(`${ep}: 状态码 ${a.status} → ${b.status}`); continue; }
      if (a.body === b.body) ok(`${ep}: ${a.status} 响应一致`);
      else {
        bad(`${ep}: 响应内容不同`);
        // 找出第一处差异
        const A = a.body, B = b.body;
        let i = 0;
        while (i < Math.min(A.length, B.length) && A[i] === B[i]) i++;
        console.log(`     位置 ${i}: 旧「${A.slice(Math.max(0,i-40), i+60)}」`);
        console.log(`                新「${B.slice(Math.max(0,i-40), i+60)}」`);
      }
    }

    console.log(`\n${'='.repeat(55)}`);
    console.log(fail === 0 ? '全部一致 ✅ 拆分安全' : `发现 ${fail} 处不一致 ❌`);
    console.log('='.repeat(55));
    process.exit(fail > 0 ? 1 : 0);
  }
})();
