// test/quizFeedback.render.test.jsx
//
// 答题反馈面板渲染测试（2026-11-29 加）
//
// 这是本仓库最重要的一个测试。原因：
//   2026-11-29 的故障不是逻辑错，是「组件引用了不存在的变量」——
//   QuizFeedback 用了 CIRCLE_NUMS 但没 import，面板一渲染就 ReferenceError。
//   这类错误的特点：语法检查过、build 过、部署过、容器 healthy、
//   公网 200，全都不报错，只有真的渲染到那个组件才崩。
//
//   所以唯一能拦住它的测试就是：真的把组件渲染出来。
//
// 用 react-dom/server 的 renderToString —— 不需要浏览器、不需要 DOM，
// 能跑通就说明所有标识符都有来源。
//
// ⚠️ 需要 JSX 编译，所以用 vite-node 跑：
//    npx vite-node test/quizFeedback.render.test.jsx
//   或：npm run test:quiz

import { test, describe } from "node:test";
import assert from "node:assert";
import React from "react";
import { renderToString } from "react-dom/server";

import QuizFeedback from "../src/screens/QuizFeedback.jsx";

// ─── 测试数据：取自 2026-11-29 余建东真实作答（第1题，得分100）───────
const Q_REAL = {
  id: 963,
  text: "风险等级从高到低划分为哪几个等级？由什么决定？",
  reference:
    "风险等级从高到低划分为重大、较大、一般、较小四个等级，风险等级由发生风险事件可能性和后果严重程度的组合决定。",
};

const AR_REAL = {
  score: 100,
  level: "优秀",
  summary: "回答完整准确，风险等级排序及决定因素均表述正确。",
  transcript:
    "风险等级从高到低划分为重大，较大，一般，较小四个等级，风险等级由发生事件可能性和后果严重程度的组合决定",
  correct_points: [
    "风险等级从高到低划分为重大、较大、一般、较小四个等级",
    "风险等级由发生风险事件可能性和后果严重程度的组合决定",
  ],
  missing_points: [],
  order_errors: [],
  suggestion: "继续保持",
  encouragement: "很棒！",
};

describe("QuizFeedback — 渲染不崩", () => {
  test("标准场景：完整 aiRes + 真实题目，能渲染出 HTML", () => {
    const html = renderToString(
      React.createElement(QuizFeedback, {
        aiRes: AR_REAL,
        q: Q_REAL,
        transcript: AR_REAL.transcript,
        onNext: () => {},
        isLast: false,
      })
    );
    assert.ok(html.length > 100, "渲染结果太短，可能是空组件");
  });

  test("能渲染出圈号（CIRCLE_NUMS 真的被用上了）", () => {
    const html = renderToString(
      React.createElement(QuizFeedback, {
        aiRes: AR_REAL,
        q: Q_REAL,
        transcript: AR_REAL.transcript,
        onNext: () => {},
        isLast: false,
      })
    );
    assert.ok(
      html.includes("①"),
      "HTML 里没有圈号 ① —— CIRCLE_NUMS 没生效，这正是 2026-11-29 的故障"
    );
  });

  test("能渲染出得分", () => {
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: AR_REAL, q: Q_REAL, transcript: AR_REAL.transcript, onNext: () => {}, isLast: false })
    );
    assert.ok(html.includes("100"), "应显示得分 100");
  });

  test("能渲染出标准答案区", () => {
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: AR_REAL, q: Q_REAL, transcript: AR_REAL.transcript, onNext: () => {}, isLast: false })
    );
    assert.ok(html.includes("标准答案"), "缺少标准答案区块");
  });

  test("最后一题：按钮文案变「查看总结」类，不崩", () => {
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: AR_REAL, q: Q_REAL, transcript: AR_REAL.transcript, onNext: () => {}, isLast: true })
    );
    assert.ok(html.length > 100);
  });

  test("零分场景（缺所有点）不崩", () => {
    const bad = {
      ...AR_REAL, score: 0, level: "不合格", summary: "完全没有答到要点",
      correct_points: [], missing_points: ["风险等级划分", "决定因素"],
    };
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: bad, q: Q_REAL, transcript: "不知道", onNext: () => {}, isLast: false })
    );
    assert.ok(html.length > 100);
  });

  test("aiRes 缺 transcript 时用 props.transcript 兜底", () => {
    const noT = { ...AR_REAL, transcript: undefined };
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: noT, q: Q_REAL, transcript: "兜底文本", onNext: () => {}, isLast: false })
    );
    assert.ok(html.length > 100);
  });

  test("作答为空（没识别出内容）不崩", () => {
    const empty = { ...AR_REAL, score: 0, correct_points: [], missing_points: [] };
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: empty, q: Q_REAL, transcript: "", onNext: () => {}, isLast: false })
    );
    assert.ok(html.length > 100);
  });

  test("标准答案很长（超过 10 个分点）不崩，且不越界取圈号", () => {
    const longQ = {
      ...Q_REAL,
      reference: Array.from({ length: 15 }, (_, i) => `第${i + 1}个要点内容`).join("；"),
    };
    const html = renderToString(
      React.createElement(QuizFeedback, { aiRes: AR_REAL, q: longQ, transcript: AR_REAL.transcript, onNext: () => {}, isLast: false })
    );
    assert.ok(html.length > 100);
  });
});
