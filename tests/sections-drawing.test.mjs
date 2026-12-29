import test from "node:test";
import assert from "node:assert/strict";
import {
  bodies,
  cutPlane,
  relationModel,
  sectionPreset,
  sliceSolid,
} from "../src/math/sections.ts";
import { camera3 } from "../src/math/space.ts";
import {
  sectionFrame,
  sectionDiagram,
  flatMapOf,
} from "../src/draw/sections.ts";

const scene = (
  params,
  view = "solid",
  cam = camera3(),
  mesh = bodies.cube.mesh,
) => {
  const plane = cutPlane(...params),
    s = sliceSolid(mesh, plane);
  const rel = relationModel(mesh, plane, "AB", "BC", "ABC", 0.35);
  const f = sectionFrame(276, 211, s, cam, view);
  const diagram = sectionDiagram(f, s, rel, true, true);
  return { s, rel, f, diagram };
};
test("单独展示的截面各点间距按同一比例缩放，独立反算面积", () => {
  for (const preset of Object.values(sectionPreset)) {
    const { s, diagram } = scene(preset, "flat");
    const map = flatMapOf(276, 211, s, 1);
    const points = s.points.map((p) => map.position(p.xyz));
    assert.equal(
      (diagram.match(/data-sc-cross=/g) ?? []).length,
      points.length,
    );
    let projected = 0;
    for (const [i, p] of points.entries()) {
      const j = (i + 1) % points.length,
        q = points[j];
      projected += p.x * q.y - p.y * q.x;
      const dist = Math.hypot(
        ...s.points[i].xyz.map((v, k) => v - s.points[j].xyz[k]),
      );
      assert.ok(
        Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - dist * map.scale) < 1e-8,
      );
      assert.ok(p.x >= 14 && p.x <= 262 && p.y >= 14 && p.y <= 197);
    }
    assert.ok(
      Math.abs(Math.abs(projected) / (2 * map.scale ** 2) - s.area) < 1e-8,
    );
  }
});
test("三维截面命中点与三维相机投影逐点对齐，不把投影重合误为截面退化", () => {
  for (const name of ["home", "top", "side", "front"])
    for (const perspective of [false, true]) {
      const { s, f, diagram } = scene(
        [0, 1, 1],
        "solid",
        camera3(name, perspective),
      );
      assert.equal(s.points.length, 6);
      const dots = [
        ...diagram.matchAll(
          /data-sc-cross="(\d+)"[^>]*><circle cx="([-\d.]+)" cy="([-\d.]+)"/g,
        ),
      ];
      assert.equal(dots.length, 6);
      for (const [, index, x, y] of dots) {
        const p = f.projector.project(s.points[Number(index)].xyz);
        assert.ok(
          Math.abs(p.x - Number(x)) < 0.001 &&
            Math.abs(p.y - Number(y)) < 0.001,
        );
      }
    }
});
test("切平面、点、线、空集和重合面的图形在五个模型中无无效坐标", () => {
  for (const { mesh } of Object.values(bodies))
    for (const params of [
      ...Object.values(sectionPreset),
      [10, 0, 0],
      [-10, 0, 0],
      [0, 4, -4],
      [2.999999, 1, 1],
    ])
      for (const view of ["solid", "flat", "relations"]) {
        const { diagram } = scene(params, view, camera3("home", true), mesh);
        assert.doesNotMatch(diagram, /NaN|Infinity|undefined/);
        if (view === "relations") assert.match(diagram, /data-sc-marker/);
        if (view === "solid") assert.match(diagram, /data-sc-grip/);
      }
});
test("轨迹与垂直、相交辅助标记对应精确空间点", () => {
  const { rel, f, diagram } = scene([0, 0, 0], "relations");
  const p = f.projector.project(rel.p);
  assert.match(diagram, /data-sc-base/);
  const [, x, y] = diagram.match(
    /data-sc-marker[^>]*><circle cx="([-\d.]+)" cy="([-\d.]+)"/,
  );
  assert.ok(Math.hypot(p.x - Number(x), p.y - Number(y)) < 0.001);
});
