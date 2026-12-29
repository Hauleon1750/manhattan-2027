import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeDerivative as analyze,
  approachSteps,
  functionValue,
  presets,
} from "../src/math/derivative.ts";

function close(value, expected, scale = 1e-12) {
  assert.ok(
    Number.isFinite(value) &&
      Math.abs(value - expected) <= scale * Math.max(1e-30, Math.abs(expected)),
    value + " 与 " + expected + " 不符",
  );
}
function ratio(reading, numerator, denominator = 1n) {
  assert.equal(reading.exact.num, numerator);
  assert.equal(reading.exact.den, denominator);
  assert.equal(reading.value, Number(numerator) / Number(denominator));
}

test("导数 · 一次函数在任意方向的非零差商都等于解析斜率", () => {
  for (const h of [-8, -0.000001, 0.25, 8]) {
    const m = analyze("linear", -1.5, h);
    ratio(m.pY, -2n);
    ratio(m.secant, 2n);
    ratio(m.derivative, 2n);
    ratio(m.intercept, 1n);
    close(m.delta.value, 2 * h);
  }
});
test("导数 · 二次函数保留差商与极限的差异，左右两侧独立验算", () => {
  for (const h of [-1, -0.5, -0.1, -0.000001, 0.000001, 0.1, 0.5, 1]) {
    const m = analyze("square", 1, h);
    close(m.qY.value, (1 + h) ** 2);
    close(m.delta.value, h * (2 + h));
    close(m.secant.value, 2 + h);
    ratio(m.derivative, 2n);
    ratio(m.intercept, -1n);
  }
  ratio(analyze("square", -0.3, 0.6).secant, 0n);
  ratio(analyze("square", 0.1, 0.2).qY, 9n, 100n);
});
test("导数 · 三次函数的水平切线，六位小数增量与十八位小数函数差", () => {
  const m = analyze("cube", 0, -0.000001);
  ratio(m.delta, -1n, 10n ** 18n);
  ratio(m.secant, 1n, 10n ** 12n);
  ratio(m.derivative, 0n);
  ratio(m.intercept, 0n);
  const left = analyze("cube", -2, -0.5);
  ratio(left.derivative, 12n);
  ratio(left.intercept, 16n);
  ratio(left.secant, 61n, 4n);
});
test("导数 · h 为零时两点重合，差商无定义，切线独立保留", () => {
  for (const id of Object.keys(presets)) {
    const m = analyze(id, 1, 0);
    assert.equal(m.secant, null);
    assert.equal(m.q, 1);
    ratio(m.delta, 0n);
    assert.deepEqual(m.pY, m.qY);
    assert.ok(m.derivative);
  }
});
test("导数 · 绝对值原点的左右斜率不同，不生成虚假的水平切线", () => {
  for (const h of [-1, -0.000001, 0, 0.000001, 1]) {
    const m = analyze("absolute", 0, h);
    assert.ok(m.corner);
    assert.equal(m.derivative, null);
    assert.equal(m.intercept, null);
    if (h) ratio(m.secant, BigInt(Math.sign(h)));
    else assert.equal(m.secant, null);
  }
  ratio(analyze("absolute", -0.000001, 0.000002).secant, 0n);
  ratio(analyze("absolute", -0.000001, 0.000002).derivative, -1n);
  ratio(analyze("absolute", 0.000001, -0.000002).derivative, 1n);
});
test("导数 · 反比例的断点和跨支割线，与缺少单个端点区分", () => {
  const m = analyze("reciprocal", -2, 3);
  assert.equal(m.crossesBreak, true);
  ratio(m.secant, 1n, 2n);
  ratio(m.derivative, -1n, 4n);
  ratio(m.intercept, -1n);
  const noQ = analyze("reciprocal", 0.3, -0.3);
  assert.equal(noQ.q, 0);
  assert.equal(noQ.qY, null);
  assert.equal(noQ.secant, null);
  assert.equal(noQ.delta, null);
  ratio(noQ.derivative, -100n, 9n);
  const noP = analyze("reciprocal", 0, -1);
  assert.equal(noP.pY, null);
  assert.equal(noP.derivative, null);
  assert.equal(noP.secant, null);
  ratio(noP.qY, -1n);
  ratio(analyze("reciprocal", 0.000001, 0.000001).derivative, -1000000000000n);
});
test("导数 · 对数仅在正半轴有意义，对极小增量稳定求差", () => {
  for (const [x, h] of [
    [0, 0],
    [-1, 2],
    [0.7, -0.7],
    [0.2, -0.3],
  ]) {
    const m = analyze("log", x, h);
    assert.equal(m.delta, null);
    assert.equal(m.secant, null);
    assert.equal(!!m.derivative, x > 0);
  }
  const m = analyze("log", 3, 0.000001);
  ratio(m.derivative, 1n, 3n);
  close(m.secant.value, Math.log1p(0.000001 / 3) * 1e6);
  close(analyze("log", 4, -3.999999).delta.value, Math.log(0.000001 / 4));
  ratio(analyze("log", 1, 1).pY, 0n);
});
test("导数 · 指数与正弦按解析公式求导，差商避免相近函数值直接相减", () => {
  for (const x of [-4, -0.000001, 0, 1.570796, 4]) {
    for (const h of [-0.000001, 0.000001]) {
      const e = analyze("exp", x, h),
        s = analyze("sin", x, h);
      close(e.derivative.value, Math.exp(x));
      close(e.secant.value, Math.exp(x) * (1 + h / 2 + (h * h) / 6));
      close(s.derivative.value, Math.cos(x));
      close(
        s.secant.value,
        Math.cos(x) - (Math.sin(x) * h) / 2 - (Math.cos(x) * h * h) / 6,
        1e-9,
      );
    }
  }
  ratio(analyze("sin", 0, 1).derivative, 1n);
  ratio(analyze("exp", 0, 1).derivative, 1n);
  assert.equal(analyze("sin", 1, 1).derivative.exact, null);
  assert.equal(analyze("exp", 1, 1).derivative.exact, null);
  close(analyze("sin", 1, -2).secant.value, Math.sin(1));
});
test("导数 · 左右趋近始终保持单侧、非零、单调缩小且不穿越断点", () => {
  for (const id of Object.keys(presets)) {
    for (const x of [
      -4, -0.7, -0.000002, -0.000001, 0, 0.000001, 0.000002, 0.2, 4,
    ]) {
      for (const side of [-1, 1]) {
        const steps = approachSteps(id, x, side);
        const invalid = functionValue(id, x) === null;
        const blocked =
          (id === "log" || id === "reciprocal") && x * side === -0.000001;
        if (invalid || blocked) {
          assert.deepEqual(steps, []);
          continue;
        }
        assert.equal(steps.at(-1), side * 0.000001);
        for (const [i, h] of steps.entries()) {
          assert.equal(Math.sign(h), side);
          if (i) assert.ok(Math.abs(h) < Math.abs(steps[i - 1]));
          const m = analyze(id, x, h);
          assert.ok(m.secant);
          assert.equal(m.crossesBreak, false);
        }
      }
    }
  }
});
test("导数 · 小数精度、双边极值及不合法参数", () => {
  for (const [x, h] of [
    [4.000001, 0],
    [1, 8.000001],
    [1, 1e-7],
    [NaN, 0],
    [Infinity, 0],
    [0, NaN],
  ]) {
    assert.throws(() => analyze("square", x, h), RangeError);
  }
  assert.throws(() => analyze("unknown", 1, 0), RangeError);
  for (const id of Object.keys(presets)) {
    assert.equal(analyze(id, -4, -8).q, -12);
    assert.equal(analyze(id, 4, 8).q, 12);
  }
});
test("导数 · 独立五点差分验证八类函数的解析导数，差商代回两点", () => {
  const functions = {
    linear: (x) => 2 * x + 1,
    square: (x) => x * x,
    cube: (x) => x * x * x,
    reciprocal: (x) => 1 / x,
    exp: Math.exp,
    log: Math.log,
    sin: Math.sin,
    absolute: Math.abs,
  };
  assert.deepEqual(Object.keys(presets).sort(), Object.keys(functions).sort());
  for (const [id, f] of Object.entries(functions)) {
    for (let i = -16; i <= 16; i++) {
      const x = i / 4,
        t = 0.0002;
      if (x === 0 || (id === "log" && x < 0)) continue;
      const derivative =
        (f(x - 2 * t) - 8 * f(x - t) + 8 * f(x + t) - f(x + 2 * t)) / (12 * t);
      for (const h of [-0.127813, 0.147191]) {
        const m = analyze(id, x, h);
        close(m.derivative.value, derivative, 2e-9);
        close(m.pY.value + m.secant.value * h, f(m.q), 1e-10);
        close(m.intercept.value + x * m.derivative.value, f(x), 1e-10);
        close(functionValue(id, x), f(x));
      }
    }
  }
});
