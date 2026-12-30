import test from "node:test";
import assert from "node:assert/strict";
import { v, origin } from "../src/math/vectors.ts";
import {
  conicShape,
  solveConic,
  curvePoint,
  orient,
  localCoordinates,
  projectConic,
  sweepBounds,
  motionFrame,
} from "../src/math/conics.ts";

const near = (x, y, tol = 1e-10) =>
  assert.ok(
    Number.isFinite(x) && Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)),
    x + " 与 " + y + " 不符",
  );
const relative = (x, y, tol = 1e-12) =>
  assert.ok(Math.abs(x - y) <= Math.abs(y) * tol, x + " 与 " + y + " 不符");
const at = (p, x, y) => {
  near(p.x, x);
  near(p.y, y);
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ellipse = (a, b, t = 0, axis = "x") =>
  solveConic("ellipse", axis, [a, b, t]);
const hyper = (a, b, t = 0, branch = 1, axis = "x") =>
  solveConic("hyperbola", axis, [a, b, t], branch);

test("椭圆与双曲线 · 非法长度、精度、参数和分支先行拒绝", () => {
  for (const kind of ["ellipse", "hyperbola"])
    for (const bad of [-1, 100.000001, 1e-7, Infinity, NaN]) {
      for (const pair of [
        [bad, 1],
        [1, bad],
      ])
        assert.throws(() => conicShape(kind, "x", ...pair), RangeError);
    }
  for (const t of [360.000001, -360.000001, 1e-7, Infinity, NaN])
    assert.throws(() => ellipse(5, 3, t), RangeError);
  for (const t of [4.000001, -4.000001, 1e-7, NaN])
    assert.throws(() => hyper(3, 4, t), RangeError);
  for (const branch of [0, 2, -3])
    assert.throws(() => hyper(3, 4, 1, branch), RangeError);
  assert.throws(() => solveConic("ellipse", "x", [3, 4]), RangeError);
  assert.throws(() => solveConic("ellipse", "z", [5, 3, 0]), RangeError);
  assert.throws(() => solveConic("parabola", "x", [5, 3, 0]), RangeError);
});

test("椭圆与双曲线 · 退化轨迹与无效配置独立于有效标准式", () => {
  for (const [state, status] of [
    [ellipse(3, 5), "swapped"],
    [ellipse(0, 3), "swapped"],
    [ellipse(0, 0), "origin"],
    [ellipse(3, 0), "segment"],
    [hyper(3, 0), "rays"],
    [hyper(0, 3), "bisector"],
    [hyper(0, 0), "undetermined"],
  ]) {
    assert.equal(state.shape.status, status);
    assert.equal(state.point, null);
    assert.equal(state.shape.e, null);
    assert.equal(state.shape.directrix, null);
    assert.equal(projectConic(state, origin), null);
    assert.equal(sweepBounds(state.shape), null);
  }
});

test("椭圆与双曲线 · 圆极限的两焦点重合，没有有限准线和非退化焦点三角形", () => {
  const s = ellipse(4, 4, 90);
  assert.equal(s.shape.status, "circle");
  assert.equal(s.shape.c, 0);
  assert.equal(s.shape.e, 0);
  assert.equal(s.shape.directrix, null);
  assert.equal(s.point.foot, null);
  assert.equal(s.point.triangle, null);
  at(s.point.p, 0, 4);
  assert.equal(s.point.d1, 4);
  assert.equal(s.point.d2, 4);
  assert.deepEqual(s.shape.foci, [origin, origin]);
});

test("椭圆与双曲线 · 椭圆 a=5、b=3 的焦点和、焦点三角形、准线与顶点", () => {
  const { shape: s, point: p } = ellipse(5, 3, 90);
  assert.equal(s.status, "ellipse");
  assert.equal(s.c2, 16000000000000n);
  assert.deepEqual(s.foci, [v(-4, 0), v(4, 0)]);
  assert.equal(s.focalLength, 8);
  near(s.e, 0.8);
  near(s.directrix, 25 / 4);
  assert.deepEqual(s.vertices, [v(-5, 0), v(5, 0)]);
  assert.deepEqual(s.secondary, [v(0, -3), v(0, 3)]);
  at(p.p, 0, 3);
  near(p.d1, 5);
  near(p.d2, 5);
  near(p.invariant, 10);
  near(p.triangle.area, 12);
  near(p.triangle.perimeter, 18);
  near(p.triangle.angle, (2 * Math.atan2(4, 3) * 180) / Math.PI);
  near(p.focusDistance / p.directrixDistance, 0.8);
  at(p.foot, 25 / 4, 3);
  assert.equal(ellipse(5, 3, 0).point.triangle, null);
});

test("椭圆与双曲线 · 双曲线左右两支分别计算有向差，平移参数至顶点时三角形退化", () => {
  for (const branch of [-1, 1]) {
    const { shape: s, point: p } = hyper(3, 4, 0.75, branch);
    assert.equal(s.status, "hyperbola");
    assert.equal(s.c2, 25000000000000n);
    assert.equal(s.c, 5);
    assert.equal(s.focalLength, 10);
    near(s.e, 5 / 3);
    near(s.directrix, 9 / 5);
    assert.deepEqual(s.foci, [v(-5, 0), v(5, 0)]);
    at(p.p, branch * 3.75, 3);
    near(p.d1 - p.d2, branch * 6);
    near(p.invariant, 6);
    near(p.triangle.area, 15);
    near(p.triangle.perimeter, 22.5);
    at(p.foot, branch * 1.8, 3);
    near(p.focusDistance / p.directrixDistance, 5 / 3);
    const vertex = hyper(3, 4, 0, branch).point;
    assert.equal(vertex.triangle, null);
    at(vertex.p, branch * 3, 0);
  }
});

test("椭圆与双曲线 · 横纵对换保持两焦距、焦点三角形和准线距离", () => {
  for (const kind of ["ellipse", "hyperbola"])
    for (const branch of [-1, 1]) {
      const input = kind === "ellipse" ? [6, 1.25, -57.8] : [2.5, 8, 1.725];
      const x = solveConic(kind, "x", input, branch),
        y = solveConic(kind, "y", input, branch);
      for (const key of ["foci", "vertices", "secondary"])
        x.shape[key].forEach((p, i) => at(y.shape[key][i], p.y, p.x));
      for (const key of ["p", "foot"])
        at(y.point[key], x.point[key].y, x.point[key].x);
      for (const key of ["d1", "d2", "directrixDistance", "invariant"])
        near(x.point[key], y.point[key]);
      assert.deepEqual(x.point.triangle, y.point.triangle);
      assert.deepEqual(localCoordinates("y", orient("y", -2, 3)), v(-2, 3));
    }
});

test("椭圆与双曲线 · 微小非零半轴下，离心率与 1 的真实差值、近焦距不会舍入为零", () => {
  for (const s of [ellipse(100, 0.000001), hyper(100, 0.000001)]) {
    const { shape: m, point: p } = s;
    relative(m.gapToOne, 5e-17);
    relative(p.focusDistance, 5e-15);
    relative(p.directrixDistance, 5e-15);
    assert.equal(m.eSide, m.kind === "ellipse" ? "below" : "above");
    assert.ok(m.c2 !== 10000000000000000n);
  }
  const p = ellipse(100, 0.000001, 0.000001).point;
  const ref = 5e-15 + 200 * Math.sin((1e-6 * Math.PI) / 360) ** 2;
  relative(p.focusDistance, ref, 1e-9);
  const t = hyper(0.000001, 100, 4).point;
  near(t.invariant, 0.000002, 1e-20);
  assert.ok(t.d1 > t.d2);
});

test("椭圆与双曲线 · 近平圆按原始整数判别，直接计算 c² 不相消", () => {
  const m = ellipse(100, 99.999999).shape;
  assert.equal(m.c2, 199999999n);
  assert.equal(m.status, "ellipse");
  near(m.c, Math.sqrt(199999999) / 1e6, 1e-15);
  assert.ok(m.directrix > 700000);
  const q = ellipse(0.000002, 0.000001, 315, "y");
  near(q.shape.c, Math.sqrt(3) / 1e6, 1e-20);
  assert.ok(q.point.triangle.area > 0);
});

test("椭圆与双曲线 · 图上投影回代，过原点、分支切换和近轴都不跳到错误支", () => {
  for (const axis of ["x", "y"]) {
    for (const t of [0, 30, 90, 138.23, 180, 270, 311, -45]) {
      const model = ellipse(5, 3, t, axis),
        p = projectConic(model, model.point.p);
      const roundtrip = ellipse(5, 3, p.parameter, axis);
      at(roundtrip.point.p, model.point.p.x, model.point.p.y);
    }
    for (const t of [-4, -1.5, 0, 0.7, 4])
      for (const branch of [-1, 1]) {
        const model = hyper(3, 4, t, branch, axis),
          p = projectConic(model, model.point.p);
        assert.equal(p.branch, branch);
        near(p.parameter, t, 1e-6);
        const opposite = projectConic(model, orient(axis, -branch * 4, 4));
        assert.equal(opposite.branch, -branch);
        assert.ok(opposite.parameter > 0);
      }
    const projected = projectConic(
      hyper(3, 4, 0.25, 1, axis),
      orient(axis, 3, 1000),
    );
    assert.equal(projected.parameter, 4);
    assert.equal(projectConic(ellipse(5, 3, 90, axis), origin).parameter, 90);
  }
});

test("椭圆与双曲线 · 801 组定种子位置以方程、两点距离、海伦公式和直线距离复核", () => {
  let seed = 18923;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let i = 0; i < 801; i++) {
    const kind = i % 2 ? "ellipse" : "hyperbola",
      axis = i % 3 ? "x" : "y";
    const a = +(2 + random() * 17).toFixed(5);
    const b = +(0.5 + random() * (kind === "ellipse" ? a - 1 : 12)).toFixed(5);
    const t = +((random() - 0.5) * (kind === "ellipse" ? 720 : 8)).toFixed(5);
    const { shape: m, point: p } = solveConic(
      kind,
      axis,
      [a, b, t],
      i % 5 ? -1 : 1,
    );
    const [u, w] = axis === "x" ? [p.p.x, p.p.y] : [p.p.y, p.p.x];
    near((u / a) ** 2 + (kind === "ellipse" ? 1 : -1) * (w / b) ** 2, 1);
    const d1 = distance(p.p, m.foci[0]),
      d2 = distance(p.p, m.foci[1]);
    near(p.d1, d1);
    near(p.d2, d2);
    near(kind === "ellipse" ? d1 + d2 : Math.abs(d1 - d2), 2 * a);
    near(p.directrixDistance, distance(p.p, p.foot));
    near(p.focusDistance / p.directrixDistance, m.e, 1e-8);
    if (Math.abs(w) > 1e-3) {
      const h = (d1 + d2 + m.focalLength) / 2;
      near(
        p.triangle.area,
        Math.sqrt(h * (h - d1) * (h - d2) * (h - m.focalLength)),
        1e-6,
      );
      near(
        Math.cos((p.triangle.angle * Math.PI) / 180),
        (d1 * d1 + d2 * d2 - m.focalLength ** 2) / (2 * d1 * d2),
        1e-8,
      );
    }
  }
});

test("椭圆与双曲线 · 描点动画从零到整圈或按次序描两支，不跨过中心连线", () => {
  const e = ellipse(5, 3, 28),
    h = hyper(3, 4, 0, -1);
  for (const [progress, angle] of [
    [0, 0],
    [0.25, 90],
    [0.5, 180],
    [0.75, 270],
    [1, 360],
  ]) {
    const frame = motionFrame(e, "trace", progress);
    assert.equal(frame.parameter, angle);
    const p = curvePoint(e.shape, angle, 1);
    near(p.x, 5 * Math.cos(progress * 2 * Math.PI));
  }
  assert.equal(motionFrame(h, "trace", 0.25).branch, -1);
  assert.equal(motionFrame(h, "trace", 0.75).branch, 1);
  assert.equal(motionFrame(h, "trace", 0.25).parameter, 0);
  assert.equal(motionFrame(h, "trace", 0.75).parameter, 0);
  assert.throws(() => motionFrame(e, "trace", 1.1), RangeError);
});

test("椭圆与双曲线 · 离心率动画固定 a，严守有效输入域并单调推进", () => {
  for (const state of [
    ellipse(5, 3),
    ellipse(100, 99),
    hyper(3, 4),
    hyper(100, 0.000001),
    ellipse(0.000002, 0.000001),
  ]) {
    let previous = -1;
    for (let i = 0; i <= 100; i++) {
      const { b, parameter, branch } = motionFrame(
        state,
        "eccentricity",
        i / 100,
      );
      const { kind, axis, a } = state.shape;
      const { shape: m } = solveConic(kind, axis, [a, b, parameter], branch);
      assert.ok(b > 0 && b <= 100);
      assert.equal(m.a, a);
      assert.ok(m.e >= previous);
      previous = m.e;
    }
    assert.ok(previous > 0.8);
  }
  assert.equal(sweepBounds(ellipse(0.000001, 0.000001).shape), null);
  assert.ok(sweepBounds(hyper(0.000001, 0.000001).shape));
});

test("椭圆微度输入在四个轴向附近保持整周一致，焦半径与角度也不漂移", () => {
  const d = 0.000001;
  const sine = Math.sin((d * Math.PI) / 180);
  for (const axis of ["x", "y"]) {
    for (const [a, b] of [
      [100, 0.000001],
      [5, 3],
      [1, 1],
    ]) {
      for (const t of [
        d,
        89.999999,
        90.000001,
        179.999999,
        180.000001,
        269.999999,
        270.000001,
        359.999999,
      ]) {
        const p = ellipse(a, b, t, axis).point;
        const q = ellipse(a, b, Math.round(t * 1e6 - 360e6) / 1e6, axis).point;
        assert.deepEqual(p, q);
        const small = Math.round(t / 90) % 2 ? p.u / a : p.w / b;
        relative(Math.abs(small), sine, 1e-14);
      }
    }
  }
});
