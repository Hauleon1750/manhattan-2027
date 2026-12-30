import test from "node:test";
import assert from "node:assert/strict";
import { solveSpatial } from "../src/math/spatial.ts";
import {
  add3,
  sub3,
  dot3,
  norm3,
  mul3,
  cross3,
  unit3,
} from "../src/math/space.ts";

const source = {
  A: [0, 0, 0],
  B: [4, 0, 0],
  C: [0, 3, 0],
  P: [2, 3, 4],
  Q: [3, 3, 4],
  R: [2, 4, 4],
};
const model = (points = {}, lambda = 1) =>
  solveSpatial({ ...source, ...points }, lambda);
const close = (a, b, rel = 2e-10) =>
  assert.ok(
    Number.isFinite(a) &&
      Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b)),
    a + " ≠ " + b,
  );
const point = (p, q) => q.forEach((v, i) => close(p[i], v));
const deg = (x) => (x * 180) / Math.PI;
const independentAngle = (u, v) =>
  deg(Math.acos(Math.max(-1, Math.min(1, dot3(unit3(u), unit3(v))))));

test("空间向量 · 加减、负数数乘、模长、数量积和向量角", () => {
  const r = model({ A: [1, -1, 0], B: [3, 0, 2], C: [0, 1, 0] }, -2);
  point(r.u, [2, 1, 2]);
  point(r.v, [-1, 2, 0]);
  point(r.vectors.sum, [1, 3, 2]);
  point(r.vectors.difference, [3, -1, 2]);
  point(r.vectors.multiple, [-4, -2, -4]);
  close(r.vectors.lengthU, 3);
  close(r.vectors.lengthV, Math.sqrt(5));
  close(r.vectors.dot, 0);
  assert.equal(r.vectors.angle.kind, "right");
  assert.equal(r.vectors.perpendicular, true);
  point(r.normals.alpha, [-4, -2, 5]);
  point(model({}, 0).vectors.multiple, [0, 0, 0]);
  const obtuse = model({ B: [1, 1, 0], C: [-1, 0, 1] });
  close(obtuse.vectors.angle.degrees, 120);
  assert.equal(obtuse.vectors.angle.kind, "obtuse");
});
test("空间向量 · 六位小数定点运算，零向量无方向，近垂直与近共线不舍入归类", () => {
  const decimal = model(
    { A: [0.1, 0.2, 0.3], B: [0.3, 0.5, 0.3], C: [-0.2, 0.4, 0.3] },
    -0.3,
  );
  point(decimal.u, [0.2, 0.3, 0]);
  assert.equal(decimal.exact.dot, 0n);
  assert.equal(decimal.vectors.perpendicular, true);
  assert.deepEqual(decimal.exact.multiple, [-60000000000n, -90000000000n, 0n]);
  const near = model({ B: [100, 99.999999, 0], C: [99.999998, -99.999999, 0] });
  assert.equal(near.exact.dot, -1n);
  assert.equal(near.vectors.perpendicular, false);
  assert.equal(near.vectors.angle.kind, "obtuse");
  const adjacent = model({
    B: [100, 99.999999, 0],
    C: [99.999999, 99.999998, 0],
  });
  assert.equal(adjacent.vectors.collinear, false);
  assert.equal(adjacent.vectors.angle.kind, "acute");
  point(adjacent.normals.alpha, [0, 0, -1]);
  const tiny = model({ B: [0.000001, 0, 0], C: [0, 0.000001, 0] });
  assert.equal(tiny.vectors.perpendicular, true);
  point(tiny.normals.alpha, [0, 0, 1]);
  const zero = model({ B: source.A });
  assert.equal(zero.vectors.dot, 0);
  assert.equal(zero.vectors.angle, null);
  assert.equal(zero.vectors.collinear, true);
  assert.equal(zero.vectors.perpendicular, false);
  assert.equal(zero.lines.relation, "invalid");
  assert.equal(zero.distances.line, null);
  assert.equal(zero.normals.alpha, null);
  assert.equal(zero.dihedral.angle, null);
});
test("空间向量 · 输入边界及不合法坐标的拒绝策略", () => {
  const extreme = model({ A: [100, 100, 100], B: [-100, -100, -100] }, -100);
  point(extreme.vectors.multiple, [20000, 20000, 20000]);
  assert.equal(extreme.exact.multiple[0], 20000000000000000n);
  for (const bad of [100.000001, -100.000001, NaN, Infinity, 0.0000001]) {
    assert.throws(() => model({ R: [1, 2, bad] }), RangeError);
    assert.throws(() => model({}, bad), RangeError);
  }
  for (const bad of [[0, 0], [1, 2, 3, 4], undefined, null])
    assert.throws(() => model({ A: bad }), RangeError);
});

test("空间直线 · 异面、相交、平行和重合分别判断，直线夹角不取钝角", () => {
  const p = { B: [2, 2, 0], P: [2, 0, 0], Q: [0, 0, 2] };
  const skew = model(p);
  assert.equal(skew.lines.relation, "skew");
  close(skew.lines.angle.degrees, 60);
  close(skew.lines.directed.degrees, 120);
  assert.equal(skew.lines.intersection, null);
  const right = model({ P: [2, -2, 1], Q: [2, 1, 1] });
  assert.equal(right.lines.angle.kind, "right");
  assert.equal(right.lines.relation, "skew");
  assert.equal(right.lines.perpendicular, true);
  const cut = model({ P: [5, 1, 0], Q: [5, -1, 0] });
  point(cut.lines.intersection, [5, 0, 0]);
  assert.equal(cut.lines.relation, "intersect");
  assert.equal(model().lines.relation, "parallel");
  const same = model({ P: [6, 0, 0], Q: [-1, 0, 0] });
  assert.equal(same.lines.relation, "coincident");
  close(same.lines.angle.degrees, 0);
  close(same.lines.directed.degrees, 180);
  assert.equal(model({ Q: source.P }).lines.angle, null);
  const tiny = model({ P: [0, 0, 0.000001], Q: [0, 3, 0.000001] });
  assert.equal(tiny.lines.relation, "skew");
});

test("空间线面 · 用已知点位置区分平行与包含，垂直时投影为点", () => {
  const parallel = model();
  assert.equal(parallel.linePlane.relation, "parallel");
  close(parallel.linePlane.angle.degrees, 0);
  point(parallel.linePlane.projection, [1, 0, 0]);
  const inside = model({ P: [3, 2, 0], Q: [4, 2, 0] });
  assert.equal(inside.linePlane.relation, "contained");
  assert.equal(inside.linePlane.intersection, null);
  const normal = model({ Q: [2, 3, 8] });
  assert.equal(normal.linePlane.relation, "perpendicular");
  close(normal.linePlane.angle.degrees, 90);
  point(normal.linePlane.projection, [0, 0, 0]);
  point(normal.linePlane.intersection, [2, 3, 0]);
  const sloped = model({ P: [0, 0, 2], Q: [2, 2, 0] });
  assert.equal(sloped.linePlane.relation, "intersect");
  close(sloped.linePlane.angle.degrees, deg(Math.asin(1 / Math.sqrt(3))));
  point(sloped.linePlane.intersection, [2, 2, 0]);
  point(sloped.linePlane.projection, [2, 2, 0]);
  assert.equal(model({ Q: source.P }).linePlane.relation, "invalid");
  assert.equal(model({ C: [8, 0, 0] }).linePlane.angle, null);
});

test("空间平面 · 法向量的比例不唯一，不能以方向平行代替两面平行", () => {
  assert.equal(model().planes.relation, "parallel");
  const reverse = model({ Q: source.R, R: source.Q });
  assert.equal(reverse.planes.relation, "parallel");
  close(reverse.planes.angle.degrees, 0);
  close(reverse.planes.normalAngle.degrees, 180);
  point(reverse.normals.beta, [0, 0, -1]);
  const same = model({ P: [1, 2, 0], Q: [0, 1, 0], R: [3, 2, 0] });
  assert.equal(same.planes.relation, "coincident");
  const vertical = model({ P: [1, 0, 0], Q: [1, 1, 0], R: [1, 0, 1] });
  assert.equal(vertical.planes.relation, "perpendicular");
  assert.equal(vertical.planes.angle.kind, "right");
  const sloped = model({ P: [0, 0, 0], Q: [1, 0, 0], R: [0, -1, 1] });
  assert.equal(sloped.planes.relation, "intersect");
  close(sloped.planes.angle.degrees, 45);
  close(sloped.planes.normalAngle.degrees, 135);
  for (const R of [source.P, [5, 3, 4]]) {
    const invalid = model({ R });
    assert.equal(invalid.normals.beta, null);
    assert.equal(invalid.planes.relation, "invalid");
    assert.equal(invalid.planes.angle, null);
  }
});

test("二面角 · 指定半平面的钝角不能折成两平面的小夹角", () => {
  const s = model({ C: [1, 2, 0], P: [3, -2, 2] });
  close(s.dihedral.angle.degrees, 135);
  close(s.dihedral.planeAngle.degrees, 45);
  point(s.dihedral.armC, [0, 2, 0]);
  point(s.dihedral.armP, [0, -2, 2]);
  for (const [y, z, theta] of [
    [2, 0, 0],
    [0, 2, 90],
    [-2, 0, 180],
    [-2, -2, 135],
    [2, -2, 45],
  ]) {
    const p = { P: [4, y, z] };
    close(model(p).dihedral.angle.degrees, theta);
    close(
      model({ ...p, A: source.B, B: source.A }).dihedral.angle.degrees,
      theta,
    );
  }
  const invalid = model({ P: [3, 0, 0] });
  assert.equal(invalid.dihedral.angle, null);
  assert.equal(invalid.dihedral.armP, null);
  assert.equal(invalid.normals.gamma, null);
  assert.equal(model({ C: source.A }).dihedral.angle, null);
});

test("空间距离 · 垂足允许落在延长线上或三角形外，点在目标上时取零", () => {
  const s = model({ P: [6, 3, 4] });
  point(s.distances.line.foot, [6, 0, 0]);
  close(s.distances.line.distance, 5);
  point(s.distances.plane.foot, [6, 3, 0]);
  close(s.distances.plane.distance, 4);
  const inside = model({ P: source.B });
  close(inside.distances.line.distance, 0);
  close(inside.distances.plane.distance, 0);
  const sloped = model({
    A: [2, 0, 0],
    B: [0, 2, 0],
    C: [0, 0, 2],
    P: [3, 3, 2],
  });
  point(sloped.normals.alpha, [1, 1, 1]);
  point(sloped.distances.plane.foot, [1, 1, 0]);
  close(sloped.distances.plane.distance, 2 * Math.sqrt(3));
  const unfit = model({ C: [2, 0, 0] });
  assert.equal(unfit.distances.plane, null);
  close(unfit.distances.line.distance, 5);
});

test("空间几何 · 末位差异不被近平行、近重合或近垂直吞没", () => {
  const tiny = {
    B: [100, 99.999999, 0],
    C: [99.999999, 99.999998, 0],
    P: [0, 0.000001, 0.000001],
    Q: [0, 100, 0.000002],
    R: [10, 1, 0.000001],
  };
  const s = model(tiny);
  assert.equal(s.linePlane.relation, "intersect");
  assert.equal(s.linePlane.angle.kind, "acute");
  assert.equal(s.planes.relation, "intersect");
  assert.equal(s.dihedral.angle.kind, "obtuse");
  close(s.distances.plane.distance, 0.000001);
  const nearRight = model({ P: [0, 0, 0], Q: [0.000001, 0, 100] });
  assert.equal(nearRight.linePlane.relation, "intersect");
  assert.equal(nearRight.linePlane.angle.kind, "acute");
});

test("空间向量 · 300 组确定性随机点，独立正交分解、三角恒等式与垂足回代", () => {
  let seed = 1323;
  const next = () =>
    (((seed = (seed * 48271) % 2147483647) % 10001) - 5000) / 1000;
  const random = () => [next(), next(), next()];
  const reject = (x, v) => sub3(x, mul3(v, dot3(x, v) / dot3(v, v)));
  for (let i = 0; i < 300; i++) {
    const pts = {
      A: random(),
      B: random(),
      C: random(),
      P: random(),
      Q: random(),
      R: random(),
    };
    const s = solveSpatial(pts, next());
    const { A, B, C, P, Q, R } = pts;
    const u = sub3(B, A),
      v = sub3(C, A),
      w = sub3(Q, P),
      ap = sub3(P, A);
    const n = unit3(cross3(u, v)),
      m = unit3(cross3(w, sub3(R, P)));
    close(s.vectors.angle.degrees, independentAngle(u, v));
    close(
      s.lines.angle.degrees,
      Math.min(independentAngle(u, w), 180 - independentAngle(u, w)),
    );
    close(s.linePlane.angle.degrees, Math.abs(90 - independentAngle(w, n)));
    close(
      s.planes.angle.degrees,
      Math.min(independentAngle(n, m), 180 - independentAngle(n, m)),
    );
    const projectedC = reject(v, u),
      projectedP = reject(ap, u);
    close(
      s.dihedral.angle.degrees,
      independentAngle(projectedC, projectedP),
      1e-8,
    );
    const H = s.distances.line.foot,
      K = s.distances.plane.foot;
    close(dot3(sub3(P, H), u), 0);
    close(dot3(sub3(A, K), n), 0);
    close(norm3(sub3(H, P)), s.distances.line.distance);
    close(norm3(sub3(K, P)), s.distances.plane.distance);
    point(add3(A, reject(ap, n)), K);
    point(s.linePlane.projection, reject(w, n));
    if (s.linePlane.intersection) {
      const I = s.linePlane.intersection;
      close(dot3(sub3(I, A), n), 0, 1e-8);
      close(norm3(cross3(sub3(I, P), w)), 0, 1e-8);
    }
  }
});
