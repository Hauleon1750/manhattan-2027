import test from "node:test";
import assert from "node:assert/strict";
import { solveComplex } from "../src/math/complex.ts";
import { v } from "../src/math/vectors.ts";
import {
  complexText,
  complexReadout,
  powerName,
} from "../src/models/complex-lesson.ts";

const show = (op, values, focus, n) =>
  complexReadout(solveComplex(op, values, focus, n));

test("复数读数 · i 的系数为 ±1 时简写，虚部不带 i，零没有负号", () => {
  for (const [x, y, label] of [
    [0, 0, "0"],
    [-0, -1, "−i"],
    [0, 1, "i"],
    [-1, 0, "−1"],
    [3, 1, "3 + i"],
    [3, -1, "3 − i"],
    [-2, -3, "−2 − 3i"],
    [0, 0.000001, "0.000001i"],
  ])
    assert.equal(complexText(v(x, y)), label);
  const m = show("add", [0, -1, 0, 0]);
  assert.equal(m.first.kind, "负虚轴 · 纯虚数（虚数）");
  assert.equal(m.second.kind, "原点 · 零（实数）");
  assert.equal(m.first.components, "实部 0，虚部 −1");
});

test("复数读数 · 相等比较与负号括号、完整乘积、共轭积", () => {
  const s = show("subtract", [1, -3, 1, -2]);
  assert.match(s.equality, /实部相等，虚部不等/);
  assert.match(s.steps[2], /−3 − \(−2\) = −1/);
  assert.equal(s.answer, "−i");
  const m = show("multiply", [100, 99.999999, 99.999998, 99.999999]);
  assert.match(m.answer, /^−0\.000000000001 \+ /);
  assert.match(m.first.identity, /19999\.999800000001$/);
  assert.match(m.geometry, /逆时针/);
  assert.match(show("conjugate", [0, 0, 3, -4], "b").steps[2], /25/);
});

test("复数读数 · 除数共轭、分母实数化与约分保留精确结果", () => {
  const q = show("divide", [3, 2, 1, -1]);
  assert.match(q.steps[0], /1 \+ i/);
  assert.match(q.steps[1], /分母.*= 2/);
  assert.match(q.steps[2], /分子.*1 \+ 5i/);
  assert.equal(q.answer, "1/2 + 5i/2");
  assert.equal(show("divide", [0, -1, 3, 0]).answer, "−i/3");
  assert.equal(show("divide", [3, 1, -1, 2]).answer, "−1/5 − 7i/5");
  assert.equal(show("divide", [1, 2, 1, 2]).answer, "1");
  assert.match(
    show("divide", [100, 99.999999, 99.999999, 99.999998]).answer,
    /\+ i\/\d+$/,
  );
});

test("复数读数 · 除零、乘零以及实轴上的共轭重合", () => {
  for (const a of [0, 1]) {
    const q = show("divide", [a, 0, 0, 0]);
    assert.equal(q.answer, "无定义");
    assert.match(q.summary, /除数为零/);
    assert.doesNotMatch(JSON.stringify(q), /Infinity|NaN|undefined|\/0/);
  }
  assert.match(show("multiply", [3, 4, 0, 0]).geometry, /原点/);
  assert.match(show("multiply", [0, 0, 3, 4]).geometry, /原点/);
  assert.match(show("conjugate", [-1, 0, 2, 3]).geometry, /重合/);
});

test("复数读数 · i 的指数、余数、四次循环与实际旋转", () => {
  assert.equal(powerName(2027), "i²⁰²⁷");
  const r = show("power", [2, 1, 3, 0], "a", 2027);
  assert.equal(r.answer, "1 − 2i");
  assert.match(r.steps[0], /2027 = 4 × 506 \+ 3/);
  assert.match(r.steps[1], /−i/);
  assert.match(r.geometry, /270°/);
  assert.equal(show("power", [2, 1, 3, 0], "a", 0).answer, "2 + i");
});
test("复数读数 · 模长近整数不误用等号，坐标保留计算末位", () => {
  const m = show("multiply", [100, 0.000001, 100, 0.000001]);
  assert.match(m.first.modulus, /≈ 100$/);
  assert.match(m.geometry, /模乘以约 100/);
  assert.match(m.point, /9999\.999999999999/);
  assert.match(show("add", [3, 4, 0, 0]).first.modulus, / = 5$/);
});
