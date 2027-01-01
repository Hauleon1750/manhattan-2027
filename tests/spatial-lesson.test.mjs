import test from "node:test";
import assert from "node:assert/strict";
import { solveSpatial } from "../src/math/spatial.ts";
import { spatialScene } from "../src/draw/spatial.ts";
import { spatialExamples, initialSpatial } from "../src/lessons/spatial.ts";
import { spatialLesson, angleText } from "../src/models/spatial-lesson.ts";

const exercise = (i) =>
  solveSpatial(spatialExamples[i - 1].points, spatialExamples[i - 1].lambda);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10);

test("空间向量教学 · 十个例题的参数、题解和图板按编号同步载入", () => {
  assert.equal(spatialExamples.length, 10);
  for (const [i, e] of spatialExamples.entries()) {
    assert.equal(e.model, "spatial");
    assert.equal(e.example, String(i + 1));
    assert.equal(new Set(e.steps).size, e.steps.length);
    for (const section of [
      "题目",
      "分析",
      "推导一",
      "推导二",
      "答案",
      "易错点",
    ]) {
      assert.ok(
        e.steps.some((x) => x.startsWith(section) && x.length > 15),
        e.title + " " + section,
      );
    }
    assert.doesNotMatch(e.steps.join(""), /显然|易知|由此可得/);
    const s = exercise(i + 1);
    assert.ok(spatialScene(s, e.mode, e.operation).names.includes(e.selected));
    const lesson = spatialLesson(s, e.mode, e.operation);
    assert.equal(lesson.rows.length, 6);
    assert.doesNotMatch(JSON.stringify(lesson), /undefined|NaN|Infinity/);
  }
});

test("空间向量教学 · 例一至五对照点积、正三角形与垂面截角", () => {
  const first = exercise(1);
  assert.deepEqual(first.vectors.sum, [1, 3, 2]);
  assert.deepEqual(first.vectors.difference, [3, -1, 2]);
  assert.deepEqual(first.vectors.multiple, [-4, -2, -4]);
  assert.equal(first.vectors.perpendicular, true);
  near(exercise(2).vectors.angle.degrees, 120);
  const cube = exercise(3);
  assert.equal(cube.lines.relation, "skew");
  near(cube.lines.angle.degrees, 60);
  near(cube.lines.directed.degrees, 120);
  near(
    exercise(4).linePlane.angle.degrees,
    (180 * Math.asin(1 / Math.sqrt(3))) / Math.PI,
  );
  near(exercise(5).dihedral.angle.degrees, 135);
  near(exercise(5).dihedral.planeAngle.degrees, 45);
});
test("空间向量教学 · 例六至十逐项回代垂足及平行、垂直证明", () => {
  const d = exercise(6).distances;
  assert.deepEqual(d.line.foot, [6, 0, 0]);
  assert.equal(d.line.distance, 5);
  assert.equal(d.line.outside, true);
  assert.deepEqual(d.plane.foot, [6, 3, 0]);
  assert.equal(d.plane.distance, 4);
  const s = exercise(7);
  assert.equal(s.linePlane.relation, "perpendicular");
  assert.deepEqual(s.distances.plane.foot, s.points.Q);
  near(s.distances.plane.distance, 2 * Math.sqrt(3));
  assert.equal(exercise(8).planes.relation, "parallel");
  assert.equal(exercise(9).planes.relation, "perpendicular");
  const last = exercise(10);
  assert.equal(last.linePlane.relation, "parallel");
  for (const k of [-1, -0.000001, 0.000001, 1]) {
    assert.notEqual(
      solveSpatial({ ...last.points, Q: [2, k, 1] }, 1).linePlane.relation,
      "parallel",
    );
  }
});

test("空间向量教学 · 近垂直、近反向保留方向及十二位精确乘积", () => {
  const points = {
    ...initialSpatial,
    A: [0, 0, 0],
    B: [99.999999, 99.999998, 0],
    C: [99.999998, -99.999999, 0.000001],
  };
  const orthogonal = solveSpatial(points, 1);
  assert.equal(angleText(orthogonal.vectors.angle), "90°");
  for (const [z, kind] of [
    [0.000001, "小于 90°"],
    [-0.000001, "大于 90°"],
  ]) {
    const s = solveSpatial(
      { ...points, B: [99.999999, 99.999998, z] },
      -0.000001,
    );
    assert.ok(angleText(s.vectors.angle).includes(kind));
    assert.match(
      JSON.stringify(spatialLesson(s, "vectors", "dot")),
      /0\.000000000001/,
    );
    assert.match(
      JSON.stringify(spatialLesson(s, "vectors", "scale")),
      /0\.000000000001/,
    );
  }
  const nearlyOpposite = solveSpatial(
    { ...points, B: [99.999999, 0.000001, 0], C: [-100, -0.000001, 0] },
    1,
  );
  assert.match(angleText(nearlyOpposite.vectors.angle), /小于 180°/);
});

test("空间向量教学 · 无法定线、定面和二面角时不借用零向量或退化法向量", () => {
  const zero = solveSpatial(
    { ...initialSpatial, B: initialSpatial.A, Q: initialSpatial.P },
    0,
  );
  const collinear = solveSpatial({ ...initialSpatial, C: [1, 0, 0] }, 1);
  for (const s of [zero, collinear]) {
    for (const mode of ["planes", "linePlane", "dihedral", "distance"]) {
      const message = JSON.stringify(spatialLesson(s, mode, "add"));
      assert.match(message, /重合|共线/);
      assert.doesNotMatch(message, /NaN|Infinity|undefined/);
    }
  }
  assert.match(spatialLesson(zero, "vectors", "dot").result, /零向量/);
  assert.match(spatialLesson(zero, "lines", "dot").result, /无法|不能/);
  assert.match(spatialLesson(exercise(5), "dihedral", "dot").result, /135°/);
});

test("空间向量教学 · 相同的数量积不能决定共线，分量比例与垂直分别检验", () => {
  const points = { ...initialSpatial, P: [0, 0, 1], Q: [1, 0, 1] };
  const check = (change, mode) => {
    const s = solveSpatial({ ...points, ...change }, 1);
    const rows = Object.fromEntries(spatialLesson(s, mode, "dot").rows);
    return rows[mode === "planes" ? "检验法向量" : "检查方向"];
  };
  for (const [z, relation] of [
    [1, /分量成比例.*共线/],
    [2, /分量不成比例.*不共线/],
  ]) {
    const planes = check({ R: [0, 1, z] }, "planes");
    const line = check({ Q: [z - 1, 0, 2] }, "linePlane");
    assert.match(planes, relation);
    assert.match(planes, /n·m = 1.*不垂直/);
    assert.match(line, relation);
    assert.match(line, /w·n = 1.*不垂直/);
  }
  assert.match(check({ R: [0, -1, 1] }, "planes"), /分量成比例.*n·m = −1/);
  assert.match(check({ R: [0, 0, 2] }, "planes"), /n·m = 0，二者垂直/);
  assert.match(check({}, "linePlane"), /w·n = 0，二者垂直/);
  assert.match(check({ Q: [0, 0, 0.999999] }, "linePlane"), /w·n = −0\.000001/);
  for (const invalid of [
    check({ C: points.A }, "planes"),
    check({ R: points.P }, "planes"),
    check({ C: points.A }, "linePlane"),
    check({ Q: points.P }, "linePlane"),
  ]) {
    assert.match(invalid, /无法确定/);
    assert.doesNotMatch(invalid, /·|成比例|垂直/);
  }
});

import { spatialPreset, activePreset } from "../src/models/spatial-presets.ts";
test("空间向量教学 · 二十组预设载入后逐一独立核对位置和角度", () => {
  const expected = {
    lines: ["parallel", "intersect", "skew", "coincident"],
    linePlane: ["parallel", "perpendicular", "intersect", "contained"],
    planes: ["parallel", "perpendicular", "intersect", "coincident"],
    dihedral: [45, 90, 135, 180],
    distance: [0, 2, Math.sqrt(8), 5],
  };
  for (const [mode, values] of Object.entries(expected)) {
    values.forEach((v, i) => {
      const s = solveSpatial(spatialPreset(mode, i), -2);
      if (mode === "dihedral") near(s.dihedral.angle.degrees, v);
      else if (mode === "distance") near(s.distances.line.distance, v);
      else assert.equal(s[mode].relation, v);
      assert.equal(activePreset(s, mode), i);
    });
  }
});

test("空间向量教学 · 线面角例题的易错提示也要对负数量积取绝对值并归一化", () => {
  const { P, Q } = spatialExamples[3].points;
  assert.equal(Q[2] - P[2], -2);
  const warning = spatialExamples[3].steps.at(-1);
  assert.match(warning, /数量积.*绝对值.*除以.*模.*乘积/);
  assert.match(warning, /垂直.*90°/);
});
