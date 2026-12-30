import test from "node:test";
import assert from "node:assert/strict";
import { solveSolid, spherePartner, solidsData } from "../src/math/solids.ts";
import { dot3, sub3, cross3, norm3 } from "../src/math/space.ts";

const close = (x, y, tol = 2e-11) =>
  assert.ok(
    Number.isFinite(x) &&
      Math.abs(x - y) <= tol * Math.max(1e-20, Math.abs(x), Math.abs(y)),
    x + " ≠ " + y,
  );
const pi = Math.PI,
  rt = Math.sqrt(3);
const cases = [
  ["cube", [3], 54, 27],
  ["box", [3, 4, 5], 94, 60],
  ["prism", [2, 3], 2 * rt + 18, 3 * rt],
  ["pyramid", [6, 4], 96, 48],
  ["tetra", [2, Math.sqrt(8 / 3)], 4 * rt, 8 / (6 * Math.SQRT2)],
  ["cylinder", [3, 4], 42 * pi, 36 * pi],
  ["cone", [3, 4], 24 * pi, 12 * pi],
  ["frustum", [5, 2, 4], 64 * pi, 52 * pi],
  ["sphere", [3], 36 * pi, 36 * pi],
];
test("三维实体 · 九种几何体与特殊的正四面体", () => {
  assert.equal(Object.keys(solidsData).length, 9);
  for (const [id, values, area, volume] of cases) {
    const solid = solveSolid(id, values);
    close(solid.area, area);
    close(solid.volume, volume);
    if (solid.mesh)
      for (const v of solid.mesh.vertices)
        assert.ok(norm3(v) <= solid.radius * (1 + 1e-12));
  }
});

test("三维实体 · 缺失、多余、非正、非有限长度及上下底颠倒", () => {
  for (const [id, { defaults }] of Object.entries(solidsData)) {
    assert.throws(() => solveSolid(id, []), RangeError);
    assert.throws(() => solveSolid(id, [...defaults, 1]), RangeError);
    for (const n of [0, -1, NaN, Infinity, 100.000001]) {
      for (let i = 0; i < defaults.length; i++) {
        const params = [...defaults];
        params[i] = n;
        assert.throws(() => solveSolid(id, params), RangeError);
      }
    }
  }
  for (const args of [
    [2, 2, 3],
    [2, 2.000001, 3],
    [3, 0, 4],
  ])
    assert.throws(() => solveSolid("frustum", args), RangeError);
  assert.throws(() => solveSolid("__proto__", [3]), RangeError);
  assert.throws(() => solveSolid("toString", [1]), RangeError);
});

test("三维实体 · 面积和体积随尺度按平方、立方变化，接近退化仍保持正值", () => {
  for (const [id, { defaults }] of Object.entries(solidsData)) {
    const ref = solveSolid(id, defaults);
    for (const k of [0.000001, 0.013, 1.12, 5.38, 10]) {
      const s = solveSolid(
        id,
        defaults.map((n) => k * n),
      );
      close(s.area, ref.area * k ** 2);
      close(s.volume, ref.volume * k ** 3);
    }
  }
  const s = solveSolid("frustum", [100, 99.999999, 0.000001]);
  close(s.slant, Math.hypot(100 - 99.999999, 0.000001), 1e-8);
  assert.ok(s.area > 0 && s.volume > 0);
  for (const [id, d] of [
    ["box", [100, 0.000001, 100]],
    ["tetra", [100, 0.000001]],
    ["cone", [0.000001, 100]],
    ["frustum", [100, 0.000001, 0.000001]],
  ]) {
    const model = solveSolid(id, d);
    assert.ok(
      model.mesh.faces.every((f) => Math.abs(norm3(f.normal) - 1) < 1e-12),
    );
  }
});

test("三维实体 · 用有向三角面四面体求积，独立核验 150 组随机多面体", () => {
  let seed = 3301;
  const random = () =>
    0.05 + ((seed = (seed * 48271) % 2147483647) / 2147483647) * 90;
  for (const id of ["cube", "box", "prism", "pyramid", "tetra"]) {
    for (let i = 0; i < 30; i++) {
      const s = solveSolid(id, solidsData[id].defaults.map(random));
      let surface = 0,
        volume = 0;
      const { vertices, edges, faces } = s.mesh;
      assert.equal(vertices.length - edges.length + faces.length, 2);
      for (const { indices } of faces) {
        const a = vertices[indices[0]];
        for (let j = 1; j + 1 < indices.length; j++) {
          const b = vertices[indices[j]],
            c = vertices[indices[j + 1]];
          surface += norm3(cross3(sub3(b, a), sub3(c, a))) / 2;
          volume += dot3(cross3(a, b), c) / 6;
        }
      }
      close(surface, s.area);
      close(volume, s.volume);
    }
  }
});

test("三维实体 · 圆柱、圆锥、圆台和球用独立截面积积分复核", () => {
  // Simpson is exact here because every cross-sectional area is quadratic.
  for (let i = 1; i <= 30; i++) {
    const R = i / 2,
      r = i / 5,
      h = 20 - i / 3;
    for (const [id, values, top] of [
      ["cone", [R, h], 0],
      ["cylinder", [R, h], R],
      ["frustum", [R, r, h], r],
    ]) {
      const s = solveSolid(id, values);
      close(
        s.volume,
        (h / 6) * pi * (R ** 2 + 4 * ((R + top) / 2) ** 2 + top ** 2),
      );
      close(s.side, Math.PI * (R + top) * Math.hypot(R - top, h));
      for (const [x, y, z] of s.mesh.vertices) {
        close(Math.hypot(x, y), z < 0 ? R : top);
      }
    }
    const s = solveSolid("sphere", [R]);
    close(s.volume, ((2 * R) / 6) * (0 + 4 * pi * R ** 2 + 0));
  }
});

test("三维实体 · 外接球通过所有顶点，内切球到每个面的距离等于半径", () => {
  for (const [id, d] of [
    ["cube", [4]],
    ["box", [3, 3, 3]],
    ["pyramid", [4, 2]],
    ["tetra", [5, 3]],
  ]) {
    const s = solveSolid(id, d);
    const outer = spherePartner(s, "outer"),
      inner = spherePartner(s, "inner");
    for (const p of s.mesh.vertices)
      close(norm3(sub3(p, outer.center)), outer.radius);
    for (const face of s.mesh.faces)
      close(dot3(sub3(face.center, inner.center), face.normal), inner.radius);
  }
  const box = solveSolid("box", [3, 4, 5]),
    p = solveSolid("prism", [2, 3]);
  close(spherePartner(box, "outer").radius, Math.sqrt(50) / 2);
  close(spherePartner(p, "outer").radius, Math.sqrt(4 / 3 + 9 / 4));
  assert.equal(spherePartner(box, "inner"), null);
  assert.equal(spherePartner(p, "inner"), null);
  for (const relation of ["inner", "outer"]) {
    const pair = spherePartner(solveSolid("sphere", [4]), relation);
    close(pair.cubeEdge, relation === "inner" ? 8 : 8 / rt);
    close(pair.radius, 4);
  }
});

test("三维实体 · 圆锥、圆台的外接球心可在体外，内切存在条件按输入精确比较", () => {
  for (const [id, params] of [
    ["frustum", [4, 1, 4]],
    ["cone", [7, 1]],
    ["cylinder", [2, 4]],
  ]) {
    const s = solveSolid(id, params),
      outer = spherePartner(s, "outer"),
      inner = spherePartner(s, "inner");
    for (const v of s.mesh.vertices)
      close(norm3(sub3(v, outer.center)), outer.radius);
    const low = [s.R, 0, -s.h / 2],
      high = [s.r, 0, s.h / 2];
    close(
      norm3(cross3(sub3(high, low), sub3(inner.center, low))) / s.slant,
      inner.radius,
    );
    close(inner.center[2] + s.h / 2, inner.radius);
    if (id !== "cone") close(s.h / 2 - inner.center[2], inner.radius);
  }
  assert.equal(
    spherePartner(solveSolid("frustum", [4, 1, 4.000001]), "inner"),
    null,
  );
  assert.equal(
    spherePartner(solveSolid("frustum", [4, 1, 3.999999]), "inner"),
    null,
  );
  assert.equal(
    spherePartner(solveSolid("cylinder", [0.1, 0.200001]), "inner"),
    null,
  );
  close(
    spherePartner(solveSolid("frustum", [0.4, 0.1, 0.4]), "inner").radius,
    0.2,
  );
});
