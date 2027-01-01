import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeTrend, pointAt } from "../src/math/extrema.ts";
import { analyzeRange } from "../src/math/extrema-range.ts";
import { lesson } from "../src/models/extrema-lesson.ts";

// Reference values use the original decimal inputs, independently evaluated
// with 70-digit Decimal.exp/ln and rounded once to the existing display precision.
// A double rounded to 12 digits can land on the wrong side of a decimal midpoint.
const S = 1_000_000;
const expCases = [
  // Tick of c = a − 1. All three readings agree at 12 significant digits.
  [1_692_900, "≈ −5.43522001014"],
  [1_888_400, "≈ −6.60878615943"],
  [1_577_020, "≈ −4.8405095785"],
  [1_642_210, "≈ −5.16657503532"],
];
const logCases = [
  // Parameter ticks, right endpoint, reading at both 1/a and the right endpoint.
  [367_851, 2.718492, "≈ 0.0000773141081704"],
  [343_804, 2.908634, "≈ 0.0676835514297"],
];

function read(id, a, u, v) {
  const m = analyzeTrend(id, a);
  const range = analyzeRange(m, u, v);
  const { comparisons, signs, values } = lesson(m, pointAt(m, u), range);
  return { range, rows: comparisons.map((r) => r.cells), signs, values };
}

test("最值比较 · 近乎等高的候选点仍按解析关系选取，交换端点不影响唯一解", () => {
  function verify(id, a, u, v, min, max) {
    for (const [left, right] of [
      [u, v],
      [v, u],
    ]) {
      const { range, rows } = read(id, a, left, right);
      assert.deepEqual(
        range.min.points.map((p) => p.x),
        [min],
      );
      assert.deepEqual(
        range.max.points.map((p) => p.x),
        [max],
      );
      assert.deepEqual(
        rows.map((r) => r[3]),
        id === "exp" ? ["—", "最小", "最大"] : ["最小", "最大", "—"],
      );
    }
  }
  // D(h)=f(c+h)−f(c−h) has D(0)=0 and D′(h)=h(e^(c+h)−e^(c−h))>0.
  for (const [c] of expCases)
    verify("exp", (c + S) / S, (c - 1) / S, (c + 1) / S, c / S, (c + 1) / S);
  // For x>1/a, 1/x−a<0. The right endpoint lies strictly past the peak.
  for (const [a, v] of logCases) verify("log", a / S, 2, v, 2, S / a);
});

test("最值读数 · 指数函数不能把右端最大值显示得比左端小", () => {
  for (const [c, value] of expCases) {
    const { rows, signs, values } = read(
      "exp",
      (c + S) / S,
      (c - 1) / S,
      (c + 1) / S,
    );
    assert.deepEqual(
      rows.map((r) => r[2]),
      [value, value, value],
      "c = " + c / S,
    );
    assert.equal(signs[1].cells[2], "极小值 " + value);
    assert.equal(values.min, value + "，x = " + c / S);
    assert.equal(values.max, value + "，x = " + (c + 1) / S);
  }
});

test("最值读数 · 对数函数的驻点最大值与邻近端点使用一致的可靠精度", () => {
  for (const [a, v, value] of logCases) {
    const { rows, signs, values } = read("log", a / S, 2, v);
    assert.deepEqual(
      rows.slice(1).map((r) => r[2]),
      [value, value],
      "a = " + a / S,
    );
    assert.equal(
      signs.find((r) => r.cells[1] === "0").cells[2],
      "极大值 " + value,
    );
    assert.equal(values.max, value + "，x = " + rows[1][1]);
  }
});

test("最值读数 · 两端值分处舍入中点两侧时不能强制写成相同的数", () => {
  // At x = ±10⁻⁶, (x−1)eˣ = −1 + x²/2 + x³/3 + … .
  // The signs of the cubic terms separate the two sides of −0.9999999999995.
  const { rows, values } = read("exp", 1, -0.000001, 0.000001);
  assert.deepEqual(
    rows.map((r) => r[2]),
    ["≈ −1", "= −1", "≈ −0.999999999999"],
  );
  assert.equal(values.max, "≈ −0.999999999999，x = 0.000001");
});

test("最值读数 · ln x 与 ax 相消后保留科学计数法十位有效数字和真符号", () => {
  for (const [a, x, value] of [
    [0.359157, 3.439582, "≈ 2.640513399×10⁻¹³"],
    [0.35337, 3.710348, "≈ −5.681537361×10⁻¹³"],
    [-0.491417, 0.706629, "≈ 1.422892376×10⁻¹²"],
    [-0.000001, 0.999999, "≈ −1.500000333×10⁻¹²"],
    [0.000001, 1.000001, "≈ −1.499999667×10⁻¹²"],
  ]) {
    const { rows, values } = read("log", a, x, x);
    assert.equal(rows[0][2], value, "x = " + x);
    assert.equal(values.min, value + "，x = " + x);
    assert.equal(values.max, values.min);
  }
});

test("指数运算 · 离零点或驻点仅一格时保留原始非零增量", () => {
  for (const k of [-2_999_999, 1, 3_999_999]) {
    const m = analyzeTrend("exp", k / S);
    assert.equal(pointAt(m, k / S).y, 0);
    assert.equal(pointAt(m, (k - S) / S).d, 0);
    for (const side of [-1, 1]) {
      const x = (k + side) / S;
      const t = (k - S + side) / S;
      for (const [found, arg] of [
        [pointAt(m, x).y, x],
        [pointAt(m, t).d, t],
      ]) {
        assert.ok(Math.abs(found / ((side * Math.exp(arg)) / S) - 1) < 1e-14);
      }
    }
  }
});
