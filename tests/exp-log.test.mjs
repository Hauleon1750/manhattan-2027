import assert from "node:assert/strict";
import test from "node:test";
import { expLog, validBase } from "../src/math/exp-log.ts";

const bases = [
  0.000001, 0.1, 0.5, 0.999999, 1.000001, 1.1, 2, 10, 99.123456, 100,
];
function near(actual, expected, epsilon = 1e-12) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon * Math.max(1, Math.abs(expected)),
    actual + " ≠ " + expected,
  );
}

test("指数与对数 · 底数为正且不等于 1，真数为正", () => {
  for (const a of [-Infinity, -2, -0, 0, 1, Infinity, NaN]) {
    assert.equal(validBase(a), false);
    assert.throws(() => expLog(a), RangeError);
  }
  for (const a of bases) {
    assert.equal(validBase(a), true);
    for (const x of [-1, 0, -Infinity, NaN, Infinity])
      assert.throws(() => expLog(a).logarithm(x), RangeError);
  }
});

test("指数与对数 · 定点及交换坐标的对应点精确落在两条曲线上", () => {
  for (const a of bases) {
    const { exponential, logarithm } = expLog(a);
    assert.equal(exponential(0), 1);
    assert.equal(logarithm(1), 0);
    assert.equal(exponential(1), a);
    assert.equal(logarithm(a), 1);
    near(exponential(-1), 1 / a);
    near(logarithm(1 / a), -1, 2e-10);
  }
});

test("指数与对数 · 双向复合还原自变量，包括紧邻 1 的六位小数", () => {
  for (const a of bases) {
    const { exponential, logarithm } = expLog(a);
    for (let i = -80; i <= 80; i++) {
      const t = i / 10;
      const y = exponential(t);
      assert.ok(y > 0 && Number.isFinite(y));
      near(logarithm(y), t, 3e-10);
      if (t > 0) near(exponential(logarithm(t)), t);
    }
  }
});

test("指数与对数 · 两函数在各自定义域内同增同减，跨过 1 同时改变方向", () => {
  for (const a of bases) {
    const { increasing, exponential, logarithm } = expLog(a);
    assert.equal(increasing, a > 1);
    for (const f of [exponential, logarithm]) {
      for (const x of [0.1, 0.5, 1, 2, 3]) {
        assert.equal(Math.sign(f(x + 0.1) - f(x)), a > 1 ? 1 : -1);
      }
    }
    const direction = increasing ? -1 : 1;
    assert.ok(exponential(direction * 10) > 0);
    assert.ok(exponential(direction * 10) < exponential(direction));
    assert.ok(logarithm(0.000001) * direction > logarithm(0.1) * direction);
  }
});
