// test/adminConfig.test.js
//
// 管理员密码配置化测试（2026-12-09）
//
// 为什么测这个：
//   原来 middleware.js 里写死三个人名：
//     [ADMIN1_PASSWORD, '韩颖'], [ADMIN2_PASSWORD, '艾凌风'], [ADMIN3_PASSWORD, '胡鑫']
//   加第 4 个班组长必须改代码重新构建镜像。改成按序号扫描环境变量后，
//   必须验证：
//     1) 老的第 1/2/3 个密码仍然可用（不破坏现有登录）
//     2) 加 ADMIN4_PASSWORD/ADMIN4_NAME 就能多一个管理员，不用改代码
//     3) 空密码绝不入表（2026-11-29 修过的漏洞，不能回归）
//
// 环境说明：本测试**不依赖真实数据库**。
//   middleware.js 已改成延迟取 db（getDb），Mac 上没有 better-sqlite3 原生
//   模块时 getLeaderNames() 会返回空数组而不是崩，所以测试可以用
//   ADMINn_NAME 显式指定姓名来验证映射逻辑。真库相关的断言放在
//   describe 里用条件跳过，避免在没库的机器上假红。

import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert";

import {
  getAdminMap, passwordToName, invalidateAdminMap,
  getLeaderNames, _adminSummary,
} from "../server/middleware.js";

const KEYS = [];
for (let i = 1; i <= 22; i++) KEYS.push(`ADMIN${i}_PASSWORD`, `ADMIN${i}_NAME`);
KEYS.push("ADMIN_PASSWORD");

const saved = {};
beforeEach(() => {
  for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
  invalidateAdminMap();
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  invalidateAdminMap();
});

// 当前环境是否能读库（Mac 上可能没有 better-sqlite3 原生模块）
const HAS_DB = getLeaderNames().length > 0;

describe("管理员配置（密码→姓名）", () => {
  test("三个 ADMINn_PASSWORD 都能登录，姓名按序号对应", () => {
    process.env.ADMIN1_PASSWORD = "pw-a1";
    process.env.ADMIN1_NAME = "甲班长";
    process.env.ADMIN2_PASSWORD = "pw-a2";
    process.env.ADMIN2_NAME = "乙班长";
    process.env.ADMIN3_PASSWORD = "pw-a3";
    process.env.ADMIN3_NAME = "丙班长";
    invalidateAdminMap();

    const map = getAdminMap();
    assert.equal(Object.keys(map).length, 3, "应有 3 个管理员");
    assert.equal(map["pw-a1"], "甲班长");
    assert.equal(map["pw-a2"], "乙班长");
    assert.equal(map["pw-a3"], "丙班长");
  });

  test("加第 4 个管理员只需环境变量，不用改代码", () => {
    process.env.ADMIN1_PASSWORD = "pw-a1";
    process.env.ADMIN1_NAME = "甲";
    process.env.ADMIN4_PASSWORD = "pw-a4";
    process.env.ADMIN4_NAME = "第四位班长";
    invalidateAdminMap();

    const map = getAdminMap();
    assert.equal(Object.keys(map).length, 2);
    assert.equal(map["pw-a4"], "第四位班长", "新增管理员应立即可用");
  });

  test("只给密码不给姓名时仍入表，标记为「管理员N」而非静默丢弃", () => {
    process.env.ADMIN9_PASSWORD = "pw-a9";
    invalidateAdminMap();
    const map = getAdminMap();
    assert.ok(map["pw-a9"], "有密码就必须能登录，不能因为缺姓名就丢掉");
    assert.match(map["pw-a9"], /^管理员/, "缺姓名时应标记出来便于排查");
  });

  test("空密码绝不入表（防止空密码可登录的回归）", () => {
    process.env.ADMIN1_PASSWORD = "";
    process.env.ADMIN2_PASSWORD = "";
    process.env.ADMIN_PASSWORD = "";
    invalidateAdminMap();

    assert.equal(Object.keys(getAdminMap()).length, 0, "全空配置下不应有任何管理员");
    assert.equal(passwordToName(""), null, "空密码必须登录失败");
    assert.equal(passwordToName(null), null);
    assert.equal(passwordToName(undefined), null);
  });

  test("错误密码返回 null，正确密码返回对应姓名", () => {
    process.env.ADMIN1_PASSWORD = "right-pw";
    process.env.ADMIN1_NAME = "甲";
    invalidateAdminMap();
    assert.equal(passwordToName("wrong"), null);
    assert.equal(passwordToName("right-pw"), "甲");
  });

  test("序号可以跳号：只配 ADMIN1 和 ADMIN5 也能识别", () => {
    process.env.ADMIN1_PASSWORD = "pw-a1";
    process.env.ADMIN1_NAME = "甲";
    process.env.ADMIN5_PASSWORD = "pw-a5";
    process.env.ADMIN5_NAME = "戊";
    invalidateAdminMap();

    const map = getAdminMap();
    assert.equal(Object.keys(map).length, 2);
    assert.equal(map["pw-a5"], "戊");
  });

  test("两个序号配同一密码时不崩，后者覆盖前者", () => {
    process.env.ADMIN1_PASSWORD = "same-pw";
    process.env.ADMIN1_NAME = "甲";
    process.env.ADMIN2_PASSWORD = "same-pw";
    process.env.ADMIN2_NAME = "乙";
    invalidateAdminMap();

    const map = getAdminMap();
    assert.equal(Object.keys(map).length, 1, "同一密码只算一个条目");
    assert.equal(map["same-pw"], "乙");
  });

  test("旧的单一 ADMIN_PASSWORD 仍兼容", () => {
    process.env.ADMIN_PASSWORD = "legacy-pw";
    invalidateAdminMap();
    const map = getAdminMap();
    assert.ok(map["legacy-pw"], "老配置必须继续能登录");
  });

  test("invalidateAdminMap 后改环境变量能生效（不用重启进程）", () => {
    process.env.ADMIN1_PASSWORD = "before";
    process.env.ADMIN1_NAME = "甲";
    invalidateAdminMap();
    assert.ok(getAdminMap()["before"]);

    process.env.ADMIN1_PASSWORD = "after";
    process.env.ADMIN1_NAME = "甲";
    assert.ok(getAdminMap()["before"], "未 invalidate 时应命中缓存");

    invalidateAdminMap();
    assert.equal(getAdminMap()["before"], undefined, "invalidate 后旧密码应失效");
    assert.ok(getAdminMap()["after"], "invalidate 后新密码应生效");
  });

  test("_adminSummary 不泄露密码本身", () => {
    process.env.ADMIN1_PASSWORD = "super-secret-pw";
    process.env.ADMIN1_NAME = "测试甲";
    invalidateAdminMap();

    const s = _adminSummary();
    assert.equal(s.count, 1);
    assert.deepEqual(s.names, ["测试甲"]);
    assert.ok(!JSON.stringify(s).includes("super-secret-pw"), "摘要里绝不能出现密码明文");
  });

  test("模块加载不碰数据库（改成延迟取 db 的回归防护）", () => {
    // 这条防的是「又有人把 db.prepare 挪回模块顶层」——
    // 那会导致无数据库环境下 import 就崩，单元测试无法进行。
    // 现在 import 已经成功（本文件跑起来就是证明），这里再确认
    // 在没有 ADMIN 配置时不抛异常。
    delete process.env.ADMIN1_PASSWORD;
    invalidateAdminMap();
    assert.doesNotThrow(() => getAdminMap(), "空配置下构建映射不该抛异常");
    assert.doesNotThrow(() => getLeaderNames(), "读不到库时应返回空数组而非抛异常");
  });
});

describe("班组长顺序来自数据库，不来自硬编码数组", { skip: HAS_DB ? false : "本机无 better-sqlite3 原生模块，跳过真库断言" }, () => {
  test("getLeaderNames 返回的姓名与 staff 表 is_leader=1 一致", async () => {
    // 注意：本测试文件是 ESM（顶层用 import），ESM 里没有 require，
    // 必须用动态 import。写 require 会直接报 ReferenceError（踩过）。
    const { db } = await import("../server/db.js");
    const expected = db.prepare(`
      SELECT COALESCE(real_name, name) nm FROM staff
      WHERE COALESCE(is_leader,0)=1
      ORDER BY CASE WHEN rotation_order IS NULL THEN 1 ELSE 0 END, rotation_order,
               COALESCE(roster_seq,999), id
    `).all().map(r => r.nm);
    assert.deepEqual(getLeaderNames(), expected);
  });

  test("ADMINn_PASSWORD 不给 NAME 时，回退到数据库第 n 位班组长", () => {
    const leaders = getLeaderNames();
    assert.ok(leaders.length >= 2, "真库里应有至少 2 位班组长");

    process.env.ADMIN1_PASSWORD = "db-fallback-1";
    process.env.ADMIN2_PASSWORD = "db-fallback-2";
    invalidateAdminMap();

    const map = getAdminMap();
    assert.equal(map["db-fallback-1"], leaders[0], "ADMIN1 应对应第 1 位班组长");
    assert.equal(map["db-fallback-2"], leaders[1], "ADMIN2 应对应第 2 位班组长");
  });
});
