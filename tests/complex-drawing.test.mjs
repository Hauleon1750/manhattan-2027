import test from "node:test";
import assert from "node:assert/strict";
import { v, origin } from "../src/math/vectors.ts";
import { solveComplex, complexOps } from "../src/math/complex.ts";
import { complexSketch, powerDiagram } from "../src/draw/complex.ts";
import { vectorPlane, vectorGraph } from "../src/draw/vectors.ts";

const draw = (op, values = [3, 1, -1, 2], options = {}) => {
  const { w = 310, h = 212, focus = "a", n = 1, inputs = false } = options;
  const state = solveComplex(op, values, focus, n);
  const scene = complexSketch(state, inputs);
  const plane = vectorPlane(w, h, scene);
  const svg = vectorGraph(scene, plane, focus, inputs);
  return { scene, plane, svg };
};
const close = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(y)), x + " ≠ " + y);
const tip = (svg, id) =>
  svg
    .split('data-vector="' + id + '"')[1]
    .match(/class="arrow-head" points="([^ ]+)/)[1]
    .split(",")
    .map(Number);

test("复数绘图 · 实轴与虚轴等比例，全部模式适配坐标极值和手机横竖屏", () => {
  for (const [w, h] of [
    [260, 155],
    [314, 210],
    [360, 103],
    [600, 370],
  ])
    for (const op of complexOps)
      for (const values of [
        [3, 1, -1, 2],
        [0, 0, 0, 0],
        [100, -100, 0.000001, 0],
        [-99.999999, 100, -100, -99.999999],
        [0, -0.000001, 0.000001, 0],
      ]) {
        const { scene, plane, svg } = draw(op, values, { w, h });
        assert.match(svg, />实轴</);
        assert.match(svg, />虚轴</);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
        const o = plane.project(origin);
        close(plane.project(v(1, 0)).x - o.x, o.y - plane.project(v(0, 1)).y);
        for (const { end } of scene.arrows) {
          const p = plane.project(end);
          assert.ok(p.x >= 15 && p.x <= w - 15 && p.y >= 15 && p.y <= h - 15);
          close(
            Math.hypot(p.x - o.x, p.y - o.y),
            plane.scale * Math.hypot(end.x, end.y),
          );
        }
        for (const key of ["a", "b"]) {
          const p = plane.project(scene.state[key]);
          const [, x, y] = svg
            .split('data-handle="' + key + '"')[1]
            .match(/cx="([^"]+)" cy="([^"]+)"/);
          close(+x, p.x);
          close(+y, p.y);
        }
      }
});

test("复数绘图 · 加法构成平行四边形，减法由第二点指向第一点", () => {
  const add = draw("add"),
    sub = draw("subtract");
  assert.deepEqual(add.scene.corners, [origin, v(3, 1), v(2, 3), v(-1, 2)]);
  assert.match(add.svg, /class="vector-parallelogram"/);
  assert.match(add.svg, /data-vector="shift-b"/);
  assert.doesNotMatch(
    draw("add", [1, 2, -2, -4]).svg,
    /class="vector-parallelogram"/,
  );
  const guide = sub.scene.arrows.find((s) => s.id === "difference");
  assert.deepEqual(guide.start, v(-1, 2));
  assert.deepEqual(guide.end, v(3, 1));
  for (const [d, x, y] of [
    [add, 2, 3],
    [sub, 4, -1],
  ]) {
    const [u, w] = tip(d.svg, "c");
    close(u, d.plane.width / 2 + d.plane.scale * x);
    close(w, d.plane.height / 2 - d.plane.scale * y);
  }
});

test("复数绘图 · 共轭点距实轴等距，实数的共轭点与原点位重合", () => {
  for (const focus of ["a", "b"]) {
    const { svg, plane } = draw("conjugate", undefined, { focus });
    const [x, y] = tip(svg, focus),
      [u, w] = tip(svg, "c");
    close(x, u);
    close(y + w, plane.height);
    assert.match(svg, /class="complex-mirror"/);
  }
  assert.doesNotMatch(
    draw("conjugate", [4, 0, 0, 1]).svg,
    /class="complex-mirror"/,
  );
});

test("复数绘图 · 乘除的缩放与转向互逆，i³ 对应逆时针 270°", () => {
  for (const [op, x, y, sweep] of [
    ["multiply", -2, 6, 0],
    ["divide", 0.5, -1.5, 1],
  ]) {
    const { svg, plane } = draw(op, [3, 1, 0, 2]);
    const [u, w] = tip(svg, "c");
    close((u - plane.width / 2) / plane.scale, x);
    close((plane.height / 2 - w) / plane.scale, y);
    const path = svg.match(/class="complex-arc" d="([^"]+)"/)[1];
    assert.ok(path.includes(" 0 0 " + sweep + " "));
  }
  const d = draw("power", [2, 1, 1, -3], { n: 2027 });
  assert.match(d.svg, /class="complex-arc" d="[^"]+ 0 1 0 /);
  assert.deepEqual(d.scene.state.c, v(1, -2));
  assert.doesNotMatch(draw("multiply", [0, 0, 2, 2]).svg, /complex-arc/);
});

test("复数绘图 · 除零不保留旧结果，纯虚数乘零显示零点，原数视野可恢复小量", () => {
  const div = draw("divide", [2, -3, 0, 0]);
  assert.doesNotMatch(div.svg, /data-vector="c"|complex-arc/);
  assert.match(div.svg, /除数为零/);
  assert.equal((div.svg.match(/data-handle=/g) || []).length, 2);
  assert.match(
    draw("multiply", [0, 3, 0, 0]).svg,
    /data-vector="c"><circle class="zero-vector"/,
  );
  const coords = [2, -3, 0.000001, 0];
  const full = draw("divide", coords),
    inputs = draw("divide", coords, { inputs: true });
  assert.ok(inputs.plane.scale > 100000 * full.plane.scale);
  assert.doesNotMatch(inputs.svg, /data-vector="c"/);
  assert.match(inputs.svg, /component-lines/);
});

test("复数绘图 · i 的四个单位点落在正确半轴，跨周期回到原位置", () => {
  for (const n of [0, 1, 2, 3, 4, 2027, 999999]) {
    const state = solveComplex("power", [1, 0, 0, 0], "a", n);
    const svg = powerDiagram(state.power);
    assert.equal((svg.match(/data-residue=/g) || []).length, 4);
    const [, x, y] = svg.match(
      /class="cycle-active"[^>]*><circle cx="([^"]+)" cy="([^"]+)"/,
    );
    const [dx, dy] = [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ][n % 4];
    close(+x, 86 + 49 * dx);
    close(+y, 76 + 49 * dy);
  }
});
