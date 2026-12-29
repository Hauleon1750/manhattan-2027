import test from "node:test";
import assert from "node:assert/strict";
import { v } from "../src/math/vectors.ts";
import {
  solveConic,
  localCoordinates,
  motionFrame,
  traceLimit,
} from "../src/math/conics.ts";
import { analyticPlane } from "../src/draw/analytic.ts";
import { conicScene, conicGraph, defaultLayers } from "../src/draw/conics.ts";

const near = (x, y, tol = 1e-9) =>
  assert.ok(
    Number.isFinite(x) && Math.abs(x - y) < tol,
    x + " 与 " + y + " 不符",
  );
const attr = (s, k) => Number(s.match(new RegExp(" " + k + '="([^"]+)"'))[1]);
const numbers = (s) => s.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
function plot(state, w = 318, h = 216, layers = {}, motion) {
  const scene = conicScene(state, { ...defaultLayers, ...layers }, motion);
  const frame = analyticPlane(w, h, scene.bounds);
  const svg = conicGraph(scene, frame);
  const point = (name) => {
    const hit = svg.match(
      new RegExp('<g data-cn-point="' + name + '"><circle[^>]+>'),
    )[0];
    return frame.unproject(v(attr(hit, "cx"), attr(hit, "cy")));
  };
  const segments = (name) =>
    [
      ...svg.matchAll(
        new RegExp('<g data-cn-guide="' + name + '"><line[^>]+>', "g"),
      ),
    ].map(([s]) =>
      ["1", "2"].map((i) =>
        frame.unproject(v(attr(s, "x" + i), attr(s, "y" + i))),
      ),
    );
  return { frame, svg, point, segments };
}

test("椭圆双曲线绘图 · 横置与竖置保持等比，椭圆半径、焦点、准线垂足可反算", () => {
  for (const axis of ["x", "y"])
    for (const [w, h] of [
      [260, 156],
      [315, 206],
      [613, 410],
    ]) {
      const state = solveConic("ellipse", axis, [5, 3, 60]);
      const { frame, svg, point, segments } = plot(state, w, h);
      const ring = svg.match(/<ellipse data-cn-curve="ellipse"[^>]+>/)[0];
      near(attr(ring, "rx") / frame.scale, axis === "x" ? 5 : 3);
      near(attr(ring, "ry") / frame.scale, axis === "x" ? 3 : 5);
      for (const [name, expected] of [
        ["P", state.point.p],
        ["H", state.point.foot],
        ["F1", state.shape.foci[0]],
        ["F2", state.shape.foci[1]],
      ]) {
        near(point(name).x, expected.x);
        near(point(name).y, expected.y);
      }
      for (const key of ["directrix", "axis"]) {
        const lines = segments(key);
        assert.equal(lines.length, 2);
        for (const [u, t] of lines)
          if (key === "directrix") {
            near(Math.abs(u[axis]), 6.25);
            near(t[axis], u[axis]);
          }
      }
    }
});

test("椭圆双曲线绘图 · 双曲线两支独立裁切，逐线段复核曲线插值与渐近线", () => {
  for (const axis of ["x", "y"])
    for (const [a, b] of [
      [3, 4],
      [0.000001, 99],
      [100, 0.000001],
      [0.03, 0.01],
    ]) {
      const state = solveConic("hyperbola", axis, [a, b, 0.75]);
      const { frame: f, svg, segments } = plot(state, 472, 301);
      const branches = [
        ...svg.matchAll(/<path data-cn-branch="(-?1)" d="([^"]+)"/g),
      ];
      assert.equal(branches.length, 2);
      assert.deepEqual(branches.map((t) => Number(t[1])).sort(), [-1, 1]);
      for (const [, side, path] of branches) {
        assert.equal(path.split("M").length, 2);
        const xy = numbers(path);
        for (let j = 0; j < xy.length; j += 2) {
          const p = localCoordinates(axis, f.unproject(v(xy[j], xy[j + 1])));
          assert.equal(Math.sign(p.x), +side);
          near(
            Math.abs(p.x) * f.scale,
            a * Math.hypot(1, p.y / b) * f.scale,
            1e-5,
          );
          if (j) {
            const q = localCoordinates(
              axis,
              f.unproject(
                v((xy[j] + xy[j - 2]) / 2, (xy[j + 1] + xy[j - 1]) / 2),
              ),
            );
            near(
              Math.abs(q.x) * f.scale,
              a * Math.hypot(1, q.y / b) * f.scale,
              0.16,
            );
          }
        }
      }
      const lines = segments("asymptote");
      assert.equal(lines.length, 2);
      for (const [p, q] of lines) {
        const u = localCoordinates(axis, p),
          w = localCoordinates(axis, q);
        near(Math.abs(u.y * a), Math.abs(u.x * b), 1e-6);
        near(u.x + w.x, 0);
        near(u.y + w.y, 0);
      }
    }
});

test("椭圆双曲线绘图 · 切换辅助层不改核心数据，焦点三角形只在三点不共线时绘制", () => {
  const state = solveConic("ellipse", "x", [5, 3, 90]);
  const full = plot(state);
  assert.match(full.svg, /data-cn-triangle/);
  const sparse = plot(state, 318, 216, {
    axes: false,
    triangle: false,
    guides: false,
  });
  assert.doesNotMatch(sparse.svg, /data-cn-triangle|data-cn-guide/);
  near(full.frame.scale, sparse.frame.scale);
  near(full.point("P").y, sparse.point("P").y);
  const atVertex = plot(solveConic("ellipse", "x", [5, 3, 180]));
  assert.doesNotMatch(atVertex.svg, /data-cn-triangle/);
  const circle = plot(solveConic("ellipse", "y", [5, 5, 90]));
  assert.doesNotMatch(circle.svg, /data-cn-triangle|data-cn-guide="directrix"/);
});

test("椭圆双曲线绘图 · 描点轨迹和实时点严格同步，不在两支间连线", () => {
  for (const axis of ["x", "y"])
    for (const kind of ["ellipse", "hyperbola"]) {
      const base = solveConic(kind, axis, [5, 3, 1], -1);
      const scales = new Set();
      for (const percent of [0.125, 0.25, 0.5, 0.625, 0.75, 0.875, 1]) {
        const fr = motionFrame(base, "trace", percent);
        const state = solveConic(
          kind,
          axis,
          [5, fr.b, fr.parameter],
          fr.branch,
        );
        const { svg, frame } = plot(
          state,
          350,
          256,
          {},
          { kind: "trace", initial: base, progress: percent },
        );
        scales.add(frame.scale);
        const traces = [
          ...svg.matchAll(/<path data-cn-trace="(-?1|ellipse)" d="([^"]+)"/g),
        ];
        assert.equal(
          traces.length,
          kind === "ellipse" || percent <= 0.5 ? 1 : 2,
        );
        const xy = numbers(traces.at(-1)[2]);
        const end = frame.unproject(v(xy.at(-2), xy.at(-1)));
        near(end.x, state.point.p.x);
        near(end.y, state.point.p.y);
        if (kind === "ellipse") {
          assert.match(traces[0][2], / A/);
        } else {
          const start = frame.unproject(v(xy[0], xy[1]));
          near(localCoordinates(axis, start).y, -traceLimit * 3);
          assert.equal(Math.sign(end[axis]), Number(traces.at(-1)[1]));
        }
      }
      assert.equal(scales.size, 1);
    }
});

test("椭圆双曲线绘图 · 离心率演示中相机不随形状摆动，视野包含有效动点", () => {
  for (const kind of ["ellipse", "hyperbola"])
    for (const axis of ["x", "y"]) {
      const base = solveConic(kind, axis, [5, 3, kind === "ellipse" ? 80 : -2]);
      const scales = new Set();
      for (let i = 0; i <= 30; i++) {
        const m = motionFrame(base, "eccentricity", i / 30);
        const state = solveConic(kind, axis, [5, m.b, m.parameter], m.branch);
        const { frame } = plot(
          state,
          304,
          195,
          {},
          { kind: "eccentricity", initial: base, progress: i / 30 },
        );
        const p = frame.project(state.point.p);
        scales.add(frame.scale);
        assert.ok(
          p.x > 10 &&
            p.x < frame.width - 10 &&
            p.y > 10 &&
            p.y < frame.height - 10,
        );
      }
      assert.equal(scales.size, 1);
    }
});

test("椭圆双曲线绘图 · 极远准线支持全景，退化时不保留旧标准曲线或非法交点", () => {
  const base = solveConic("ellipse", "x", [100, 99.999999, 45]);
  const normal = plot(base),
    wide = plot(base, 318, 216, { wide: true });
  assert.equal(normal.segments("directrix").length, 0);
  assert.equal(wide.segments("directrix").length, 2);
  assert.ok(wide.frame.scale < normal.frame.scale / 1000);
  for (const [kind, a, b] of [
    ["ellipse", 3, 0],
    ["hyperbola", 3, 0],
    ["hyperbola", 0, 3],
    ["ellipse", 2, 3],
    ["hyperbola", 0, 0],
    ["ellipse", 0, 0],
  ]) {
    const { svg } = plot(solveConic(kind, "x", [a, b, 1]));
    assert.doesNotMatch(
      svg,
      /NaN|Infinity|undefined|data-cn-curve|data-cn-branch|data-cn-point="P"|data-cn-triangle/,
    );
    if (a !== b && (a === 0 || b === 0))
      assert.match(svg, /data-cn-degenerate/);
  }
});
test("椭圆双曲线绘图 · 等距轨迹只含垂直平分线，焦点不被误标为轨迹上的点", () => {
  for (const axis of ["x", "y"]) {
    const { svg, frame } = plot(solveConic("hyperbola", axis, [0, 3, 0]));
    const locus = svg.match(/<g data-cn-degenerate="bisector">(.+?)<\/g>/)[1];
    assert.doesNotMatch(locus, /<circle/);
    for (const i of ["1", "2"]) {
      const p = frame.unproject(v(attr(locus, "x" + i), attr(locus, "y" + i)));
      near(p[axis], 0);
      near(
        Math.hypot(p[axis] - 3, p[axis === "x" ? "y" : "x"]),
        Math.hypot(p[axis] + 3, p[axis === "x" ? "y" : "x"]),
      );
    }
  }
});
