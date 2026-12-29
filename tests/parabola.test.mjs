import test from "node:test";
import assert from "node:assert/strict";
import {
  initialParabola,
  solveSection,
  parabolaPoint,
  projectParabola,
} from "../src/math/parabola.ts";
const solve = (params = {}) =>
  solveSection({ ...initialParabola, mode: "free", ...params });
const kinds = ["parabola", "ellipse", "hyperbola"];
const openings = ["right", "left", "up", "down"];
const ellipse = { kind: "ellipse", values: [5, 3] };
const hyper = { kind: "hyperbola", values: [2, 1] };
const near = (x, y, tol = 1e-10) =>
  assert.ok(
    Number.isFinite(x) && Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)),
    x + " ≠ " + y,
  );
const xy = (p, x, y) => {
  near(p.x, x);
  near(p.y, y);
};
const value = (r) => (r === null ? null : r.value);
const tuple = (r) => [r.degree, r.type, r.points.length];
const frac = (r, n, d) =>
  assert.deepEqual([r.num, r.den], [BigInt(n), BigInt(d)]);
function lower(r) {
  assert.equal(r.delta, null);
  assert.equal(r.sum, null);
  assert.equal(r.product, null);
  assert.equal(r.chord, null);
  assert.equal(r.mid, null);
}

test("抛物线综合 · 拒绝负焦准距、非法精度、越界坐标和无意义焦点模式", () => {
  for (const bad of [
    { kind: "circle" },
    { axis: "z" },
    { opening: "diagonal" },
    { mode: "parallel" },
    { vertical: 1 },
    { values: [-1, 1] },
    { values: [1, -4.000001] },
    { values: [101, 1] },
    { values: [2, 0.0000001] },
    { values: [2] },
    { values: [NaN, 1] },
    { ...ellipse, values: [5, -1] },
    { line: [1, 0] },
    { line: [Infinity, 1, 2] },
    { line: [1, 100.000001, 0] },
    { line: [0, 1, 1e-7] },
    { ...ellipse, mode: "focus" },
    { ...hyper, mode: "focus" },
  ])
    assert.throws(() => solve(bad), RangeError);
  for (const p of [
    { values: [0, 2] },
    { ...ellipse, values: [3, 5] },
    { ...hyper, values: [0, 3] },
    { ...hyper, values: [3, 0] },
  ]) {
    const s = solve(p);
    assert.equal(s.shape.usable, false);
    for (const field of ["result", "family", "focal", "probe", "line"])
      assert.equal(s[field], null);
  }
});

test("抛物线综合 · 四开口方向的焦点、垂足、曲线参数及拖动反推", () => {
  const expected = [
    [
      [2, 0],
      [8, -8],
      [-2, -8],
    ],
    [
      [-2, 0],
      [-8, -8],
      [2, -8],
    ],
    [
      [0, 2],
      [-8, 8],
      [-8, -2],
    ],
    [
      [0, -2],
      [-8, -8],
      [-8, 2],
    ],
  ];
  openings.forEach((opening, i) => {
    const s = solve({ opening, values: [4, -2] });
    const { p, focus, foot, distance } = s.probe;
    const [f, c, h] = expected[i];
    xy(focus, ...f);
    xy(p, ...c);
    xy(foot, ...h);
    near(distance, 10);
    near(Math.hypot(p.x - focus.x, p.y - focus.y), distance);
    near(Math.hypot(p.x - foot.x, p.y - foot.y), distance);
    for (const t of [-4, -3.456789, 0, 0.000001, 1.56789, 4]) {
      const q = parabolaPoint(opening, 4, t);
      assert.equal(projectParabola(opening, 4, q, t), t);
    }
  });
  assert.equal(projectParabola("right", 0, { x: 1, y: 1 }, 0), null);
  assert.equal(projectParabola("left", 1, { x: NaN, y: 1 }, 0), null);
});

test("抛物线综合 · y²=4x 与 y=x+n 精确区分相切两侧，切点不计作一条弦", () => {
  for (const [n, type] of [
    [0.999999, "two"],
    [1, "touch"],
    [1.000001, "empty"],
  ]) {
    const s = solve({ values: [2, 1], line: [1, n, 0] });
    const r = s.result;
    assert.equal(r.degree, 2);
    assert.equal(r.type, type);
    assert.equal(r.points.length, n < 1 ? 2 : n === 1 ? 1 : 0);
    assert.equal(Math.sign(Number(r.delta)), Math.sign(1 - n));
    assert.equal(s.family.operator, "<");
    frac(s.family.threshold, 1, 1);
    if (n === 1) {
      xy(r.points[0], 1, 2);
      assert.equal(r.chord, null);
      assert.equal(r.mid, null);
      assert.equal(r.delta, 0n);
      frac(r.sum, 2, 1);
      frac(r.product, 1, 1);
    } else if (n > 1) {
      assert.equal(r.sum, null);
      assert.equal(r.product, null);
    }
  }
  const s = solve({ line: [1, -1, 0], values: [2, 1] });
  const { A, B, C, variable } = s.result.coefficients;
  assert.deepEqual([A, B, C, variable], [1n, -6n, 1n, "x"]);
  frac(s.result.sum, 6, 1);
  frac(s.result.product, 1, 1);
  near(s.result.chord, 8);
  xy(s.result.mid, 3, 2);
});

test("抛物线综合 · 竖直线直接消去 x，区分一根、相切和穿轴", () => {
  const s = solve({ values: [2, 1], line: [3, 1, 0], vertical: true });
  const r = s.result;
  assert.equal(s.line.slope, null);
  assert.equal(r.coefficients.variable, "y");
  xy(r.points[0], 1, -2);
  xy(r.points[1], 1, 2);
  near(r.chord, 4);
  frac(r.chordSquared, 16, 1);
  frac(r.sum, 0, 1);
  frac(r.product, -4, 1);
  xy(r.mid, 1, 0);
  assert.deepEqual(tuple(solve({ vertical: true, line: [0, 0, 0] }).result), [
    2,
    "touch",
    1,
  ]);
  assert.deepEqual(tuple(solve({ vertical: true, line: [0, -1, 0] }).result), [
    2,
    "empty",
    0,
  ]);
  const up = solve({
    values: [2, 1],
    opening: "up",
    line: [3, 4, 0],
    vertical: true,
  });
  assert.deepEqual(tuple(up.result), [1, "linear", 1]);
  lower(up.result);
  xy(up.result.points[0], 4, 4);
  assert.equal(up.family.kind, "linear");
});
test("抛物线综合 · 水平或竖直平行对称轴时仅一次，经过焦点也不套焦点弦公式", () => {
  openings.forEach((opening, i) => {
    const vertical = i >= 2;
    const s = solve({ values: [2, 1], opening, line: [0, -4, 0], vertical });
    assert.deepEqual(tuple(s.result), [1, "linear", 1]);
    lower(s.result);
    xy(
      s.result.points[0],
      ...[
        [4, -4],
        [-4, -4],
        [-4, 4],
        [-4, -4],
      ][i],
    );
    const a = solve({
      mode: "focus",
      values: [2, 1],
      opening,
      vertical,
      line: [0, 0, 0],
    });
    lower(a.result);
    xy(a.result.points[0], 0, 0);
    assert.equal(a.focal.length, null);
    assert.equal(a.focal.product, null);
  });
});
test("抛物线综合 · 焦点弦定值与最值覆盖四开口，p 为百万分之一也精确", () => {
  for (const opening of openings)
    for (const p of [0.000001, 2, 99.999999]) {
      const horizontal = opening === "right" || opening === "left";
      for (const [k, vertical] of [
        [1, false],
        [-0.25, false],
        [0, horizontal],
      ]) {
        const s = solve({
          mode: "focus",
          opening,
          values: [p, 1],
          line: [k, 2, 1],
          vertical,
        });
        const w = horizontal ? "y" : "x";
        const [a, b] = s.result.points;
        near(a[w] * b[w], -p * p);
        near(s.focal.product.value, -p * p);
        near(s.focal.length.value, s.result.chord);
        near(s.focal.minimum, 2 * p);
        assert.equal(s.focal.attainsMinimum, k === 0);
        if (k === 0) near(s.result.chord, 2 * p);
        else assert.ok(s.result.chord > 2 * p);
      }
    }
  const s = solve({ values: [2, 1], line: [2, -2, 0] });
  assert.ok(s.focal);
  frac(s.focal.length, 5, 1);
  assert.equal(solve({ values: [2, 1], line: [2, -2.000001, 0] }).focal, null);
});

test("抛物线综合 · 以水平或竖直开口为基础，截距正负与开口反向同步", () => {
  const scenarios = [
    ["right", 2, false, "<", 0.5],
    // For y²=−4x, (kx+n)²+4x=0 gives Δ=16(1+kn).
    ["left", 2, false, ">", -0.5],
    ["right", -2, false, ">", -0.5],
    ["left", -2, false, "<", 0.5],
    ["up", 2, false, ">", -4],
    ["down", 2, false, "<", 4],
    ["right", 0, true, ">", 0],
    ["left", 0, true, "<", 0],
  ];
  for (const [opening, k, vertical, op, n] of scenarios) {
    for (const delta of [-0.000001, 0, 0.000001]) {
      const s = solve({
        opening,
        values: [2, 1],
        line: [k, +(n + delta).toFixed(6), 0],
        vertical,
      });
      assert.equal(s.family.operator, op);
      assert.equal(s.family.squared, false);
      near(s.family.threshold.value, n);
      assert.equal(
        s.result.type,
        !delta ? "touch" : (op === ">") === delta > 0 ? "two" : "empty",
      );
    }
  }
});

test("抛物线综合 · 双曲线与渐近线平行时分别降至一次或非零常量", () => {
  for (const [axis, k] of [
    ["x", 0.5],
    ["x", -0.5],
    ["y", 2],
    ["y", -2],
  ]) {
    const s = solve({ ...hyper, axis, line: [k, 1, 0] });
    assert.deepEqual(tuple(s.result), [1, "linear", 1]);
    lower(s.result);
    assert.equal(s.family.kind, "asymptote");
    if (axis === "x") xy(s.result.points[0], -1 / k, 0);
    const none = solve({ ...hyper, axis, line: [k, 0, 0] });
    assert.deepEqual(tuple(none.result), [0, "constant", 0]);
    lower(none.result);
    assert.equal(none.family.kind, "asymptote");
    for (const gap of [0.000001, -0.000001]) {
      const q = solve({ ...hyper, axis, line: [+(k + gap).toFixed(6), 1, 0] });
      assert.equal(q.result.degree, 2);
      assert.notEqual(q.result.delta, null);
    }
  }
  const nearLine = solve({ ...hyper, values: [3, 1], line: [0.333333, 0, 0] });
  assert.deepEqual(tuple(nearLine.result), [2, "two", 2]);
});

test("抛物线综合 · 椭圆平行弦最值与超出相切阈值，纵向交换分母", () => {
  const s = solve({ ...ellipse, line: [1, 0, 0] });
  assert.equal(s.family.extreme, "max");
  frac(s.family.threshold, 34, 1);
  near(s.result.chord, 30 / Math.sqrt(17));
  near(s.family.bound, s.result.chord);
  for (const [axis, a] of [
    ["x", 5],
    ["y", 3],
  ]) {
    for (const [gap, type] of [
      [-0.000001, "two"],
      [0, "touch"],
      [0.000001, "empty"],
    ]) {
      const k = solve({
        ...ellipse,
        axis,
        vertical: true,
        line: [-2, a + gap, 0],
      });
      assert.equal(k.result.type, type);
      assert.equal(k.family.operator, "<");
      frac(k.family.threshold, a * a, 1);
    }
  }
  const circle = solve({ ...ellipse, values: [3, 3], line: [0.125, 0, 0] });
  near(circle.result.chord, 6);
});
test("抛物线综合 · 双曲线平行弦的最短、下确界与退化方向", () => {
  const through = solve({ ...hyper, line: [0, 0, 0] });
  assert.equal(through.family.operator, ">");
  frac(through.family.threshold, -1, 1);
  assert.equal(through.family.extreme, "min");
  near(through.family.bound, 4);
  const other = solve({ ...hyper, vertical: true, line: [0, 3, 0] });
  assert.equal(other.family.extreme, "none");
  frac(other.family.threshold, 4, 1);
  near(other.result.chord, Math.sqrt(5));
  assert.equal(solve({ ...hyper, line: [0.5, 0, 0] }).family.bound, null);
});

test("抛物线综合 · 指定中点时梯度给方向，先求候选再验证两个交点", () => {
  const s = solve({ ...ellipse, mode: "midpoint", line: [0, 1, 1] });
  assert.equal(s.automatic, true);
  assert.deepEqual([s.line.a, s.line.b, s.line.c], [9n, 25n, -34n]);
  xy(s.result.mid, 1, 1);
  for (const [x, y, type] of [
    [5, 0, "touch"],
    [6, 0, "empty"],
    [1, 0, "two"],
  ]) {
    const state = solve({ ...ellipse, mode: "midpoint", line: [0.25, x, y] });
    assert.equal(state.line.slope, null);
    assert.equal(state.result.type, type);
    if (type !== "two") assert.equal(state.result.mid, null);
  }
  const p = solve({ values: [2, 1], mode: "midpoint", line: [0, 3, 2] });
  frac(p.line.slope, 1, 1);
  frac(p.line.yIntercept, -1, 1);
  xy(p.result.mid, 3, 2);
  near(p.result.chord, 8);
  const axis = solve({ values: [2, 1], mode: "midpoint", line: [0, 1, 0] });
  assert.equal(axis.line.slope, null);
  near(axis.result.chord, 4);
});
test("抛物线综合 · 中心不唯一、双曲线上无效的候选以及定点锁定", () => {
  const center = solve({ ...ellipse, mode: "midpoint", line: [0.75, 0, 0] });
  assert.equal(center.automatic, false);
  frac(center.line.slope, 3, 4);
  xy(center.result.mid, 0, 0);
  const invalid = solve({ ...hyper, mode: "midpoint", line: [0.5, 0, 0] });
  assert.equal(invalid.automatic, false);
  lower(invalid.result);
  const impossible = solve({ ...hyper, mode: "midpoint", line: [0, 1, 0] });
  assert.equal(impossible.result.type, "empty");
  for (const k of [-100, -1.234567, 0, 0.125, 1, 100]) {
    const p = solve({ ...ellipse, mode: "fixed", line: [k, 3, 2] });
    assert.deepEqual(tuple(p.result), [2, "two", 2]);
    assert.equal(p.line.a * 3n + p.line.b * 2n + p.line.c, 0n);
    near(p.line.yIntercept.value, 2 - 3 * k);
  }
});
test("抛物线综合 · 小根及已知点处相切不被浮点消去", () => {
  const tiny = solve({ values: [2, 1], line: [0.000001, 0.000001, 0] });
  const [a, b] = tiny.result.points;
  assert.ok(a.x > 0 && a.x < 1e-12);
  near(a.x * b.x, 1);
  near((a.y * a.y) / a.x, 4);
  near((b.y * b.y) / b.x, 4);
  for (const [k, type] of [
    [0.999999, "two"],
    [1, "touch"],
    [1.000001, "two"],
  ]) {
    const s = solve({ values: [2, 1], mode: "fixed", line: [k, 1, 2] });
    assert.equal(s.result.type, type);
    assert.ok(s.result.points.some((p) => p.x === 1 && p.y === 2));
  }
  const nearFocus = solve({
    mode: "focus",
    values: [0.000001, 0],
    vertical: true,
  });
  assert.equal(nearFocus.anchor.x, 0.0000005);
  frac(nearFocus.result.chordSquared, 1, 250000000000);
});

test("抛物线综合 · 真实极值和极小参数下所有交点、根系关系与阈值均有限", () => {
  for (const kind of kinds)
    for (const opening of openings)
      for (const mode of ["fixed", "midpoint", "free"])
        for (const values of kind === "parabola"
          ? [
              [0.000001, -4],
              [99.999999, 0.000001],
            ]
          : [
              [0.000002, 0.000001],
              [100, 0.000001],
              [99.123456, 98.135799],
            ]) {
          const s = solve({
            kind,
            opening,
            mode,
            values,
            line: [-99.999997, -98.813579, 99.975311],
          });
          for (const part of [s.result, s.family, s.focal]) {
            const check = (v) => {
              if (typeof v === "number") assert.ok(Number.isFinite(v));
              if (v && typeof v === "object") Object.values(v).forEach(check);
            };
            check(part);
          }
        }
});

// Independent normalised coordinates: solve along a unit direction through
// the given point, without using the integer substitution or its variable.
test("抛物线综合 · 1200 组独立参数化检验覆盖三种曲线、四开口、斜率及竖直输入", () => {
  let seed = 2027;
  const choose = (n) => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  };
  const counts = new Map();
  for (let i = 0; i < 1200; i++) {
    const kind = kinds[i % 3],
      axis = i % 7 < 3 ? "y" : "x",
      opening = openings[i % 4];
    const p = 1 + choose(9),
      a = 5 + choose(6),
      b = 1 + choose(4);
    const k = (choose(21) - 10) / 4,
      x = (choose(41) - 20) / 4,
      y = (choose(41) - 20) / 4,
      vertical = i % 5 === 0;
    const values = kind === "parabola" ? [p, 1] : [a, b];
    const { result: r, family } = solve({
      kind,
      axis,
      opening,
      values,
      vertical,
      mode: "fixed",
      line: [k, x, y],
    });
    const dx = vertical ? 0 : 1 / Math.hypot(1, k),
      dy = vertical ? 1 : k * dx;
    const at = (t) => [x + t * dx, y + t * dy];
    const evaluate = ([x, y]) => {
      if (kind === "parabola") {
        if (opening === "right") return y * y - 2 * p * x;
        if (opening === "left") return y * y + 2 * p * x;
        if (opening === "up") return x * x - 2 * p * y;
        return x * x + 2 * p * y;
      }
      const [u, w] = axis === "x" ? [x, y] : [y, x];
      return (u / a) ** 2 + (kind === "ellipse" ? 1 : -1) * (w / b) ** 2 - 1;
    };
    const c = evaluate(at(0)),
      l = evaluate(at(-1)),
      h = evaluate(at(1));
    const q = (l + h) / 2 - c,
      z = (h - l) / 2;
    const d = z * z - 4 * q * c;
    const type =
      Math.abs(q) < 1e-10
        ? Math.abs(z) < 1e-10
          ? "constant"
          : "linear"
        : Math.abs(d) < 1e-9
          ? "touch"
          : d > 0
            ? "two"
            : "empty";
    assert.equal(r.type, type);
    counts.set(type, (counts.get(type) || 0) + 1);
    if (r.degree === 2) {
      const n = vertical ? x : y - k * x;
      const diff =
        ((family.squared ? n * n : n) - family.threshold.value) *
        (family.operator === ">" ? 1 : -1);
      assert.equal(diff > 1e-9, type === "two");
      assert.equal(Math.abs(diff) < 1e-9, type === "touch");
    } else lower(r);
    for (const p of r.points) {
      near(evaluate([p.x, p.y]), 0, 1e-7);
      near((p.x - x) * dy - (p.y - y) * dx, 0);
    }
    if (type === "two") {
      const [first, second] = r.points;
      const v = vertical ? "y" : "x";
      near(first[v] + second[v], value(r.sum), 1e-8);
      near(first[v] * second[v], value(r.product), 1e-8);
      near(r.chord, Math.hypot(second.x - first.x, second.y - first.y));
      near(r.chord, Math.sqrt(d) / Math.abs(q), 1e-8);
      xy(r.mid, ...at(-z / (2 * q)));
    }
  }
  for (const t of ["two", "empty", "touch", "linear"])
    assert.ok(counts.has(t), t);
});
