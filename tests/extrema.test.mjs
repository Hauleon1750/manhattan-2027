import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeTrend as analyze,
  pointAt,
  samplePair,
  families,
} from "../src/math/extrema.ts";

const signs = (m) => m.cells.map((c) => c.sign);
const roles = (m) => m.cuts.map((c) => c.role);
const ranges = (m) =>
  m.trends.map(({ interval: i, sign }) => [i.l, i.r, i.lc, i.rc, sign]);

test("导数应用 · 二次开口翻转，降为一次时零点消失，远处极值仍在", () => {
  for (const a of [1, 2, -3, 0.000001, -0.000001]) {
    const m = analyze("quadratic", a);
    assert.deepEqual(m.roots, [1 / a]);
    assert.deepEqual(signs(m), [-Math.sign(a), Math.sign(a)]);
    assert.deepEqual(roles(m), [a > 0 ? "valley" : "peak"]);
    assert.equal(m.cuts[0].y, -1 / a);
    assert.equal(pointAt(m, 1 / a).d, 0);
  }
  const line = analyze("quadratic", 0);
  assert.deepEqual(line.roots, []);
  assert.deepEqual(ranges(line), [[-Infinity, Infinity, false, false, -1]]);
  assert.equal(pointAt(line, 3).y, -6);
});

test("导数应用 · 三次导数的无根、二重根和两单根，驻点未变号可合并", () => {
  const m = analyze("cubic", 1);
  assert.deepEqual(m.roots, [-1, 1]);
  assert.deepEqual(signs(m), [1, -1, 1]);
  assert.deepEqual(roles(m), ["peak", "valley"]);
  assert.deepEqual(
    m.cuts.map((v) => v.y),
    [2, -2],
  );
  const flat = analyze("cubic", 0);
  assert.deepEqual(flat.roots, [0]);
  assert.equal(flat.cuts[0].order, 2);
  assert.deepEqual(roles(flat), ["flat"]);
  assert.deepEqual(signs(flat), [1, 1]);
  assert.deepEqual(ranges(flat), [[-Infinity, Infinity, false, false, 1]]);
  assert.equal(pointAt(flat, 0).d, 0);
  assert.deepEqual(analyze("cubic", -0.000001).roots, []);
  assert.deepEqual(signs(analyze("cubic", -3)), [1]);
});

test("导数应用 · 四次函数三处极值，三重根处变号，负参数只留一个单根", () => {
  const m = analyze("quartic", 2);
  assert.deepEqual(m.roots, [-Math.SQRT2, 0, Math.SQRT2]);
  assert.deepEqual(signs(m), [-1, 1, -1, 1]);
  assert.deepEqual(roles(m), ["valley", "peak", "valley"]);
  assert.deepEqual(
    m.cuts.map((c) => c.y),
    [-4, 0, -4],
  );
  assert.equal(pointAt(m, Math.SQRT2).d, 0);
  for (const a of [0, -0.000001, -4]) {
    const one = analyze("quartic", a);
    assert.deepEqual(one.roots, [0]);
    assert.equal(one.cuts[0].order, a === 0 ? 3 : 1);
    assert.deepEqual(roles(one), ["valley"]);
    assert.deepEqual(signs(one), [-1, 1]);
  }
});

test("导数应用 · 根与六位小数精确对齐，微小非零导数不按容差置零", () => {
  for (const [a, r] of [
    [0.49, 0.7],
    [0.000001, 0.001],
    [0.015625, 0.125],
    [0.398161, 0.631],
  ]) {
    const m = analyze("cubic", a);
    assert.deepEqual(m.roots, [-r, r]);
    assert.equal(pointAt(m, r).d, 0);
    assert.ok(pointAt(m, (r * 1e6 - 1) / 1e6).d < 0);
    assert.ok(pointAt(m, (r * 1e6 + 1) / 1e6).d > 0);
  }
  assert.equal(pointAt(analyze("quartic", 0), -0.000001).d, -4e-18);
  assert.equal(pointAt(analyze("quadratic", 0.4), 2.5).d, 0);
});

test("导数应用 · 绝对值折点可取极值，零系数时处处可导且没有严格极值", () => {
  for (const a of [1, -3]) {
    const m = analyze("absolute", a);
    assert.deepEqual(m.roots, []);
    assert.equal(m.cuts[0].kind, "corner");
    assert.deepEqual(roles(m), [a > 0 ? "valley" : "peak"]);
    assert.equal(pointAt(m, 0).y, 1);
    assert.equal(pointAt(m, 0).d, null);
    assert.equal(pointAt(m, -2).d, -a);
  }
  const constant = analyze("absolute", 0);
  assert.equal(constant.roots, "all");
  assert.deepEqual(roles(constant), []);
  assert.deepEqual(signs(constant), [0]);
  assert.equal(pointAt(constant, 0).d, 0);
});

test("导数应用 · 反比例两支、零系数及约分留下的缺口不能拼接", () => {
  for (const a of [-1, 0, 3]) {
    const m = analyze("reciprocal", a);
    const s = a === 0 ? 0 : -Math.sign(a);
    assert.deepEqual(ranges(m), [
      [-Infinity, 0, false, false, s],
      [0, Infinity, false, false, s],
    ]);
    assert.equal(pointAt(m, 0).y, null);
    assert.equal(pointAt(m, 0).d, null);
    assert.deepEqual(m.roots, a === 0 ? "all" : []);
    const hole = analyze("hole", a);
    assert.deepEqual(ranges(hole), [
      [-Infinity, a, false, false, 1],
      [a, Infinity, false, false, 1],
    ]);
    assert.equal(pointAt(hole, a).y, null);
    assert.equal(pointAt(hole, a).d, null);
    assert.equal(hole.cuts[0].role, "gap");
    assert.equal(pointAt(hole, a === 0 ? 1 : 0).d, 1);
  }
});

test("导数应用 · 指数正因子、对数正半轴及域外伪根", () => {
  for (const a of [-4, -0.1, 0, 0.3, 1, 4]) {
    const exp = analyze("exp", a);
    const root = (Math.round(a * 1e6) - 1e6) / 1e6;
    assert.deepEqual(exp.roots, [root]);
    assert.deepEqual(signs(exp), [-1, 1]);
    assert.equal(pointAt(exp, root).d, 0);
    assert.equal(pointAt(exp, root).y, -Math.exp(root));
    const log = analyze("log", a);
    assert.deepEqual(log.domain, [{ l: 0, r: Infinity, lc: false, rc: false }]);
    for (const x of [-1, 0]) {
      assert.equal(pointAt(log, x).d, null);
      assert.equal(pointAt(log, x).y, null);
    }
    assert.deepEqual(log.roots, a > 0 ? [1 / a] : []);
    assert.deepEqual(signs(log), a > 0 ? [1, -1] : [1]);
    assert.deepEqual(roles(log), a > 0 ? ["gap", "peak"] : ["gap"]);
  }
});

test("导数应用 · 八类解析符号分段与独立五点差分及分段内的严格顺序相符", () => {
  const f = {
    quadratic: (a, x) => a * x * x - 2 * x,
    cubic: (a, x) => x ** 3 - 3 * a * x,
    quartic: (a, x) => x ** 4 - 2 * a * x * x,
    absolute: (a, x) => a * Math.abs(x) + 1,
    exp: (a, x) => (x - a) * Math.exp(x),
    log: (a, x) => Math.log(x) - a * x,
    reciprocal: (a, x) => a / x,
    hole: (a, x) => (x * x - a * a) / (x - a),
  };
  assert.deepEqual(Object.keys(families).sort(), Object.keys(f).sort());
  for (const [id, formula] of Object.entries(f))
    for (const a of [-3, -0.333333, 0, 0.25, 1, 3.81]) {
      const m = analyze(id, a);
      for (const { interval: i, sign } of m.cells) {
        const l = Math.max(-4, i.l),
          r = Math.min(4, i.r);
        if (l >= r) continue;
        const u = (2 * l + r) / 3,
          v = (l + 2 * r) / 3;
        assert.equal(
          Math.sign(formula(a, v) - formula(a, u)) || 0,
          sign,
          id + " " + a,
        );
        const x = (l + r) / 2,
          t = 0.0001;
        const g = (y) => formula(a, y);
        const d =
          (g(x - 2 * t) - 8 * g(x - t) + 8 * g(x + t) - g(x + 2 * t)) /
          (12 * t);
        const [Y, D] = samplePair(id, a, x);
        assert.ok(Math.abs(Y - g(x)) < 1e-9);
        assert.ok(
          Math.abs(D - d) < 1e-7 * Math.max(1, Math.abs(D)),
          id + " " + a + " " + x,
        );
      }
    }
});
test("导数应用 · 预设白名单及参数边界", () => {
  for (const a of [4.000001, -4.000001, 0.0000001, NaN, Infinity]) {
    assert.throws(() => analyze("cubic", a), RangeError);
    assert.throws(() => pointAt(analyze("cubic", 1), a), RangeError);
  }
  assert.throws(() => analyze("constructor", 0), RangeError);
});
