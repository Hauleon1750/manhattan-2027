import test from "node:test";
import assert from "node:assert/strict";
import { solidsExamples } from "../src/lessons/solids.ts";
import { solveSolid, solidsData, spherePartner } from "../src/math/solids.ts";
import { solidLesson, reading } from "../src/models/solids-lesson.ts";

test("立体几何教学 · 九道实例、参数与解析答案逐一匹配", () => {
  const cases = [
    ["cube", 96, 64, 2],
    ["box", 94, 60, Math.sqrt(50) / 2],
    ["prism", 8 * Math.sqrt(3) + 36, 12 * Math.sqrt(3), null],
    ["pyramid", 96, 48, null],
    ["tetra", 27 * Math.sqrt(3), 9 * Math.sqrt(3), null],
    ["cylinder", 54 * Math.PI, 54 * Math.PI, 3],
    ["cone", 24 * Math.PI, 12 * Math.PI, 1.5],
    ["frustum", 42 * Math.PI, 28 * Math.PI, 2],
    ["sphere", 36 * Math.PI, 36 * Math.PI, 3],
  ];
  assert.equal(solidsExamples.length, 9);
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " ≠ " + b);
  for (const [i, item] of solidsExamples.entries()) {
    const [id, area, volume, radius] = cases[i];
    assert.equal(item.model, "solids");
    assert.equal(item.id, id);
    assert.equal(item.example, String(i + 1));
    for (const label of ["题目", "分析", "推导", "答案", "易错点"])
      assert.ok(item.steps.some((s) => s.startsWith(label)));
    assert.doesNotMatch(item.steps.join(""), /显然|易知|由此可得/);
    const s = solveSolid(id, item.values);
    close(s.area, area);
    close(s.volume, volume);
    if (radius) close(spherePartner(s, item.relation).radius, radius);
  }
});

test("立体几何教学 · 全部预设给出表面积和体积的依据，极端量级不显示为零", () => {
  for (const [id, meta] of Object.entries(solidsData)) {
    for (const k of [0.000001, 1, 10]) {
      const s = solveSolid(
        id,
        meta.defaults.map((x) => x * k),
      );
      for (const mode of [null, "inner", "outer"]) {
        const data = solidLesson(s, mode);
        assert.match(data.areaRule, /^S = /);
        assert.match(data.volumeRule, /^V = /);
        assert.equal(data.area.slice(2), reading(s.area).slice(2));
        assert.equal(data.volume.slice(2), reading(s.volume).slice(2));
        for (const value of Object.values(data)) {
          assert.ok(value.length > 0);
          assert.doesNotMatch(value, /NaN|Infinity|undefined|≈ 0$/);
        }
        if (mode && !spherePartner(s, mode))
          assert.match(data.relation, /不存在/);
      }
    }
  }
  assert.match(solidLesson(solveSolid("sphere", [3]), null).net, /不能/);
});

test("立体几何教学 · 等号只用于输入网格上的完整十进制结果", () => {
  const decimal = solidLesson(solveSolid("cube", [1.2]), null);
  assert.equal(decimal.volume, "= 1.728");
  assert.equal(decimal.area, "= 8.64");
  const pyramid = solidLesson(solveSolid("pyramid", [6, 4]), null);
  assert.equal(pyramid.area, "= 96");
  assert.equal(pyramid.volume, "= 48");
  const small = solidLesson(solveSolid("cube", [0.000001]), null);
  assert.equal(small.volume, "= 1×10⁻¹⁸");
  const precise = solidLesson(solveSolid("cube", [99.999999]), null);
  assert.match(precise.volume, /^≈/);
  assert.match(solidLesson(solveSolid("pyramid", [4, 4]), null).volume, /^≈/);
  assert.match(
    solidLesson(solveSolid("cone", [100, 0.000001]), null).net,
    /略小于 360/,
  );
});

test("立体几何教学 · 内切球要求同轴并与侧面沿整圆相切，排除偏轴单点接触", () => {
  const s = solveSolid("cylinder", [3, 4]);
  const offCenter = [1, 0, 0],
    rho = 2;
  // This off-axis ball touches both bases and one side point.
  assert.equal(s.h / 2 - offCenter[2], rho);
  assert.equal(s.h / 2 + offCenter[2], rho);
  assert.equal(s.R - offCenter[0], rho);
  assert.ok(s.R + offCenter[0] > rho);
  assert.equal(spherePartner(s, "inner"), null);
  for (const body of [s, solveSolid("frustum", [4, 1, 3])]) {
    assert.match(solidLesson(body, "inner").relation, /不存在同轴内切球/);
    assert.match(solidLesson(body, null).relation, /轴上.*整圆/);
  }
  for (const e of solidsExamples.slice(5, 8)) {
    assert.match(e.steps.join(""), /同轴/);
    const body = solveSolid(e.id, e.values);
    const ball = spherePartner(body, "inner");
    assert.deepEqual(ball.center.slice(0, 2), [0, 0]);
    assert.match(solidLesson(body, "inner").relation, /同轴/);
  }
});
