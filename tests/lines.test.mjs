import { test } from "node:test";
import assert from "node:assert/strict";
import { v, origin } from "../src/math/vectors.ts";
import {
  integerLine,
  lineThrough,
  projectPoint,
  intersectLines,
  circleAt,
  radiusSquare,
  intersectLineCircle,
  intersectCircles,
  tangentLines,
  surdValue,
} from "../src/math/analytic.ts";

const close = (actual, expected, tol = 1e-10) =>
  assert.ok(
    Number.isFinite(actual) &&
      Math.abs(actual - expected) <= tol * Math.max(1, Math.abs(expected)),
    actual + " 与 " + expected + " 不符",
  );
const at = (p, x, y) => {
  close(p.x, x);
  close(p.y, y);
};
const pointOn = (p, circle) =>
  close(
    (p.x - circle.center.x) ** 2 + (p.y - circle.center.y) ** 2,
    circle.square,
    2e-9,
  );
const equation = (l, p) => Number(l.a) * p.x + Number(l.b) * p.y + Number(l.c);
const ordered = (points) =>
  points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
const horizontal = (y) => lineThrough(v(0, y), v(1, y));
const vertical = (x) => lineThrough(v(x, 0), v(x, 1));
const axes = [horizontal(0), vertical(0)];

test("直线与圆 · 拒绝非法坐标和超出精度的半径，重合点不造直线", () => {
  assert.equal(lineThrough(v(2, -1), v(2, -1)), null);
  assert.equal(integerLine(0n, 0n, 0n), null);
  assert.equal(integerLine(0n, 0n, 3n), null);
  for (const x of [NaN, Infinity, -Infinity, 0.0000001, -100.000001]) {
    assert.throws(() => lineThrough(origin, v(x, 0)), RangeError);
    assert.throws(() => circleAt(v(0, x), 1), RangeError);
    assert.throws(() => projectPoint(axes[0], v(x, 1)), RangeError);
  }
  for (const r of [-1, 10.000001, Infinity, 0.0000001])
    assert.throws(() => radiusSquare(r), RangeError);
  for (const q of [NaN, -100.000000000001, 100.000000000001, 1e-13])
    assert.throws(() => circleAt(origin, q), RangeError);
  assert.equal(radiusSquare(9.999999), 99.999980000001);
  assert.equal(radiusSquare(0.000001), 1e-12);
});

test("直线与圆 · 一般式系数约分，倾斜角不随取点顺序变化，截距按坐标轴分别给出", () => {
  for (const [p, q, abc, angle, slope, x, y] of [
    [v(2, -1), v(2, 4), [1n, 0n, -2n], 90, null, 2, null],
    [v(3, -2), v(-1, -2), [0n, 1n, 2n], 0, 0, null, -2],
    [v(-1, 2), v(1, 0), [1n, 1n, -1n], 135, -1, 1, 1],
    [origin, v(-3, -3), [1n, -1n, 0n], 45, 1, 0, 0],
    [
      v(1, -3),
      v(4, -1),
      [2n, -3n, -11n],
      (Math.atan(2 / 3) * 180) / Math.PI,
      2 / 3,
      11 / 2,
      -11 / 3,
    ],
    [
      v(-0.123456, 0.123456),
      v(0.123456, -0.123456),
      [1n, 1n, 0n],
      135,
      -1,
      0,
      0,
    ],
  ]) {
    const line = lineThrough(p, q);
    assert.deepEqual(line, lineThrough(q, p));
    assert.deepEqual([line.a, line.b, line.c], abc);
    for (const [f, z] of [
      [line.slope, slope],
      [line.xIntercept, x],
      [line.yIntercept, y],
    ]) {
      if (z === null) assert.equal(f, null);
      else close(f.value, z);
    }
    close(line.angle, angle);
  }
});

test("直线与圆 · 投影垂足在线上，点差垂直，竖直线与水平线均可求距离", () => {
  const l = integerLine(3n, 4n, -25n),
    p = v(7, 8);
  const { foot, distance } = projectPoint(l, p);
  at(foot, 3.64, 3.52);
  close(distance, 5.6);
  close(equation(l, foot), 0);
  at(projectPoint(vertical(3), p).foot, 3, 8);
  at(projectPoint(horizontal(0.5), p).foot, 7, 0.5);
  assert.equal(projectPoint(l, v(3, 4)).distance, 0);
});

test("直线与圆 · 交点和垂直条件用行列式及法向量，平行与重合不混淆", () => {
  const l = integerLine(-6n, -8n, 50n);
  const same = intersectLines(l, integerLine(3n, 4n, -25n));
  assert.equal(same.kind, "coincident");
  assert.equal(same.distance, 0);
  const parallel = intersectLines(l, integerLine(-3n, -4n, -10n));
  assert.equal(parallel.kind, "parallel");
  close(parallel.distance, 7);
  const perpendicular = intersectLines(l, integerLine(-4n, 3n, 0n));
  assert.equal(perpendicular.kind, "perpendicular");
  at(perpendicular.points[0], 3, 4);
  const oblique = intersectLines(vertical(2), l);
  assert.equal(oblique.kind, "intersect");
  at(oblique.points[0], 2, 19 / 4);
  assert.equal(intersectLines(null, l).kind, "invalid");
  assert.equal(intersectLines(horizontal(0), null).points.length, 0);
});

test("直线与圆 · 极近乎平行或垂直仍精确分类，求远处交点不依赖视窗", () => {
  const a = lineThrough(origin, v(99.999999, 99.999998));
  const b = lineThrough(origin, v(100, 99.999999));
  const c = lineThrough(origin, v(99.999999, -100));
  assert.equal(intersectLines(a, b).kind, "intersect");
  assert.equal(intersectLines(a, c).kind, "intersect");
  const far = intersectLines(
    horizontal(1),
    lineThrough(v(-100, 0), v(100, 0.000001)),
  );
  at(far.points[0], 199999900, 1);
  const tiny = projectPoint(a, v(100, 99.999999)).distance;
  assert.ok(tiny > 0 && tiny < 1e-14);
});

test("直线与圆 · 圆方程精确展开，点、实圆、空集分开处理", () => {
  const c = circleAt(v(0.1, -0.2), 0.05);
  assert.equal(c.kind, "circle");
  assert.deepEqual(c.general, [-200000n, 400000n, 0n]);
  const point = circleAt(v(1, 1), 0),
    empty = circleAt(origin, -1);
  assert.equal(point.kind, "point");
  assert.equal(point.radius, 0);
  assert.equal(empty.kind, "empty");
  assert.equal(empty.radius, null);
  assert.equal(intersectLineCircle(horizontal(1), point).kind, "pointOn");
  assert.equal(intersectLineCircle(vertical(2), point).kind, "pointOff");
  assert.equal(intersectLineCircle(horizontal(0), empty).kind, "empty");
  assert.equal(intersectLineCircle(null, c).kind, "invalid");
  assert.equal(tangentLines(origin, empty).kind, "empty");
  assert.equal(tangentLines(origin, point).kind, "point");
});

test("直线与圆 · 割线的弦长、垂足与端点；相切只有一个切点，不能说有一条弦", () => {
  const c = circleAt(v(2, 1), 25),
    secant = intersectLineCircle(vertical(5), c);
  assert.equal(secant.kind, "secant");
  at(secant.foot, 5, 1);
  close(secant.chord, 8);
  close(secant.distance, 3);
  const [p, q] = ordered(secant.points);
  at(p, 5, -3);
  at(q, 5, 5);
  const tangent = intersectLineCircle(horizontal(6), c);
  assert.equal(tangent.kind, "tangent");
  assert.equal(tangent.chord, null);
  assert.equal(tangent.points.length, 1);
  at(tangent.points[0], 2, 6);
  assert.equal(intersectLineCircle(horizontal(6.000001), c).kind, "separate");
  assert.equal(intersectLineCircle(horizontal(5.999999), c).kind, "secant");
});

test("直线与圆 · 距离舍入为半径时，弦长仍根据整数余量计算", () => {
  const near = lineThrough(origin, v(100, 0.000001));
  const c = circleAt(v(0, 1), 1),
    s = intersectLineCircle(near, c);
  assert.equal(s.kind, "secant");
  assert.equal(s.points.length, 2);
  close(s.chord, 2e-8, 1e-20);
  const [a, b] = ordered(s.points);
  at(a, 0, 0);
  close(b.x, 2e-8, 1e-20);
  close(b.y, 2e-16, 1e-28);
  const n = 10n ** 30n;
  assert.equal(surdValue(n, -1n, n * n, 1n), 0);
  close(surdValue(n, -1n, n * n - 1n, 1n), 5e-31, 1e-45);
});

test("直线与圆 · 两圆相交、内切、外切、外离、内含、同心及重合", () => {
  const c = circleAt(origin, 25);
  for (const [x, q, kind, count] of [
    [0, 25, "coincident", 0],
    [0, 9, "concentric", 0],
    [1, 9, "contained", 0],
    [2, 9, "internal", 1],
    [4, 9, "secant", 2],
    [8, 9, "external", 1],
    [8.000001, 9, "separate", 0],
    [-2, 9, "internal", 1],
    [-8, 9, "external", 1],
  ]) {
    const d = circleAt(v(x, 0), q);
    for (const pair of [
      [c, d],
      [d, c],
    ]) {
      const s = intersectCircles(...pair);
      assert.equal(s.kind, kind);
      assert.equal(s.points.length, count);
      close(s.distance, Math.abs(x));
      for (const p of s.points) {
        pointOn(p, c);
        pointOn(p, d);
      }
      if (count === 1) {
        at(s.points[0], Math.sign(x) * 5, 0);
        assert.equal(s.chord, null);
      }
      if (count === 2) {
        close(s.chord, 6);
        at(s.foot, 4, 0);
      }
    }
  }
});

test("直线与圆 · 两圆比较不把近相切舍入成相切，极小非零半径仍有两解", () => {
  const pair = (q, t, x) =>
    intersectCircles(circleAt(origin, q), circleAt(v(x, 0), t));
  assert.equal(Math.sqrt(25 + 1e-12) + Math.sqrt(25 - 1e-12), 10);
  assert.equal(pair(25 + 1e-12, 25 - 1e-12, 10).kind, "separate");
  assert.equal(pair(81 + 9e-12, 16 + 4e-12, 5).kind, "contained");
  assert.equal(pair(1e-12, 1e-12, 1e-6).kind, "secant");
  assert.equal(pair(1e-12, 1e-12, 2e-6).kind, "external");
});

test("直线与圆 · 退化圆与另一方的公共点不能叫切点", () => {
  const c = circleAt(origin, 1);
  for (const [x, q, kind, count] of [
    [1, 0, "pointOn", 1],
    [0, 0, "pointOff", 0],
    [0, -1, "empty", 0],
  ]) {
    const p = circleAt(v(x, 0), q);
    const s = intersectCircles(c, p);
    assert.equal(s.kind, kind);
    assert.equal(s.points.length, count);
  }
  const p = circleAt(origin, 0);
  assert.equal(intersectCircles(p, p).kind, "pointOn");
  assert.equal(intersectCircles(p, circleAt(v(0, 1), 0)).kind, "pointOff");
});

test("直线与圆 · 圆内、圆上、圆外的切线条数和切线长，包含竖直切线", () => {
  const c = circleAt(origin, 9);
  const interior = tangentLines(origin, c);
  assert.equal(interior.kind, "inside");
  assert.equal(interior.points.length, 0);
  const on = tangentLines(v(3, 0), c);
  assert.equal(on.kind, "on");
  assert.equal(on.lines.length, 1);
  at(on.points[0], 3, 0);
  assert.equal(on.lines[0].normal.y, 0);
  const outside = tangentLines(v(3, 4), c);
  assert.equal(outside.kind, "outside");
  assert.equal(outside.lines.length, 2);
  close(outside.length, 4);
  assert.ok(outside.lines.some((l) => l.normal.y === 0));
  const [a, b] = ordered(outside.points);
  at(a, -0.84, 2.88);
  at(b, 3, 0);
});

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
test("直线与圆 · 400 组定种子坐标用联立方程残差和点积独立复核", () => {
  const rng = random(20270701),
    n = () => Math.floor(rng() * 19) - 9;
  let crossed = 0,
    secants = 0,
    twoTangents = 0;
  for (let i = 0; i < 400; i++) {
    const A = v(n(), n()),
      B = v(n(), n()),
      C = v(n(), n()),
      D = v(n(), n());
    const l = lineThrough(A, B),
      m = lineThrough(C, D);
    const pair = intersectLines(l, m);
    const det = (B.x - A.x) * (D.y - C.y) - (D.x - C.x) * (B.y - A.y);
    if (det) {
      crossed++;
      assert.equal(pair.points.length, 1);
      for (const k of [l, m]) close(equation(k, pair.points[0]), 0);
    } else assert.equal(pair.points.length, 0);
    const c = circleAt(C, (1 + (i % 9)) ** 2);
    if (l) {
      const cut = intersectLineCircle(l, c);
      const dx = B.x - A.x,
        dy = B.y - A.y; // Substitute A+t(B−A) into the circle equation.
      const b = 2 * (dx * (A.x - C.x) + dy * (A.y - C.y));
      const delta =
        b * b -
        4 *
          (dx * dx + dy * dy) *
          ((A.x - C.x) ** 2 + (A.y - C.y) ** 2 - c.square);
      assert.equal(cut.points.length, delta < 0 ? 0 : delta === 0 ? 1 : 2);
      for (const p of cut.points) {
        pointOn(p, c);
        close(equation(l, p), 0);
      }
      if (delta > 0) {
        secants++;
        const [u, w] = cut.points;
        close(Math.hypot(u.x - w.x, u.y - w.y), cut.chord);
        at(cut.foot, (u.x + w.x) / 2, (u.y + w.y) / 2);
      }
    }
    const t = tangentLines(A, c);
    if (t.kind === "outside") twoTangents++;
    for (const [j, p] of t.points.entries()) {
      pointOn(p, c);
      const { normal } = t.lines[j];
      close(normal.x * (A.x - p.x) + normal.y * (A.y - p.y), 0);
      close((p.x - C.x) * (p.x - A.x) + (p.y - C.y) * (p.y - A.y), 0);
      close(Math.hypot(A.x - p.x, A.y - p.y), t.length);
    }
  }
  assert.ok(crossed > 330 && secants > 100 && twoTangents > 200);
});

test("直线与圆 · 600 组两圆用余弦定理区间和圆方程独立验算", () => {
  const randomValue = random(80702),
    n = () => Math.floor(randomValue() * 31) - 15;
  for (let i = 0; i < 600; i++) {
    const a = v(n(), n()),
      b = v(n(), n()),
      r = 1 + (Math.abs(n()) % 10),
      s = 1 + (Math.abs(n()) % 10);
    const first = circleAt(a, r * r),
      second = circleAt(b, s * s);
    const pair = intersectCircles(first, second);
    const d2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    if (d2 === 0) {
      assert.equal(pair.kind, r === s ? "coincident" : "concentric");
      continue;
    }
    const left = (r - s) ** 2,
      right = (r + s) ** 2;
    assert.equal(
      pair.kind,
      d2 < left
        ? "contained"
        : d2 === left
          ? "internal"
          : d2 < right
            ? "secant"
            : d2 === right
              ? "external"
              : "separate",
    );
    for (const p of pair.points) {
      pointOn(p, first);
      pointOn(p, second);
      close(equation(pair.axis, p), 0);
    }
    if (pair.points.length === 2)
      close(
        Math.hypot(
          pair.points[0].x - pair.points[1].x,
          pair.points[0].y - pair.points[1].y,
        ),
        pair.chord,
      );
  }
});

test("直线与圆 · 极近圆周的外点仍有两条不同切线，小半径按原值处理", () => {
  const p = v(0, 10);
  for (const q of [99.999999999999, 1e-12]) {
    const c = circleAt(origin, q),
      result = tangentLines(p, c);
    assert.equal(result.kind, "outside");
    const [a, b] = ordered(result.points);
    assert.ok(a.x < 0 && b.x > 0);
    close(a.x, -b.x, 1e-18);
    close(a.y, q / 10, 1e-15);
    if (q > 1) close(result.length, 1e-6, 1e-18);
    else close(a.y, 1e-13, 1e-26);
  }
  const tangent = tangentLines(p, circleAt(origin, 100));
  assert.equal(tangent.kind, "on");
  assert.equal(tangent.lines.length, 1);
  assert.deepEqual(tangent.lines[0].exact, horizontal(10));
});

test("直线与圆 · 平移后以整数方程独立验证切线过给定点、到圆心距离恰为半径", () => {
  for (const [x, y] of [
    [3, 4],
    [-3, 4],
    [4, -3],
    [0, 5],
    [-4, 3],
  ]) {
    for (const scale of [1, 0.000001, 1.999999]) {
      const c = v(-30.123456, 74.876543);
      const p = v(+(c.x + x * scale).toFixed(6), +(c.y + y * scale).toFixed(6));
      const radius = +(3 * scale).toFixed(6);
      const result = tangentLines(p, circleAt(c, radiusSquare(radius)));
      assert.equal(result.lines.length, 2);
      const tick = (n) => BigInt(Math.round(n * 1e6));
      for (const l of result.lines) {
        const { a, b, c: k } = l.exact;
        const evalAt = (u) => a * tick(u.x) + b * tick(u.y) + k * 1000000n;
        assert.equal(evalAt(p), 0n);
        assert.equal(evalAt(c) ** 2n, tick(radius) ** 2n * (a * a + b * b));
      }
    }
  }
});
