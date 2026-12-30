import test from "node:test";
import assert from "node:assert/strict";
import { solveComplex } from "../src/math/complex.ts";
import { polarDot } from "../src/math/dot-product.ts";
import { phaseInput, sine } from "../src/math/sine.ts";
import { solveTriangle } from "../src/math/triangle.ts";
import { solveVectors } from "../src/math/vectors.ts";
import { complexReadout } from "../src/models/complex-lesson.ts";
import { dotReadout } from "../src/models/dot-lesson.ts";
import { identities } from "../src/models/triangle-lesson.ts";
import { roundedPair, steps } from "../src/models/vector-lesson.ts";

// Independent reference for the same cancellation in three different labs.
// cos 15° = sin 75° = √(2 + √3)/2. Rationalise R − S cos 15° twice:
// (R − S cos 15°) · 4(R + S cos 15°)(K + √3 S²) = K² − 3S⁴.
// Subtract integers before converting to Number. The denominator only adds.
const R = 79724391n;
const S = 82536763n;
const K = 4n * R ** 2n - 2n * S ** 2n;
const r = Number(R) / 1e6;
const s = Number(S) / 1e6;
const gap =
  Number(K * K - 3n * S ** 4n) /
  (4 *
    (Number(R) + (Number(S) * Math.sqrt(2 + Math.sqrt(3))) / 2) *
    (Number(K) + Math.sqrt(3) * Number(S * S))) /
  1e6;

function nearNonzero(actual, expected) {
  assert.equal(Math.sign(actual), Math.sign(expected));
  assert.ok(Math.abs(actual / expected - 1) < 1e-10, actual + " ≉ " + expected);
}

test("复数 · 选中 z₂ 后乘除仍变换 z₁，乘 iⁿ 与共轭跟随选中项", () => {
  const values = [3, 1, 0, 1];
  for (const focus of ["a", "b"]) {
    const product = complexReadout(solveComplex("multiply", values, focus));
    const quotient = complexReadout(solveComplex("divide", values, focus));
    assert.equal(product.answer, "−1 + 3i");
    assert.equal(quotient.answer, "1 − 3i");
    assert.match(product.geometry, /^z₁.*逆时针.*90°/);
    assert.match(quotient.geometry, /^z₁.*顺时针.*90°/);
  }
  const power = complexReadout(solveComplex("power", values, "b", 1));
  assert.match(power.geometry, /^z₂.*逆时针.*90°/);
  assert.equal(power.answer, "−1");
  assert.equal(
    complexReadout(solveComplex("conjugate", values, "b")).answer,
    "−i",
  );
});

function comparison(mode, data, i, sign) {
  const { solutions } = solveTriangle(mode, data);
  assert.equal(solutions.length, 1);
  const text = identities(solutions[0], i);
  // The drawing also uses the angle itself to choose an arc or right-angle mark.
  assert.equal(
    Math.sign(solutions[0].angles[i] - 90),
    { "<": -1, "=": 0, ">": 1 }[sign],
  );
  const [a, b, c] = [0, 1, 2].map((j) => "abc"[(i + j) % 3]);
  assert.equal(text.comparison, a + "² " + sign + " " + b + "² + " + c + "²");
  if (sign === "=") {
    assert.match(text.reason, /勾股定理/);
  } else {
    assert.match(text.reason, sign === "<" ? /锐角/ : /钝角/);
    assert.doesNotMatch(text.correction, /[≈=]\s*0(?:\.0*)?$/);
  }
}

test("解三角形 · SSS 平方差只余 10⁻¹² 仍须和勾股等式区分", () => {
  const a = 93222358n;
  const b = 65918161n;
  const c = 65918162n;
  assert.equal(b * b + c * c - a * a, 1n);
  const sides = [a, b, c].map((n) => Number(n) / 1e6);
  for (let i = 0; i < 3; i++) {
    comparison("SSS", sides, i, "<");
    sides.unshift(sides.pop());
  }
  comparison("SSS", [3, 4, 5], 2, "=");
});

test("解三角形 · SAS 用 c − b cos A 的符号判断角 B，交换两边后同理", () => {
  assert.ok(gap > 0 && gap < 1e-14);
  comparison("SAS", [s, r, 15], 1, "<");
  comparison("SAS", [r, s, 15], 2, "<");
  comparison("SAS", [s, 79.72439, 15], 1, ">");
  comparison("SAS", [2, 1, 60], 1, "=");
});

test("解三角形 · SSA 确定唯一解后仍须单独判断角 C", () => {
  // A = 60°. When a < √3 b, sin B > 1/2 and B > 30°, hence C < 90°.
  assert.equal(88063572n ** 2n - 3n * 50843527n ** 2n, -3n);
  comparison("SSA", [88.063572, 50.843527, 60], 2, "<");
  comparison("SSA", [88.063573, 50.843527, 60], 2, ">");
  comparison("SSA", [2, 2, 45], 2, "=");
});

test("正弦型 · 角频率为零时保留极小常值的符号，并区分真正的零函数", () => {
  for (const sign of [1, -1]) {
    const m = sine([sign * s, 0, phaseInput("5π/12"), -sign * r]);
    assert.equal(m.period, null);
    assert.equal(m.minimum, m.maximum);
    nearNonzero(m.minimum, -sign * gap);
  }
  assert.equal(sine([2, 0, phaseInput("π/6"), -1]).minimum, 0);
});

test("正弦型 · 十进制初相也能区分消差后的正负常值", () => {
  // Independent 70-digit references from mpmath using decimal strings.
  nearNonzero(
    sine([89.191539, 0, 1.5, -88.968113]).minimum,
    -1.6645384732156226e-15,
  );
  nearNonzero(
    sine([92.376031, 0, 3.141593, 0.000032]).minimum,
    1.480455537682935e-15,
  );
});

test("数量积 · 按模与夹角计算分配律，正的微小结果不应显示等于零", () => {
  for (const onto of ["a", "b"]) {
    const m = polarDot(r, s, 165, onto);
    // (a+b)·a = r(r + s cos 165°) = r(r − s cos 15°).
    nearNonzero(m.distributed, r * gap);
    assert.doesNotMatch(dotReadout(m).distribute, /[≈=]\s*0(?:\.0*)?$/);
  }
  assert.equal(polarDot(1, 2, 120).distributed, 0);
});

test("向量 · 线性组合超出安全整数后，精确读数保留末位或标记近似", () => {
  const components = (mu) => {
    const model = solveVectors("combine", [
      100,
      -100,
      0.000001,
      -0.000001,
      100,
      mu,
      0,
      0,
    ]);
    for (const compact of [false, true]) {
      // The overview and the worked solution use different precisions.
      assert.equal(roundedPair(model.c, model.units.c, compact), mu !== 0);
      assert.equal(roundedPair(model.first, model.units.first, compact), false);
    }
    return steps(model, "triangle").slice(1);
  };
  // 100 × 100 + 10⁻⁶ × 10⁻⁶ = 10000.000000000001.
  const [x, y] = components(0.000001);
  assert.match(x, /(?:= 10000\.000000000001|≈ 10000)$/);
  assert.match(y, /(?:= −10000\.000000000001|≈ −10000)$/);
  const [exactX, exactY] = components(0);
  assert.match(exactX, /= 10000$/);
  assert.match(exactY, /= −10000$/);
});
