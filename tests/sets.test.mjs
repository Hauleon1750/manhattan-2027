import test from "node:test";
import assert from "node:assert/strict";
import { numberLine, scale } from "../src/draw/sets.ts";
import { combine, contains, empty, intervalText } from "../src/math/sets.ts";

const interval = (l, r, lc = false, rc = false) => ({ l, r, lc, rc });
const R = interval(-Infinity, Infinity);
const none = interval(2, 1);
const print = (a, b, op) =>
  combine(a, b, op).map(intervalText).join(" ∪ ") || "∅";

test("无穷端始终开放，两个方向都无界表示全体实数", () => {
  const all = interval(-Infinity, Infinity, true, true);
  assert.equal(intervalText(all), "ℝ");
  assert.equal(intervalText(interval(-Infinity, 3, true, true)), "(-∞, 3]");
  assert.equal(intervalText(interval(-2, Infinity, true, true)), "[-2, +∞)");
  for (const x of [-Infinity, Infinity]) {
    assert.equal(contains(all, x), false);
    assert.ok(empty(interval(x, x, true, true)));
  }
  assert.deepEqual(combine(all, R, 1), [R]);
});

test("射线相接、交成单点、合并为全轴和双开缺口", () => {
  const left = interval(-Infinity, 0, false, true);
  const right = interval(0, Infinity, true);
  assert.equal(print(left, right, 0), "{0}");
  assert.equal(print(left, right, 1), "ℝ");
  assert.equal(print(left, right, 2), "(-∞, 0)");
  assert.equal(print(left, right, 3), "(0, +∞)");
  assert.equal(
    print(interval(-Infinity, 0), interval(0, Infinity), 1),
    "(-∞, 0) ∪ (0, +∞)",
  );
  assert.equal(
    print(R, interval(-10, 10, false, true), 2),
    "(-∞, -10] ∪ (10, +∞)",
  );
});

test("以 ℝ 为全集，补集只取决于所选集合，有限端点反转开闭", () => {
  for (const [item, expected] of [
    [interval(-3, 1, true), "(-∞, -3) ∪ [1, +∞)"],
    [interval(-Infinity, -10), "[-10, +∞)"],
    [interval(10, Infinity, true), "(-∞, 10)"],
    [interval(2, 2, true, true), "(-∞, 2) ∪ (2, +∞)"],
    [interval(2, 2, false, true), "ℝ"],
    [none, "ℝ"],
    [R, "∅"],
  ]) {
    for (const other of [R, none, interval(-2, 3)]) {
      assert.equal(print(item, other, 4), expected);
      assert.equal(print(other, item, 5), expected);
      assert.deepEqual(combine(item, other, 4), combine(R, item, 2));
    }
  }
});

test("124,416 种有界和无界区间运算，独立核对端点、开段和远端", () => {
  const cases = [];
  for (const l of [-Infinity, -2, -1, 0, 1, 2])
    for (const r of [-2, -1, 0, 1, 2, Infinity])
      for (const lc of [false, true])
        for (const rc of [false, true]) cases.push(interval(l, r, lc, rc));
  const member = ({ l, r, lc, rc }, x) =>
    (lc ? l <= x : l < x) && (rc ? x <= r : x < r);
  let count = 0;
  for (const a of cases)
    for (const b of cases)
      for (let op = 0; op < 6; op++) {
        const out = combine(a, b, op);
        count++;
        for (const [i, part] of out.entries()) {
          assert.ok(!empty(part));
          assert.ok(Number.isFinite(part.l) || !part.lc);
          assert.ok(Number.isFinite(part.r) || !part.rc);
          if (i) {
            const prev = out[i - 1];
            assert.ok(
              prev.r < part.l || (prev.r === part.l && !prev.rc && !part.lc),
            );
          }
        }
        for (const x of [-1e6, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 1e6]) {
          const A = member(a, x),
            B = member(b, x);
          const expected = [A && B, A || B, A && !B, B && !A, !A, !B][op];
          if (out.some((i) => member(i, x)) !== expected)
            assert.fail(JSON.stringify({ a, b, op, x, out, expected }));
        }
      }
  assert.equal(count, 124416);
});

test("无界数轴把箭头画在有限刻度之外，只为有限端点绘制圆点", () => {
  for (const width of [260, 298, 313, 610]) {
    const axis = scale(width);
    assert.ok(axis.x(-Infinity) >= 0 && axis.x(-Infinity) < axis.x(-10));
    assert.ok(axis.x(Infinity) < width && axis.x(Infinity) > axis.x(10));
    for (const [a, b, op, arrows, dots, solid, marker] of [
      [
        interval(-Infinity, -10, false, true),
        interval(10, Infinity),
        1,
        4,
        4,
        2,
        "−∞",
      ],
      [R, none, 4, 2, 0, 0, "∅"],
      [none, none, 5, 2, 0, 0, "ℝ"],
      [interval(0, 0, true, true), none, 4, 2, 2, 1, "+∞"],
      [interval(-Infinity, 0), interval(0, Infinity, true), 1, 4, 2, 1, "ℝ"],
      [
        interval(-Infinity, 0, false, true),
        interval(0, Infinity, true),
        0,
        2,
        3,
        3,
        "0",
      ],
    ]) {
      const svg = numberLine(width, a, b, combine(a, b, op));
      assert.doesNotMatch(svg, /Infinity|NaN|undefined/);
      assert.equal((svg.match(/class="ray"/g) || []).length, arrows);
      assert.equal((svg.match(/<circle/g) || []).length, dots);
      assert.equal(
        (svg.match(/fill="var\(--paper\)"/g) || []).length,
        dots - solid,
      );
      assert.ok(svg.includes(">" + marker + "</text>"));
    }
  }
});
