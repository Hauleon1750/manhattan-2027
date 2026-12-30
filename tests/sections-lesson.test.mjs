import test from "node:test";
import assert from "node:assert/strict";
import { sectionsExamples } from "../src/lessons/sections.ts";
import {
  sectionLesson,
  readMeasure,
  angleLabel,
} from "../src/models/sections-lesson.ts";
import {
  bodies,
  cutPlane,
  relationModel,
  sliceSolid,
} from "../src/math/sections.ts";

const solve = (e) => {
  const mesh = bodies[e.body].mesh;
  const [h, u, v, t] = e.values,
    plane = cutPlane(h, u, v, e.axis);
  const s = sliceSolid(mesh, plane),
    r = relationModel(mesh, plane, ...e.choice, t);
  return { s, r, t: sectionLesson(s, r) };
};
test("八道截面和线面例题的图形与题设可复现，包含逐步依据", () => {
  const items = sectionsExamples.map((e, i) => {
    assert.equal(e.example, String(i + 1));
    for (const part of ["题目", "分析", "推导", "答案", "易错点"])
      assert.ok(e.steps.some((x) => x.startsWith(part)));
    return solve(e);
  });
  const [triangle, hexagon, pentagon, edge, skew, vertical, marker, tetra] =
    items;
  assert.deepEqual(
    items.slice(0, 4).map((a) => a.s.points.length),
    [3, 6, 5, 2],
  );
  assert.ok(Math.abs(triangle.s.area - Math.sqrt(3) / 2) < 1e-12);
  assert.ok(Math.abs(hexagon.s.area - 3 * Math.sqrt(3)) < 1e-12);
  assert.equal(pentagon.s.type, "polygon");
  assert.equal(edge.s.length, 2);
  assert.equal(skew.r.lines, "skew");
  assert.equal(skew.r.orthogonal, true);
  assert.equal(vertical.r.linePlane, "perpendicular");
  assert.equal(vertical.r.planes, "perpendicular");
  assert.equal(marker.r.onPlane, true);
  assert.equal(marker.r.onLine, true);
  assert.equal(tetra.s.area, 0.5);
});
test("开方近似不冒充精确值；切角极微小仍保留非零面积", () => {
  const { s, t } = solve(sectionsExamples[0]);
  assert.match(t.area, /≈/);
  assert.match(t.breakdown, /三角形/);
  assert.match(t.equation, /z = 2 \+ x \+ y/);
  assert.match(t.bounds, /端点|异号|同号/);
  assert.ok(s.area > 0);
  assert.equal(readMeasure(8.66e-13), "≈ 8.66×10⁻¹³");
  assert.equal(readMeasure(1.23333379e-7), "≈ 1.233334×10⁻⁷");
  assert.notEqual(readMeasure(8.66e-13), "0");
});
test("退化、重合、空截面与空间关系的中文标签", () => {
  const e = sectionsExamples[0];
  for (const [values, name] of [
    [[3, 1, 1, 0], "点"],
    [[2, 1, 0, 0.5], "线段"],
    [[1, 0, 0, 0], "重合"],
    [[3.1, 1, 1, 1], "无交点"],
  ]) {
    const { t } = solve({ ...e, values });
    assert.match(t.name, new RegExp(name));
    assert.ok(
      Object.values(t).every((v) => !String(v).match(/NaN|undefined|Infinity/)),
    );
  }
  assert.match(solve(sectionsExamples[4]).t.lines, /异面/);
  assert.match(solve(sectionsExamples[5]).t.planes, /垂直/);
});

test("极小切角仍能从坐标区分三个点，负零不伪装成另一个坐标", () => {
  const e = sectionsExamples[0];
  const { t } = solve({ ...e, values: [8.999999, 4, 4, 0] });
  assert.equal(t.name, "三角形");
  assert.deepEqual(
    new Set(t.positions.map((p) => p.value)),
    new Set([
      "(−1, −0.99999975, 1)",
      "(−0.99999975, −1, 1)",
      "(−1, −1, 0.999999)",
    ]),
  );
  for (const [h, u, v] of [
    [0.1, 0.1, -0.3],
    [2.999999, 1, 1],
    [1, 0.000001, 0],
  ]) {
    const { t } = solve({ ...e, values: [h, u, v, 0.000001] });
    for (const p of t.positions) assert.doesNotMatch(p.value, /−0[,)]/);
    assert.equal(
      new Set(t.positions.map((p) => p.value)).size,
      t.positions.length,
    );
  }
});
test("方向倾角与平面夹角的小量不被显示为平行或垂直", () => {
  const e = sectionsExamples[0];
  const near = solve({ ...e, values: [1, 0.000001, 0, 0] });
  assert.equal(near.t.name, "四边形");
  assert.equal(near.t.angle, "≈0.000057°");
  assert.equal(angleLabel(-near.s.plane.angle), "≈−0.000057°");
  assert.equal(angleLabel(0), "0°");
  assert.equal(angleLabel(-45), "−45°");
  const vertical = solve({ ...e, axis: "x", values: [0, 4, 0.000001, 0] });
  assert.match(vertical.t.angle, /^≈89[.]9999\d+°$/);
  assert.equal(vertical.r.planes, "intersect");
});
