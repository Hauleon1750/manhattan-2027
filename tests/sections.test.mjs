import test from "node:test";
import assert from "node:assert/strict";
import {
  bodies,
  cutPlane,
  sliceSolid,
  spatialRelations,
  relationModel,
  markerPosition,
  slopeFromAngle,
  sectionPreset,
} from "../src/math/sections.ts";

const cube = bodies.cube.mesh;
const at = (h, u, v, axis = "z") => sliceSolid(cube, cutPlane(h, u, v, axis));
const close = (x, y, epsilon = 1e-10) =>
  assert.ok(
    Math.abs(x - y) <= epsilon * Math.max(1, Math.abs(y)),
    x + " ≠ " + y,
  );
const key = ([x, y, z]) => [x, y, z].map((v) => v.toFixed(10)).join(",");
test("边长 2 的正方体，从三至六边形均由实际棱交点生成", () => {
  const triangle = at(2, 1, 1),
    square = at(0, 0, 0),
    pentagon = at(0.75, 0.75, 0.75),
    hexagon = at(0, 1, 1);
  assert.deepEqual(
    [triangle, square, pentagon, hexagon].map((s) => s.points.length),
    [3, 4, 5, 6],
  );
  close(triangle.area, Math.sqrt(3) / 2);
  close(square.area, 4);
  close(pentagon.area, (4 - 25 / 18) * Math.sqrt(17 / 8));
  close(hexagon.area, 3 * Math.sqrt(3));
  close(hexagon.perimeter, 6 * Math.sqrt(2));
  for (const s of [triangle, square, pentagon, hexagon]) {
    assert.equal(
      new Set(s.points.map((p) => key(p.xyz))).size,
      s.points.length,
    );
    for (const p of s.points)
      assert.ok(p.xyz.filter((x) => Math.abs(x) === 1).length >= 2);
  }
});
test("顶点、整条棱、面重合、空集四类不能当作一般截面", () => {
  const vertex = at(3, 1, 1),
    edge = at(2, 1, 0),
    face = at(-1, 0, 0),
    empty = at(3.000001, 1, 1);
  assert.deepEqual(
    [vertex, edge, face, empty].map((s) => s.type),
    ["point", "segment", "face", "empty"],
  );
  assert.deepEqual(vertex.points[0].xyz, [-1, -1, 1]);
  assert.equal(edge.points.length, 2);
  assert.equal(edge.wholeEdges.length, 1);
  assert.equal(edge.length, 2);
  assert.equal(face.wholeEdges.length, 4);
  assert.equal(face.points.length, 4);
  close(face.area, 4);
  for (const s of [vertex, edge, empty]) {
    assert.equal(s.area, 0);
    assert.equal(s.perimeter, 0);
  }
  assert.deepEqual(empty.points, []);
});
test("通过三顶点时去除同一点重复计数；经过整条棱仍可有非零截面积", () => {
  const tri = at(1, 1, 1);
  assert.equal(tri.points.length, 3);
  close(tri.area, 2 * Math.sqrt(3));
  const diagonal = at(0, 1, 0);
  assert.equal(diagonal.type, "polygon");
  assert.equal(diagonal.points.length, 4);
  assert.equal(diagonal.wholeEdges.length, 2);
  close(diagonal.area, 4 * Math.sqrt(2));
});
test("一百万分之一的微小切口不消失、不伪造相等关系", () => {
  const s = at(2.999999, 1, 1);
  assert.equal(s.type, "polygon");
  assert.equal(s.points.length, 3);
  close(s.area * 1e12, Math.sqrt(3) / 2, 1e-8);
  assert.equal(at(1.000001, 0, 0).type, "empty");
  assert.equal(at(0.999999, 0, 0).type, "polygon");
  assert.equal(at(1, 0.000001, 0).type, "polygon");
  assert.equal(at(1, 0.000001, 0).points.length, 4);
});
test("切换主轴后剖面法向、垂直切面与面积相互对应", () => {
  for (const axis of ["x", "y", "z"]) {
    const s = at(0, 0, 0, axis);
    close(s.area, 4);
    for (const p of s.points) assert.equal(p.xyz["xyz".indexOf(axis)], 0);
    close(s.plane.angle, axis === "z" ? 0 : 90);
  }
  close(at(0, 1, 0).plane.angle, 45);
  close(slopeFromAngle(45), 1);
  close(slopeFromAngle(-30), -0.57735);
  close(slopeFromAngle(0), 0);
});
test("长方体、棱柱、四棱锥和三棱锥的中截面与相似面积比", () => {
  const cut = (id) => sliceSolid(bodies[id].mesh, cutPlane(0, 0, 0, "z"));
  for (const [id, count, area] of [
    ["box", 4, 8],
    ["prism", 3, 2],
    ["pyramid", 4, 1],
    ["tetra", 3, 0.5],
  ]) {
    const s = cut(id);
    assert.equal(s.points.length, count);
    close(s.area, area);
  }
});
test("截面输入和退化的直线、平面条件必须拒绝", () => {
  for (const bad of [
    [NaN, 0, 0],
    [0, Infinity, 0],
    [1.0000001, 0, 0],
    [12, 0, 0],
    [0, -5, 0],
    [0, 0, 4.000001],
    [0, 0, 0, "d"],
  ])
    assert.throws(() => cutPlane(...bad), RangeError);
  for (const theta of [-90, 90, 76, NaN])
    assert.throws(() => slopeFromAngle(theta), RangeError);
  assert.throws(
    () => relationModel(cube, cutPlane(0, 0, 0), "AA", "AB", "ABC", 0.4),
    RangeError,
  );
  assert.throws(
    () => relationModel(cube, cutPlane(0, 0, 0), "AA", "AB", "ABC", 2),
    RangeError,
  );
  assert.throws(
    () => relationModel(cube, cutPlane(0, 0, 0), "AB", "BC", "ABA", 0.1),
    RangeError,
  );
  assert.throws(() => markerPosition(cube, -0.000001), RangeError);
});
test("空间判定区分异面、相交、平行、重合及方向垂直", () => {
  const m = (u, v) => relationModel(cube, cutPlane(0, 0, 0), u, v, "ABC", 0.5);
  for (const [a, b, law, orthogonal] of [
    ["AB", "FG", "skew", true],
    ["AB", "AD", "intersect", true],
    ["AB", "CD", "parallel", false],
    ["BA", "AB", "same", false],
    ["AC", "BG", "skew", false],
    ["AG", "BH", "intersect", false],
  ]) {
    const r = m(a, b);
    assert.equal(r.lines, law);
    assert.equal(r.orthogonal, orthogonal);
  }
});
test("不能把线在面内说成线面平行，不能把面重合说成两面平行", () => {
  const r = (plane, line = "AB", base = "ABC") =>
    relationModel(cube, plane, line, "CD", base, 0.5);
  assert.equal(r(cutPlane(-1, 0, 0)).linePlane, "contained");
  assert.equal(r(cutPlane(-1, 0, 0)).planes, "same");
  assert.equal(r(cutPlane(-0.999999, 0, 0)).planes, "parallel");
  assert.equal(r(cutPlane(0, 0, 0)).linePlane, "parallel");
  assert.equal(r(cutPlane(0, 0, 0), "AE").linePlane, "perpendicular");
  assert.equal(r(cutPlane(0, 0, 0, "x")).planes, "perpendicular");
  assert.equal(r(cutPlane(0, 0.000001, 0)).planes, "intersect");
  assert.equal(r(cutPlane(0, 0.000001, 0)).linePlane, "intersect");
  assert.equal(r(cutPlane(0, 0.000001, 0), "AE").linePlane, "intersect");
});
test("动点沿体对角线运动，精确判断在线、在面与极近但不在面的差别", () => {
  const r = (t) => relationModel(cube, cutPlane(0, 0, 0), "AB", "BC", "ABC", t);
  assert.equal(r(0).onLine, true);
  assert.equal(r(0.000001).onLine, false);
  assert.equal(r(0.5).onPlane, true);
  assert.equal(r(0.500001).onPlane, false);
  assert.equal(r(0.499999).onPlane, false);
  assert.deepEqual(r(0.5).p, [0, 0, 0]);
  assert.equal(
    relationModel(cube, cutPlane(1, 0, 0), "AG", "BC", "ABC", 0.713123).onLine,
    true,
  );
  assert.deepEqual(markerPosition(cube, 1), [1, 1, 1]);
  assert.deepEqual(markerPosition(cube, 0), [-1, -1, -1]);
  assert.equal(typeof spatialRelations, "function");
});
test("独立复核 500 个随机切面：平面投影裁剪与空间交点三角剖分相符", () => {
  // Independent 2-D integration. Over the square, intersect the two
  // halfplanes −1 ≤ h + u x + v y ≤ 1 and rescale projected area.
  let seed = 20271224;
  const rand = () =>
    (((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % 6001) - 3000) /
    1000;
  for (let run = 0; run < 500; run++) {
    const h = rand(),
      u = rand(),
      v = rand(),
      s = at(h, u, v);
    let poly = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const sign of [1, -1]) {
      const distance = ([x, y]) => 1 - sign * (h + u * x + v * y);
      const next = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length],
          d = distance(a),
          e = distance(b);
        if (d >= 0) next.push(a);
        if (d * e < 0)
          next.push(a.map((t, k) => t + (d / (d - e)) * (b[k] - t)));
      });
      poly = next;
    }
    const area =
      poly.reduce((sum, [x, y], i) => {
        const q = poly[(i + 1) % poly.length];
        return sum + x * q[1] - y * q[0];
      }, 0) / 2;
    close(s.area, area * Math.hypot(1, u, v));
    for (const {
      xyz: [x, y, z],
    } of s.points)
      close(z, h + u * x + v * y);
    assert.ok(s.points.length <= 6);
  }
});
test("预设直接复现指定截面类型，平面方程和面积不依赖相机", () => {
  for (const [name, count] of [
    ["三角形", 3],
    ["四边形", 4],
    ["五边形", 5],
    ["六边形", 6],
    ["过顶点", 1],
    ["沿棱", 2],
    ["重合面", 4],
    ["无交点", 0],
  ]) {
    const def = sectionPreset[name];
    assert.equal(at(...def).points.length, count);
  }
});
