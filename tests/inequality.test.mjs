import test from "node:test";
import assert from "node:assert/strict";
import { solveInequality, solutionText } from "../src/math/inequality.ts";
import { contains, empty } from "../src/math/sets.ts";

import { graph } from "../src/draw/curve.ts";
import { signLine } from "../src/draw/inequality.ts";

const ops = [">", "≥", "<", "≤"];
const answers = (a, b, c) =>
  ops.map((op) => solutionText(solveInequality(a, b, c, op).intervals));

test("两个实根按升序分段，开口方向决定内外，等号决定端点", () => {
  const outside = "(-∞, -1) ∪ (3, +∞)",
    closedOutside = "(-∞, -1] ∪ [3, +∞)";
  assert.deepEqual(answers(1, -2, -3), [
    outside,
    closedOutside,
    "(-1, 3)",
    "[-1, 3]",
  ]);
  assert.deepEqual(answers(-1, 2, 3), [
    "(-1, 3)",
    "[-1, 3]",
    outside,
    closedOutside,
  ]);
  assert.deepEqual(answers(1, -1, 0), [
    "(-∞, 0) ∪ (1, +∞)",
    "(-∞, 0] ∪ [1, +∞)",
    "(0, 1)",
    "[0, 1]",
  ]);
});

test("无实根与重根的严格和非严格条件", () => {
  assert.deepEqual(answers(1, 0, 1), ["ℝ", "ℝ", "∅", "∅"]);
  assert.deepEqual(answers(-1, 0, -1), ["∅", "∅", "ℝ", "ℝ"]);
  assert.deepEqual(answers(1, -2, 1), ["(-∞, 1) ∪ (1, +∞)", "ℝ", "∅", "{1}"]);
  assert.deepEqual(answers(-1, 0, 0), ["∅", "{0}", "(-∞, 0) ∪ (0, +∞)", "ℝ"]);
  assert.deepEqual(answers(0.1, 0.6, 0.9), [
    "(-∞, -3) ∪ (-3, +∞)",
    "ℝ",
    "∅",
    "{-3}",
  ]);
});

test("一次式负系数反向，常数和零函数直接判断", () => {
  assert.deepEqual(answers(0, 2, -6), [
    "(3, +∞)",
    "[3, +∞)",
    "(-∞, 3)",
    "(-∞, 3]",
  ]);
  assert.deepEqual(answers(0, -2, 6), [
    "(-∞, 3)",
    "(-∞, 3]",
    "(3, +∞)",
    "[3, +∞)",
  ]);
  assert.deepEqual(answers(0, 0, 0), ["∅", "ℝ", "∅", "ℝ"]);
  assert.deepEqual(answers(0, 0, 100), ["ℝ", "ℝ", "∅", "∅"]);
  assert.deepEqual(answers(0, 0, -100), ["∅", "∅", "ℝ", "ℝ"]);
  assert.equal(solveInequality(0, 1, 0, "≥").delta, undefined);
});

test("六位小数的判别式与差距悬殊的端点不按显示值取舍", () => {
  assert.equal(
    solveInequality(0.000001, 0.000001, 0.000001, "≤").delta,
    -3e-12,
  );
  assert.equal(answers(0.000001, 0.000003, 0.000002)[3], "[-2, -1]");
  const { intervals, roots } = solveInequality(0.000001, 100, 0.000001, "<");
  assert.ok(roots[0] < -99999999 && roots[1] < 0 && roots[1] > -1.01e-8);
  assert.deepEqual(intervals, [
    { l: roots[0], r: roots[1], lc: false, rc: false },
  ]);
  const irrational = solveInequality(1, 0, -2, "≤");
  assert.equal(irrational.intervals[0].r, irrational.roots[1]);
  assert.ok(Math.abs(irrational.intervals[0].r ** 2 - 2) < 1e-14);
  // This point lies between the displayed 1.41421356237 and the true root.
  assert.ok(contains(irrational.intervals[0], 1.414213562371));
  assert.ok(!contains(irrational.intervals[0], 1.414213562374));
});

test("142,884 次代入核对四种关系，并检查区间规范、根的归属和无穷端开闭", () => {
  let checks = 0;
  for (let a = -4; a <= 4; a++)
    for (let b = -4; b <= 4; b++)
      for (let c = -4; c <= 4; c++)
        for (const [i, op] of ops.entries()) {
          const { intervals, roots } = solveInequality(a, b, c, op);
          const includes = (x) =>
            intervals.some((interval) => contains(interval, x));
          for (const [k, interval] of intervals.entries()) {
            assert.ok(!empty(interval));
            if (!Number.isFinite(interval.l)) assert.equal(interval.lc, false);
            if (!Number.isFinite(interval.r)) assert.equal(interval.rc, false);
            if (k) {
              const p = intervals[k - 1];
              assert.ok(
                p.r < interval.l ||
                  (p.r === interval.l && !p.rc && !interval.lc),
              );
            }
          }
          if (roots !== "all")
            for (const x of roots)
              assert.equal(includes(x), op === "≥" || op === "≤");
          for (let n = -24; n <= 24; n++) {
            const x = n / 4,
              y = a * x * x + b * x + c;
            assert.equal(includes(x), [y > 0, y >= 0, y < 0, y <= 0][i]);
            checks++;
          }
        }
  assert.equal(checks, 142884);
});

test("小数系数整体缩放不改变解集，精确端点按等号取舍", () => {
  // Evaluate the original polynomial at x = k/4 using only integers.
  // In particular, −0.4x² − 0.4x + 0.3 has roots −1.5 and 0.5.
  let checks = 0;
  for (const scale of [10, 1_000_000])
    for (let a = -5; a <= 5; a++)
      for (let b = -5; b <= 5; b++)
        for (let c = -5; c <= 5; c++)
          for (const [i, op] of ops.entries()) {
            const { intervals } = solveInequality(
              a / scale,
              b / scale,
              c / scale,
              op,
            );
            for (let k = -24; k <= 24; k++) {
              const y = a * k * k + 4 * b * k + 16 * c;
              const actual = intervals.some((v) => contains(v, k / 4));
              const expected = [y > 0, y >= 0, y < 0, y <= 0][i];
              if (actual !== expected)
                assert.fail(
                  JSON.stringify({
                    a,
                    b,
                    c,
                    scale,
                    op,
                    x: k / 4,
                    intervals,
                    expected,
                  }),
                );
              checks++;
            }
          }
  assert.equal(checks, 521752);
});

test("图像和数轴共用端点开闭，无界区间使用箭头，单点只画一次", () => {
  for (const [coefs, op, arrows, points, solid] of [
    [[1, -2, -3], ">", 2, 2, false],
    [[1, -2, -3], "≤", 0, 2, true],
    [[1, -2, 1], ">", 2, 1, false],
    [[1, -2, 1], "≤", 0, 1, true],
    [[1, -2, 1], "≥", 2, 1, true],
    [[1, 0, 1], "<", 0, 0, false],
    [[0, -2, 3], "≥", 1, 1, true],
    [[0, 0, 0], "≤", 2, 0, false],
    [[0, 0, 1], "≤", 0, 0, false],
    [[0.000001, 100, 0.000001], "<", 0, 2, false],
  ]) {
    const s = solveInequality(...coefs, op);
    for (const w of [260, 313, 620]) {
      const axis = signLine(w, s);
      const plot = graph(w, ...coefs, s);
      assert.doesNotMatch(axis + plot, /NaN|Infinity|undefined/);
      assert.equal((axis.match(/<circle/g) || []).length, points);
      assert.equal((axis.match(/class="ray"/g) || []).length, arrows);
      assert.equal(
        (axis.match(/fill="var\(--paper\)"/g) || []).length,
        solid ? 0 : points,
      );
      assert.equal(
        (plot.match(/fill="var\(--paper\)"/g) || []).length,
        solid ? 0 : points,
      );
      assert.equal(
        (plot.match(/class="selected-curve"/g) || []).length,
        s.intervals.filter((i) => i.l < i.r).length,
      );
    }
  }
});
