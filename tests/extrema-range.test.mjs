import assert from "node:assert/strict";
import test from "node:test";
import { analyzeTrend, families, samplePair } from "../src/math/extrema.ts";
import { analyzeRange } from "../src/math/extrema-range.ts";
const solve = (id, a, u, v) => analyzeRange(analyzeTrend(id, a), u, v);
const xs = (result) => result.points.map((p) => p.x);

test("闭区间 · 三次函数端点与内部极值并列，区间对调不改变结果", () => {
  const m = solve("cubic", 1, 2, -2);
  assert.equal(m.swapped, true);
  assert.deepEqual(
    m.candidates.map((c) => [c.x, c.y]),
    [
      [-2, -2],
      [-1, 2],
      [1, -2],
      [2, 2],
    ],
  );
  assert.deepEqual(xs(m.max), [-1, 2]);
  assert.deepEqual(xs(m.min), [-2, 1]);
  assert.deepEqual(m.candidates, solve("cubic", 1, -2, 2).candidates);
  const s = solve("cubic", 0, -1, 1);
  assert.equal(s.candidates[1].cut.role, "flat");
  assert.deepEqual(xs(s.min), [-1]);
  assert.deepEqual(xs(s.max), [1]);
});

test("闭区间 · 四次函数五个候选点、根式极值和端点去重", () => {
  const m = solve("quartic", 2, -2, 2);
  assert.equal(m.candidates.length, 5);
  assert.deepEqual(xs(m.min), [-Math.SQRT2, Math.SQRT2]);
  assert.equal(m.min.points[0].y, -4);
  assert.deepEqual(xs(m.max), [-2, 0, 2]);
  const n = solve("quartic", 1, -1, 1);
  assert.deepEqual(
    n.candidates.map((c) => c.source),
    ["left", "inside", "right"],
  );
  assert.deepEqual(xs(n.min), [-1, 1]);
  assert.deepEqual(xs(n.max), [0]);
});

test("闭区间 · 精确比较近驻点差值与非有理点，不能按显示舍入判成并列", () => {
  for (const [id, a, l, r, mid, other] of [
    ["cubic", 2, 1.414213, 1.414214, Math.SQRT2, 1.414213],
    ["quartic", 2, 1.414213, 1.414214, Math.SQRT2, 1.414213],
    ["quadratic", 3, 0.333333, 0.333334, 1 / 3, 0.333334],
    ["exp", 1, -0.000001, 0.000001, 0, 0.000001],
  ]) {
    const m = solve(id, a, l, r);
    assert.deepEqual(xs(m.min), [mid], id);
    assert.deepEqual(xs(m.max), [other], id);
  }
  const log = solve("log", 1, 0.999999, 1.000001);
  assert.deepEqual(xs(log.max), [1]);
  assert.deepEqual(xs(log.min), [0.999999]);
  const tiny = solve("quartic", 0.000001, -0.001001, -0.000999);
  assert.deepEqual(xs(tiny.min), [-0.001]);
  assert.deepEqual(xs(tiny.max), [-0.001001]);
});

test("闭区间 · 折点、常函数、退化一次函数与单点区间", () => {
  const v = solve("absolute", -2, -2, 3);
  assert.deepEqual(xs(v.max), [0]);
  assert.deepEqual(xs(v.min), [3]);
  assert.equal(v.max.points[0].cut.kind, "corner");
  const c = solve("absolute", 0, -1, 1);
  assert.equal(c.max.status, "all");
  assert.equal(c.min.status, "all");
  assert.equal(c.min.points[0].y, 1);
  const s = solve("quadratic", 0, 2, 2);
  assert.deepEqual(
    s.candidates.map((c) => c.source),
    ["single"],
  );
  assert.deepEqual(xs(s.min), [2]);
  assert.deepEqual(xs(s.max), [2]);
  assert.deepEqual(xs(solve("quadratic", 0, -2, 1).min), [1]);
});

test("闭区间 · 对数定义域裁剪后保留上界，左端趋于负无穷，空域不作答", () => {
  const p = solve("log", 0.5, -2, 4);
  assert.deepEqual(p.domain, [{ l: 0, r: 4, lc: false, rc: true }]);
  assert.equal(p.min.status, "unbounded");
  assert.deepEqual(xs(p.max), [2]);
  assert.deepEqual(
    p.candidates.map((c) => c.x),
    [2, 4],
  );
  assert.deepEqual(xs(solve("log", -1, 0, 1).max), [1]);
  assert.equal(solve("log", 1, -4, 0).min.status, "empty");
  assert.equal(solve("log", 1, -4, 0).max.status, "empty");
});

test("闭区间 · 反比例的左右无界方向、域内常值和零点空域", () => {
  for (const a of [-1, 1]) {
    const m = solve("reciprocal", a, -1, 1);
    assert.equal(m.min.status, "unbounded");
    assert.equal(m.max.status, "unbounded");
    for (const x of [-1, 1]) {
      const side = solve("reciprocal", a, x, 0);
      const up = a * x > 0;
      assert.equal(side[up ? "max" : "min"].status, "unbounded");
      assert.deepEqual(xs(side[up ? "min" : "max"]), [x]);
    }
  }
  const flat = solve("reciprocal", 0, -1, 1);
  assert.equal(flat.domain.length, 2);
  assert.equal(flat.max.status, "all");
  assert.equal(flat.min.status, "all");
  assert.equal(solve("reciprocal", 0, 0, 0).max.status, "empty");
});

test("闭区间 · 约分缺口在端点时有限极限不可取，内部缺口保留两段", () => {
  const r = solve("hole", 0.3, -2, 0.3);
  assert.equal(r.max.status, "missing");
  assert.deepEqual(xs(r.min), [-2]);
  assert.equal(solve("hole", 0.3, 0.3, 2).min.status, "missing");
  const m = solve("hole", 0.3, -2, 2);
  assert.deepEqual(m.domain, [
    { l: -2, r: 0.3, lc: true, rc: false },
    { l: 0.3, r: 2, lc: false, rc: true },
  ]);
  assert.deepEqual(xs(m.min), [-2]);
  assert.deepEqual(xs(m.max), [2]);
  assert.equal(solve("hole", -0.1, -0.1, -0.1).min.status, "empty");
});

test("闭区间 · 遍历八类参数，所有有效取值都满足解析界，非法端点被拒绝", () => {
  for (const id of Object.keys(families))
    for (const a of [-4, -1, -0.1, 0, 0.000001, 0.25, 0.5, 1, 3.9, 4]) {
      for (const [l, r] of [
        [-4, 4],
        [0, 4],
        [-4, 0],
        [0.2, 0.9],
        [-0.1, 0.1],
        [-1, -0.000001],
        [0.000001, 3],
      ]) {
        const m = solve(id, a, l, r);
        for (let i = 0; i <= 64; i++) {
          const x = i === 64 ? r : l + ((r - l) * i) / 64;
          const [y] = samplePair(id, a, x);
          if (y === null) continue;
          for (const [ext, dir] of [
            [m.min, -1],
            [m.max, 1],
          ]) {
            assert.notEqual(ext.status, "empty");
            if (!ext.points.length) continue;
            const z = ext.points[0].y;
            assert.ok(
              (y - z) * dir <= 1e-10 * Math.max(1, Math.abs(z)),
              [id, a, l, r, x, y, z].join(" "),
            );
          }
        }
      }
    }
  for (const bad of [5, 0.0000001, NaN, -Infinity])
    assert.throws(() => solve("log", 1, bad, 3), RangeError);
});
