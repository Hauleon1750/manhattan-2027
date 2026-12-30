import test from "node:test";
import assert from "node:assert/strict";
import { graph } from "../src/draw/curve.ts";
import { signLine } from "../src/draw/inequality.ts";
import { solve, fmt } from "../src/math/curve.ts";
import { solveInequality, solutionText } from "../src/math/inequality.ts";
import * as transforms from "../src/math/transform.ts";
import { displayRoots } from "../src/ui/quadratic.ts";

// Keep both slots. A double root or a linear equation must clear the old x₂.
function rootSlots(...coefficients) {
  const slots = [{ textContent: "旧值" }, { textContent: "旧值" }];
  const root = { querySelectorAll: () => slots };
  displayRoots(root, solve(...coefficients), coefficients);
  return slots.map((slot) => slot.textContent);
}

function answer(a, b, c, op) {
  const solution = solveInequality(a, b, c, op);
  return solutionText(solution.intervals, solution);
}

test("精确读数 · 零点保留分栏、有限小数与原有的 12 位有效数字", () => {
  assert.deepEqual(rootSlots(1, -2, -3), ["-1，", "3"]);
  assert.deepEqual(rootSlots(0, -2, 1), ["0.5", ""]);
  assert.deepEqual(rootSlots(1, -2, 1), ["1（重根）", ""]);
  assert.equal(answer(0, -2, 1, "≤"), "[0.5, +∞)");
  assert.equal(fmt(Math.SQRT2), "1.41421356237");
  assert.equal(fmt(9.99999010001971e-7), "9.99999010002e-7");
});

test("精确读数 · (3x−1)² 的重根、对称轴与一次式 3x−1 的零点一致", () => {
  const s = solve(9, -6, 1);
  assert.equal(s.delta, 0);
  assert.deepEqual(s.roots, [1 / 3]);
  assert.deepEqual(s.vertex, [1 / 3, 0]);
  assert.deepEqual(rootSlots(9, -6, 1), ["1/3（重根）", ""]);
  assert.deepEqual(rootSlots(0, 3, -1), ["1/3", ""]);
});

test("精确解集 · 单点与补集不能把 1/3 替换成截断的有限小数", () => {
  // 10²⁴ (3 × 0.333333333333 − 1)² = 1, not 0.
  assert.equal((3n * 333333333333n - 10n ** 12n) ** 2n, 1n);
  for (const scale of [1, 0.000001]) {
    const coeffs = [9, -6, 1].map((n) => n * scale);
    assert.deepEqual(
      [">", "≥", "<", "≤"].map((op) => answer(...coeffs, op)),
      ["(-∞, 1/3) ∪ (1/3, +∞)", "ℝ", "∅", "{1/3}"],
    );
  }
  assert.equal(answer(0, -3, 1, "≥"), "(-∞, 1/3]");
  assert.equal(answer(-9, 9, -2, ">"), "(1/3, 2/3)");
});

test("精确解集 · 开口向下也按从小到大排列根式，约去系数公因子", () => {
  assert.equal(answer(1, 0, -2, "≤"), "[-√2, √2]");
  assert.equal(answer(-1, 0, 2, ">"), "(-√2, √2)");
  for (const d of [1, 0.000001, 25]) {
    assert.equal(answer(-d, 3 * d, -d, "≥"), "[(3−√5)/2, (3+√5)/2]");
  }
  // The discriminant of the integer coefficients exceeds 2^53.
  assert.equal(answer(100, 0, -100, "≤"), "[-1, 1]");
  assert.equal(
    answer(100, 0, -99.999999, "≤"),
    "[-√(99999999/100000000), √(99999999/100000000)]",
  );
});

test("精确数轴 · 单点根的标签与无障碍解集一致，不改变开闭和射线", () => {
  for (const width of [260, 620]) {
    for (const [op, expected, arrows, hollow] of [
      ["≤", "{1/3}", 0, false],
      [">", "(-∞, 1/3) ∪ (1/3, +∞)", 2, true],
    ]) {
      const s = solveInequality(9, -6, 1, op);
      const axis = signLine(width, s);
      assert.ok(
        axis.includes(
          'aria-label="解集数轴，按零点分段，解集为 ' + expected + '"',
        ),
      );
      assert.match(axis, />1\/3<\/text>/);
      assert.equal((axis.match(/class="ray"/g) || []).length, arrows);
      for (const svg of [axis, graph(width, 9, -6, 1, s)]) {
        const points = svg.match(/<circle\b[^>]*>/g) ?? [];
        assert.equal(points.length, 1);
        assert.equal(points[0].includes('fill="var(--paper)"'), hollow);
      }
    }
  }
});

test("精确数轴 · 无理根及浮点重合的端点用根号、编号或明确的近似提示", () => {
  for (const coeffs of [
    [1, 0, -2],
    [0.000001, 0.999998, -0.999998],
    [0.000001, 100, 0.000001],
  ]) {
    const s = solveInequality(...coeffs, "<");
    const axis = signLine(260, s);
    const label = axis.match(/aria-label="([^"]+)"/)[1];
    assert.match(label, /√|x₁.*x₂|≈|近似|约为/);
    assert.equal((axis.match(/fill="var\(--paper\)"/g) || []).length, 2);
    assert.doesNotMatch(axis, /NaN|Infinity|undefined/);
  }
});

test("精确代入 · 数轴的浮点根不等于输入的十进制数，四种关系按原式判定", () => {
  // Integer data represent a,b,c in millionths and x=p/q. The scaled
  // numerator equals 10⁶ q² f(p/q), independently of either root formula.
  for (const [A, B, C, p, q] of [
    [1n, 999998n, -999998n, 999999n, 1000000n],
    [1n, 100000000n, 1n, -100000000n, 1n],
    [9000000n, -6000000n, 1000000n, 333333333333n, 1000000000000n],
    [4n, -4n, 1n, 1n, 2n],
    [0n, 5n, -1n, 1n, 5n],
    [0n, 0n, 0n, 0n, 1n],
  ]) {
    for (const sign of [1n, -1n]) {
      const y = sign * (A * p ** 2n + B * p * q + C * q ** 2n);
      const coeffs = [A, B, C].map((n) => Number(sign * n) / 1e6);
      const x = Number(p) / Number(q);
      for (const [i, op] of [">", "≥", "<", "≤"].entries()) {
        const s = solveInequality(...coeffs, op);
        assert.equal(
          typeof s.contains,
          "function",
          "解集需要精确代入判定，绘图端点仅作定位",
        );
        assert.equal(
          s.contains(x),
          [y > 0n, y >= 0n, y < 0n, y <= 0n][i],
          coeffs.join(", ") + "，x = " + x + "，f(x) " + op + " 0",
        );
      }
    }
  }
});

test("精确代入 · 科学记数与极小量仍有符号，无穷和非数值不是解", () => {
  const positive = solveInequality(1, 0, 0, ">");
  for (const x of [1e-18, -1e-18, 1e27, Number.MIN_VALUE])
    assert.equal(positive.contains(x), true);
  assert.equal(positive.contains(-0), false);
  const all = solveInequality(0, 0, 0, "≥");
  for (const x of [NaN, Infinity, -Infinity])
    assert.equal(all.contains(x), false);
});

test("变换读数 · a = 0 时水平线不变，菱形对应点仍按 h 平移", () => {
  for (const family of ["square", "absolute"]) {
    for (const [h, direction] of [
      [2, /右移\s*2/],
      [-2, /左移\s*2/],
    ]) {
      const m = transforms.transform(family, [h, 0, 1, 0]);
      assert.equal(m.vertex, null);
      assert.deepEqual(m.point, [1 + h, 0]);
      assert.equal(transforms.valueAt(m, 1 + h), 0);
      assert.equal(
        typeof transforms.translation,
        "function",
        "核对再平移一栏的纯文本读数",
      );
      assert.match(transforms.translation(m), direction);
    }
    const noPoint = transforms.transform(family, [2, 0, 0, 1]);
    assert.equal(noPoint.point, null);
    assert.doesNotMatch(transforms.translation(noPoint), /右移|左移/);
  }
});
