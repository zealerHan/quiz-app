// test/quizText.test.js
//
// 答题文本处理测试（2026-11-29 加）
//
// 为什么加这个文件：
//   2026-11-29 白天 4 名乘务员全部卡在「录完第 1 题点提交」，
//   根因是 43db923 把反馈面板抽成 QuizFeedback 时漏搬 CIRCLE_NUMS，
//   面板一渲染就 ReferenceError → ErrorBoundary → 这一轮 0% 完成。
//   当天 8 次部署、md5 一致、容器 healthy、公网 200 全部通过，
//   没有一个环节拦得住 —— 因为答题链路根本没有测试。
//
// 覆盖：
//   ① splitToItems / hasOverlap 的语义（决定「答对哪些点」，业务核心）
//   ② CIRCLE_NUMS 常量本身
//   ③ QuizFeedback 真渲染（见 quizFeedback.render.test.jsx，防的正是今天这类
//      「抽组件漏搬依赖」，那个文件要用 JSX 所以单独放）
//
// 跑法（纯 JS，不需要 JSX 编译）：
//   node --test test/quizText.test.js

import { test, describe } from "node:test";
import assert from "node:assert";

import { splitToItems, hasOverlap, CIRCLE_NUMS } from "../src/screens/quizText.js";

// ─── ① splitToItems：标准答案拆成分点 ─────────────────────────
describe("splitToItems — 标准答案拆点", () => {
  test("分号分隔的编号步骤，剥掉 1. / 2. 前缀", () => {
    const items = splitToItems("1.重大；2.较大；3.一般");
    assert.deepEqual(items, ["重大", "较大", "一般"]);
  });

  test("内联编号（无分号）也能拆开", () => {
    const items = splitToItems("1.风险等级划分2.由什么决定");
    assert.equal(items.length, 2);
    assert.ok(items[0].includes("风险等级"));
  });

  test("句号分隔的句子被拆开", () => {
    const items = splitToItems("第一点内容。第二点内容。");
    assert.deepEqual(items, ["第一点内容", "第二点内容"]);
  });

  test("换行分隔", () => {
    const items = splitToItems("第一行\n第二行");
    assert.deepEqual(items, ["第一行", "第二行"]);
  });

  test("单句不拆（长度 <= 50）", () => {
    const items = splitToItems("风险等级由发生风险事件可能性和后果严重程度的组合决定");
    assert.equal(items.length, 1);
  });

  test("超长句按逗号拆成 <= 50 字的块", () => {
    const long = "甲".repeat(30) + "，" + "乙".repeat(30) + "，" + "丙".repeat(30);
    const items = splitToItems(long);
    assert.ok(items.length > 1, "超长句应被拆开");
    assert.ok(items.every((s) => s.length <= 51), "拆完不应超过 50 字左右");
  });

  test("空字符串返回空数组", () => {
    assert.deepEqual(splitToItems(""), []);
  });

  test("null / undefined 不崩，返回空数组", () => {
    assert.deepEqual(splitToItems(null), []);
    assert.deepEqual(splitToItems(undefined), []);
  });

  test("纯空白返回空数组", () => {
    assert.deepEqual(splitToItems("   \n  "), []);
  });

  test("连续分隔符不产生空项", () => {
    const items = splitToItems("甲；；乙");
    assert.ok(items.every((x) => x.trim().length > 0), "不应有空项: " + JSON.stringify(items));
  });

  test("最多返回 10 项（圈号只有 10 个）", () => {
    const many = Array.from({ length: 20 }, (_, i) => `第${i + 1}点`).join("；");
    const items = splitToItems(many);
    assert.ok(items.length <= 10, `应 <= 10 项，实际 ${items.length}`);
  });
});

// ─── ② hasOverlap：作答是否覆盖某个标准点 ──────────────────────
// 签名：hasOverlap(item, points)  item=用户说的整段话  points=标准点数组
describe("hasOverlap — 作答与标准点比对", () => {
  test("作答包含标准点前 4 字即命中", () => {
    const points = ["风险等级从高到低划分"];
    assert.equal(hasOverlap("风险等级从高到低划分为重大较大一般较小", points), true);
  });

  test("完全不相关不命中", () => {
    const points = ["风险等级从高到低划分"];
    assert.equal(hasOverlap("今天天气不错", points), false);
  });

  test("多标准点，命中任意一个即 true", () => {
    const points = ["答案甲", "答案乙", "答案丙"];
    assert.equal(hasOverlap("我说的是答案乙的内容", points), true);
  });

  test("空作答不命中", () => {
    assert.equal(hasOverlap("", ["某个标准点"]), false);
  });

  test("空 points 数组不命中", () => {
    assert.equal(hasOverlap("任意作答内容", []), false);
  });

  test("null / undefined 不崩", () => {
    assert.equal(hasOverlap(null, ["某点"]), false);
    assert.equal(hasOverlap("内容", null), false);
    assert.equal(hasOverlap("内容", undefined), false);
  });

  test("标准点太短（<2字）不参与匹配", () => {
    // 单个字做 key 会导致任何话都命中，必须挡掉
    assert.equal(hasOverlap("甲乙丙丁", ["甲"]), false);
  });

  test("标点空格被忽略（比对前会清掉）", () => {
    const points = ["风险，等级"];
    assert.equal(hasOverlap("这里说了风险等级的事情", points), true);
  });
});

// ─── ③ CIRCLE_NUMS 常量 ──────────────────────────────────────
describe("CIRCLE_NUMS — 圈号常量（2026-11-29 出事的地方）", () => {
  test("能被导入（不是 undefined）", () => {
    assert.ok(CIRCLE_NUMS !== undefined, "CIRCLE_NUMS 未导出 —— 这正是 2026-11-29 的故障");
    assert.ok(Array.isArray(CIRCLE_NUMS), "CIRCLE_NUMS 应该是数组");
  });

  test("有 10 个圈号，从 ① 到 ⑩", () => {
    assert.equal(CIRCLE_NUMS.length, 10);
    assert.equal(CIRCLE_NUMS[0], "①");
    assert.equal(CIRCLE_NUMS[9], "⑩");
  });

  test("每个索引都有值（反馈面板就是这样按下标取的）", () => {
    for (let i = 0; i < 10; i++) {
      assert.ok(CIRCLE_NUMS[i], `CIRCLE_NUMS[${i}] 不该是空`);
    }
  });

  test("越界返回 undefined（不会抛异常）", () => {
    assert.equal(CIRCLE_NUMS[10], undefined);
    assert.equal(CIRCLE_NUMS[100], undefined);
  });
});
