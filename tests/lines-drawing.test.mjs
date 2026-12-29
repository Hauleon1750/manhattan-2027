import test from "node:test";
import assert from "node:assert/strict";
import { v } from "../src/math/vectors.ts";
import { initialLines, solveLines } from "../src/math/lines.ts";
import { analyticPlane, clipNormalLine } from "../src/draw/analytic.ts";
import { lineScene, linesGraph } from "../src/draw/lines.ts";

const near = (actual, target, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - target) <= tolerance, actual + " ≠ " + target);
const attr = (s, key) =>
  Number(s.match(new RegExp(" " + key + '="([^"]+)"'))[1]);
const plotted = (
  mode,
  params = {},
  width = 303,
  height = 237,
  showAll = false,
  guides = true,
) => {
  const state = solveLines(mode, { ...initialLines, ...params });
  const scene = lineScene(state, showAll);
  const plane = analyticPlane(width, height, scene.bounds);
  const svg = linesGraph(scene, plane, "A", guides);
  const nodes = (key, value, tag = "circle") =>
    [
      ...svg.matchAll(
        new RegExp(
          "<g data-" + key + '="' + value + '"><' + tag + " [^>]*/>",
          "g",
        ),
      ),
    ].map((m) => m[0]);
  const point = (key, value) =>
    plane.unproject(
      v(attr(nodes(key, value)[0], "cx"), attr(nodes(key, value)[0], "cy")),
    );
  const edge = (key) => {
    const s = nodes("line", key, "line")[0];
    return ["1", "2"].map((i) =>
      plane.unproject(v(attr(s, "x" + i), attr(s, "y" + i))),
    );
  };
  return { state, scene, plane, svg, nodes, point, edge };
};
test("直线与圆绘图 · 正交等比投影、视框和直线裁切在极端斜率下可逆", () => {
  for (const [w, h] of [
    [260, 160],
    [319, 242],
    [670, 400],
  ]) {
    const f = analyticPlane(w, h, [v(-3, 1), v(5, 2)]);
    const O = f.project(v(0, 0));
    near(f.project(v(1, 0)).x - O.x, O.y - f.project(v(0, 1)).y);
    for (const p of [v(4, 2), v(-3.1, -1.6), v(0, 0)]) {
      const q = f.unproject(f.project(p));
      near(q.x, p.x);
      near(q.y, p.y);
      for (const n of [v(1, 0), v(0, 1), v(2, 7), v(1e-12, -1)]) {
        const ends = clipNormalLine(f, p, n);
        assert.ok(ends);
        for (const e of ends) {
          assert.ok(
            e.x >= -1e-9 && e.x <= w + 1e-9 && e.y >= -1e-9 && e.y <= h + 1e-9,
          );
          near(Math.min(e.x, w - e.x, e.y, h - e.y), 0);
          const a = f.unproject(e);
          near((a.x - p.x) * n.x + (a.y - p.y) * n.y, 0);
        }
      }
    }
    assert.equal(clipNormalLine(f, v(1000, 0), v(1, 0)), null);
    assert.equal(clipNormalLine(f, v(0, 0), v(0, 0)), null);
  }
});

test("直线与圆绘图 · 反投影圆半径、垂足、两交点和纵向弦", () => {
  const { point, plane, nodes, edge, svg } = plotted("lineCircle", {
    ab: [2, -5, 2, 5],
    c: [-1, 1, 25],
  });
  const c = point("circle", "C");
  near(c.x, -1);
  near(c.y, 1);
  near(attr(nodes("circle", "C")[0], "r") / plane.scale, 5);
  const r = point("handle", "R");
  near(Math.hypot(r.x - c.x, r.y - c.y), 5);
  const h = point("point", "H");
  near(h.x, 2);
  near(h.y, 1);
  const [p, q] = [point("point", "X"), point("point", "Y")].sort(
    (a, b) => a.y - b.y,
  );
  near(p.x, 2);
  near(q.x, 2);
  near(p.y, -3);
  near(q.y, 5);
  for (const e of edge("AB")) near(e.x, 2);
  assert.match(svg, /data-guide="chord"/);
  assert.match(svg, /data-guide="right"/);
});

test("直线与圆绘图 · 两圆相交标公共弦，两种相切画过切点的公切线，重合不伪造交点", () => {
  for (const x of [2, 4, 8, 0]) {
    const { point, edge, svg } = plotted("circles", {
      c: [0, 0, 25],
      d: [x, 0, x ? 9 : 25],
    });
    for (const [name, r] of [
      ["C", 5],
      ["D", 3],
    ]) {
      const p = point("circle", name);
      near(p.y, 0);
      near(p.x, name === "C" ? 0 : x);
      if (x)
        for (const key of x === 4 ? ["X", "Y"] : ["X"]) {
          const q = point("point", key);
          near(Math.hypot(q.x - p.x, q.y - p.y), r);
        }
    }
    if (x === 4) assert.match(svg, /data-guide="chord"/);
    else if (x) for (const p of edge("common")) near(p.x, 5);
    else
      assert.doesNotMatch(
        svg,
        /data-point="X"|data-guide="chord"|data-line="common"/,
      );
  }
});

test("直线与圆绘图 · 两条过点切线分别过切点与给定点，圆内时清除原切线", () => {
  const { point, edge } = plotted("tangent", {
    ab: [3, 4, 0, 0],
    c: [0, 0, 9],
  });
  for (const [key, tag] of [
    ["T1", "X"],
    ["T2", "Y"],
  ]) {
    const t = point("point", tag);
    near(Math.hypot(t.x, t.y), 3);
    const [p, q] = edge(key);
    for (const a of [v(3, 4), t])
      near((q.x - p.x) * (a.y - p.y) - (q.y - p.y) * (a.x - p.x), 0);
    near((q.x - p.x) * t.x + (q.y - p.y) * t.y, 0);
  }
  const interior = plotted("tangent", { ab: [0, 1, 0, 0], c: [0, 0, 9] });
  assert.doesNotMatch(interior.svg, /data-line="T|data-point="[XY]"/);
});

test("直线与圆绘图 · 两直线交点可切换取景；极远交点不破坏原始坐标", () => {
  const params = { ab: [0, 1, 1, 1], mn: [-100, 0, 100, 0.000001] };
  for (const show of [false, true]) {
    const { svg, scene, point } = plotted("lines", params, 260, 185, show);
    assert.equal(scene.limited, !show);
    if (show) {
      const p = point("point", "X");
      near(p.x, 199999900, 1e-6);
      near(p.y, 1, 2e-7);
    } else assert.doesNotMatch(svg, /data-point="X"/);
    near(point("handle", "A").y, 1, 2e-7);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  }
});

test("直线与圆绘图 · 无实圆、零半径和重合点不画虚假几何对象，辅助线开关只影响图层", () => {
  for (const square of [-1, 0]) {
    const { svg } = plotted("lineCircle", {
      ab: [1, 1, 1, 1],
      c: [0, 0, square],
    });
    assert.doesNotMatch(svg, /data-circle="C"|data-line="AB"|NaN|Infinity/);
    assert.match(svg, /data-handle="A"/);
    assert.match(svg, /data-handle="B"/);
  }
  const f = plotted(
    "lineCircle",
    { ab: [2, -5, 2, 5], c: [-1, 1, 25] },
    320,
    200,
    false,
    false,
  );
  assert.doesNotMatch(f.svg, /data-guide=|data-point="H"/);
  assert.match(f.svg, /data-point="X"/);
  assert.match(f.svg, /data-point="Y"/);
});

test("直线与圆绘图 · 倾斜角从水平正向逆时针量取，翻转两点不改变方向", () => {
  for (const [ab, angle] of [
    [[-2, -2, 1, 1], 45],
    [[0, 0, 0, -3], 90],
    [[2, -2, -2, 2], 135],
    [[-2, 2, 2, -2], 135],
  ]) {
    const { svg, plane } = plotted("lines", { ab });
    const A = plane.project(v(ab[0], ab[1]));
    const path = svg.match(/data-guide="inclination"><path d="([^"]+)"/);
    assert.ok(path);
    const numbers = path[1]
      .match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)
      .map(Number);
    const [sx, sy, rx, ry, , large, sweep, x, y] = numbers;
    near(sx, A.x + rx);
    near(sy, A.y);
    near(rx, ry);
    assert.equal(large, 0);
    assert.equal(sweep, 0);
    near((Math.atan2(A.y - y, x - A.x) * 180) / Math.PI, angle);
    near(Math.hypot(x - A.x, y - A.y), rx);
  }
  for (const ab of [
    [1, 0, 3, 0],
    [1, -2, 1, -2],
  ])
    assert.doesNotMatch(
      plotted("lines", { ab }).svg,
      /data-guide="inclination"/,
    );
});
