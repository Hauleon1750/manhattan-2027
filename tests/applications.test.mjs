import test from "node:test";
import assert from "node:assert/strict";
import {
  applications,
  analyzeApplication,
  evaluateBase,
  slopeOf,
} from "../src/math/applications.ts";

const solve = (a, sign = "≥", family = "cubic") =>
  analyzeApplication(family, a, sign);
const close = (x, y, t = 1e-10) =>
  assert.ok(Math.abs(x - y) <= t * Math.max(1, Math.abs(y)), x + " ≠ " + y);
const values = (m) => m.roots.map((r) => [r.x, r.kind]);

test("基准三次式的两个极值、端点与并列最值取点", () => {
  for (const a of [-6, -2.000001, -2, -1.999999, 0, 1.999999, 2, 2.000001, 6]) {
    const m = solve(a);
    assert.deepEqual(m.lower.points, [-2, 1]);
    assert.deepEqual(m.upper.points, [-1, 2]);
    close(m.lower.value, a - 2);
    close(m.upper.value, a + 2);
    assert.deepEqual(
      m.pieces.map((p) => p.increasing),
      [true, false, true],
    );
    assert.equal(m.all.holds, a >= 2);
    assert.equal(m.some.holds, a >= -2);
    assert.equal(
      m.roots.length,
      Math.abs(a) < 2 ? 3 : Math.abs(a) === 2 ? 2 : 0,
    );
  }
});
test("恰在临界值时端点根和二重根各算一次，切点两侧不穿越", () => {
  assert.deepEqual(values(solve(2)), [
    [-2, "endpoint"],
    [1, "tangent"],
  ]);
  assert.deepEqual(values(solve(-2)), [
    [-1, "tangent"],
    [2, "endpoint"],
  ]);
  const r = solve(0).roots;
  for (const [i, x] of [-Math.sqrt(3), 0, Math.sqrt(3)].entries()) {
    close(r[i].x, x);
    assert.equal(r[i].kind, "cross");
  }
});
test("同一临界参数下严格、不严格、恒成立、能成立四重区分", () => {
  for (const sign of ["≥", ">", "≤", "<"]) {
    const up = sign === "≥" || sign === ">";
    const strict = sign === ">" || sign === "<";
    for (const a of [2, -2, 2.000001, 1.999999, -1.999999, -2.000001]) {
      const { all, some } = solve(a, sign);
      const x = up ? a : -a;
      assert.deepEqual(
        [all.holds, some.holds],
        strict ? [x > 2, x > -2] : [x >= 2, x >= -2],
      );
      assert.deepEqual(
        [all.relation, all.threshold, some.relation, some.threshold],
        [sign, up ? 2 : -2, sign, up ? -2 : 2],
      );
    }
  }
});
test("指数函数在两端无上界，只在 0 处与支撑直线相切", () => {
  const m = solve(0, "≥", "exp");
  assert.deepEqual(values(m), [[0, "tangent"]]);
  assert.deepEqual(m.lower, { value: 0, points: [0] });
  assert.deepEqual(m.upper, { value: Infinity, points: [] });
  assert.equal(m.all.holds, true);
  assert.equal(solve(0, ">", "exp").all.holds, false);
  for (const a of [-6, -0.000001, 0, 0.000001, 6]) {
    const u = solve(a, ">", "exp");
    assert.equal(u.roots.length, a < 0 ? 2 : a === 0 ? 1 : 0);
    assert.equal(u.some.holds, true);
    assert.equal(solve(a, "≤", "exp").all.holds, false);
    for (const r of u.roots) close(Math.exp(r.x) - 1 - r.x + a, 0);
  }
});
test("对数函数定义域及两端极限，两个根均须是正数", () => {
  assert.equal(evaluateBase("log", 0), undefined);
  assert.equal(slopeOf("log", -1), undefined);
  assert.deepEqual(values(solve(0, "≤", "log")), [[1, "tangent"]]);
  for (const a of [-6, -0.000001, 0, 0.000001, 6]) {
    const m = solve(a, "≤", "log");
    assert.deepEqual(m.lower, { value: -Infinity, points: [] });
    assert.equal(m.all.holds, a <= 0);
    assert.equal(m.some.holds, true);
    assert.equal(m.roots.length, a > 0 ? 2 : a === 0 ? 1 : 0);
    for (const { x } of m.roots) {
      assert.ok(x > 0);
      close(Math.log(x) - x + 1 + a, 0);
    }
  }
});
test("断开的反比例函数不能在 0 处拼接作介值判定", () => {
  assert.equal(evaluateBase("reciprocal", 0), undefined);
  assert.equal(slopeOf("reciprocal", 0), undefined);
  for (const a of [-6, -0.5, -0.499999, 0, 0.499999, 0.5, 6]) {
    const m = solve(a, "≥", "reciprocal");
    assert.equal(m.some.holds, true);
    assert.equal(m.all.holds, false);
    assert.equal(m.roots.length, Math.abs(a) < 0.5 ? 0 : 1);
    if (m.roots.length) close(m.roots[0].x, -1 / a);
    if (Math.abs(a) === 0.5) assert.equal(m.roots[0].kind, "endpoint");
  }
});
test("约分后的可去间断点不补回，开端点改变严格与非严格参数范围", () => {
  assert.equal(evaluateBase("hole", 0), undefined);
  assert.equal(slopeOf("hole", 0), undefined);
  const m = solve(1, ">", "hole");
  assert.deepEqual(m.lower, { value: 0, points: [] });
  assert.deepEqual(m.upper, { value: 2, points: [2] });
  assert.deepEqual(m.roots, []);
  assert.deepEqual(
    [m.all.holds, m.all.relation, m.all.threshold],
    [true, "≥", 1],
  );
  const some = solve(1, "≤", "hole").some;
  assert.deepEqual(
    [some.holds, some.relation, some.threshold],
    [false, "<", 1],
  );
  assert.deepEqual(values(solve(-1, "≥", "hole")), [[2, "endpoint"]]);
  close(solve(0.999999, "≥", "hole").roots[0].x, 0.000001, 1e-14);
});
test("无效模型、关系、非有限数、精度和越界参数不能产生肯定结论", () => {
  for (const a of [NaN, Infinity, -Infinity, 6.000001, -6.000001, 0.0000001])
    assert.throws(() => solve(a), RangeError);
  assert.throws(() => solve(0, "="), RangeError);
  assert.throws(() => solve(0, "≥", "unknown"), RangeError);
});
test("解析导数与独立五点差分复核，分段的导数方向一致", () => {
  for (const key of Object.keys(applications)) {
    const m = solve(0, "≥", key);
    for (const p of m.pieces) {
      const l = Math.max(-3, p.start.x);
      const r = Math.min(3, p.end.x);
      for (let j = 1; j < 8; j++) {
        const x = l + ((r - l) * j) / 8,
          h = 0.0001;
        const fn = (n) => evaluateBase(key, x + n * h);
        const d = (fn(-2) - 8 * fn(-1) + 8 * fn(1) - fn(2)) / (12 * h);
        close(slopeOf(key, x), d, 2e-9);
        assert.equal(d > 0, p.increasing);
      }
    }
  }
});
test("独立三角公式复核 500 组随机三次零点，含极值两侧的微小扰动", () => {
  let seed = 23112027;
  for (let k = 0; k < 500; k++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const a =
      k === 0
        ? -1.999999
        : k === 1
          ? 1.999999
          : ((seed % 3999999) - 1999999) / 1e6;
    const angle = Math.acos(-a / 2);
    const exact = [0, 1, 2]
      .map((j) => 2 * Math.cos((angle + 2 * Math.PI * j) / 3))
      .sort((x, y) => x - y);
    const m = solve(a);
    assert.equal(m.roots.length, 3);
    m.roots.forEach(({ x }, i) => {
      close(x, exact[i]);
      close(x * x * x - 3 * x + a, 0);
    });
  }
});
test("每段先检查定义域，不把图板之外的连续延长当作可取点", () => {
  for (const [name, x] of [
    ["cubic", 2.01],
    ["cubic", -3],
    ["reciprocal", 2.0001],
    ["hole", -1],
    ["hole", 2.1],
    ["exp", Infinity],
    ["log", NaN],
  ]) {
    assert.equal(evaluateBase(name, x), undefined);
    assert.equal(slopeOf(name, x), undefined);
  }
});
