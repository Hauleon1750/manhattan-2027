import test from "node:test";
import assert from "node:assert/strict";
import { solveSpatial } from "../src/math/spatial.ts";
import { add3, sub3, dot3, norm3, camera3 } from "../src/math/space.ts";
import {
  spatialScene,
  spatialFrame,
  spatialPlot,
  movePoint,
  pointGroups,
} from "../src/draw/spatial.ts";
const normal = {
  A: [0, 0, 0],
  B: [4, 0, 0],
  C: [1, 2, 0],
  P: [3, -2, 2],
  Q: [4, 2, -2],
  R: [0, -1, 1],
};
const example = solveSpatial(normal, -2);
const close = (x, y, tol = 1e-8) =>
  assert.ok(
    Math.abs(x - y) <= tol * Math.max(1, Math.abs(x), Math.abs(y)),
    x + " ≠ " + y,
  );
const point = (a, b) => b.forEach((v, i) => close(a[i], v));
const line = (scene, key) => scene.lines.find((s) => s.key === key);

test("空间向量绘图 · 加法的平行四边形、减法、负数数乘和正射影", () => {
  for (const [op, end] of [
    ["add", [5, 2, 0]],
    ["subtract", [3, -2, 0]],
    ["scale", [-8, 0, 0]],
  ]) {
    const scene = spatialScene(example, "vectors", op);
    point(line(scene, "result").from, normal.A);
    point(line(scene, "result").to, end);
  }
  const scene = spatialScene(example, "vectors", "dot");
  point(line(scene, "projection").from, normal.A);
  point(line(scene, "projection").to, [1, 0, 0]);
  point(line(scene, "altitude").from, normal.C);
  close(dot3(sub3(line(scene, "altitude").to, normal.C), example.u), 0);
});

test("空间向量绘图 · 线面投影、垂足、平面补片与法向量用相同的三维数据", () => {
  const scene = spatialScene(example, "linePlane");
  const projection = line(scene, "projection");
  point(projection.from, example.distances.plane.foot);
  point(projection.to, example.distances.qPlane.foot);
  point(sub3(projection.to, projection.from), example.linePlane.projection);
  const distance = spatialScene(example, "distance");
  for (const [key, answer] of [
    ["lineFoot", example.distances.line],
    ["planeFoot", example.distances.plane],
  ]) {
    const mark = line(distance, key);
    point(mark.from, normal.P);
    point(mark.to, answer.foot);
    close(norm3(sub3(mark.from, mark.to)), answer.distance);
  }
  const planes = spatialScene(example, "planes");
  assert.equal(planes.faces.length, 2);
  for (const [i, face] of planes.faces.entries()) {
    const n = i ? example.normals.beta : example.normals.alpha;
    const origin = i ? normal.P : normal.A;
    for (const v of face.points) close(dot3(n, sub3(v, origin)), 0);
    const arrow = line(planes, i ? "m" : "n");
    assert.ok(dot3(sub3(arrow.to, arrow.from), n) > 0);
  }
});
test("空间向量绘图 · 指定半平面和截得的角弧，始终在棱的同一垂直截面中", () => {
  const s = spatialScene(example, "dihedral");
  assert.equal(s.faces.length, 2);
  const a = line(s, "armC"),
    b = line(s, "armP");
  point(a.from, b.from);
  for (const [i, arm] of [a, b].entries()) {
    const v = sub3(arm.to, a.from);
    close(dot3(v, example.u), 0);
    assert.ok(dot3(v, i ? example.dihedral.armP : example.dihedral.armC) > 0);
    for (const p of s.faces[i].points)
      assert.ok(dot3(sub3(p, normal.A), v) > -1e-10);
  }
  assert.ok(s.arc.length > 10);
  const r = norm3(sub3(s.arc[0], a.from));
  for (const p of s.arc) {
    close(dot3(sub3(p, a.from), example.u), 0);
    close(norm3(sub3(p, a.from)), r);
  }
  close(
    dot3(sub3(s.arc[0], a.from), sub3(s.arc.at(-1), a.from)) / r ** 2,
    -Math.SQRT1_2,
  );
  const flat = spatialScene(
    solveSpatial({ ...normal, P: [3, -2, 0] }, 1),
    "dihedral",
  );
  assert.ok(flat.arc.every((p) => p.every(Number.isFinite)));
  assert.ok(flat.arc.length > 0);
});
test("空间向量绘图 · 近共线、重合、极值下仍可选择各点，非法平面没有图形", () => {
  const collapsed = solveSpatial({ ...normal, B: normal.A, Q: normal.P }, 0);
  assert.equal(spatialScene(collapsed, "planes").faces.length, 0);
  assert.equal(spatialScene(collapsed, "dihedral").arc.length, 0);
  const extremes = solveSpatial(
    {
      ...normal,
      A: [100, 100, 100],
      B: [-100, -100, -100],
      C: [-100, -100, -99.999999],
    },
    100,
  );
  for (const s of [example, collapsed, extremes]) {
    for (const mode of Object.keys(pointGroups)) {
      for (const perspective of [true, false]) {
        for (const view of ["front", "side", "top", "home"]) {
          const scene = spatialScene(s, mode, "scale");
          const frame = spatialFrame(
            257,
            176,
            scene,
            camera3(view, perspective),
          );
          for (const world of scene.framePoints) {
            const { x, y } = frame.project(world);
            assert.ok(x >= 17.999 && x <= 257 - 17.999);
            assert.ok(y >= 17.999 && y <= 176 - 17.999);
          }
          const image = spatialPlot(scene, frame, pointGroups[mode][0]);
          assert.doesNotMatch(image, /NaN|Infinity|undefined/);
          for (const name of pointGroups[mode]) {
            const target = frame.project(s.points[name]);
            const captured = image.match(
              new RegExp(
                'data-sv-point="' +
                  name +
                  '"[^>]*><circle cx="([^"]+)" cy="([^"]+)"',
              ),
            );
            assert.ok(captured, name);
            close(Number(captured[1]), target.x, 0.001);
            close(Number(captured[2]), target.y, 0.001);
            assert.ok(
              target.x > 0 && target.x < 257 && target.y > 0 && target.y < 176,
            );
          }
        }
      }
    }
  }
});

test("空间向量绘图 · 固定相机深度反投影，正侧俯视严格保留不可见轴的精确值", () => {
  const scene = spatialScene(example, "distance");
  for (const [view, axis] of [
    ["front", 1],
    ["side", 0],
    ["top", 2],
  ]) {
    for (const perspective of [true, false]) {
      const p = spatialFrame(430, 320, scene, camera3(view, perspective));
      const initial = [1.123456, 2.234567, -1.345678];
      const projected = p.project(initial);
      const after = movePoint(p, initial, projected.x + 31, projected.y - 18);
      assert.equal(after[axis], initial[axis]);
      const visible = p.project(after);
      assert.ok(Math.abs(visible.x - projected.x - 31) < 0.5);
      assert.ok(Math.abs(visible.y - projected.y + 18) < 0.5);
      const clipped = movePoint(p, initial, 100000, -100000);
      assert.ok(clipped.every((v) => Math.abs(v) <= 100));
    }
  }
});
test("空间向量绘图 · 不让过远交点损坏图板，拖动期间保留反投影比例", () => {
  const near = solveSpatial(
    { ...normal, P: [0, 0, 2], Q: [1, 0, 2.000001] },
    1,
  );
  assert.ok(norm3(near.linePlane.intersection) > 1e6);
  const scene = spatialScene(near, "linePlane");
  const p = spatialFrame(320, 240, scene, camera3("home", true));
  assert.ok(p.radius < 20);
  const huge = spatialScene(
    solveSpatial({ ...normal, B: [90, -90, 90] }, 100),
    "vectors",
    "scale",
  );
  assert.doesNotThrow(() => spatialPlot(huge, p, "B"));
});
test("空间向量绘图 · 用参数点 T 复核直线方向和延长线上的垂足", () => {
  const state = solveSpatial({ ...normal, P: [6, 3, 4] }, 1.5);
  for (const mode of ["lines", "linePlane", "planes", "dihedral", "distance"]) {
    const scene = spatialScene(state, mode, "add", true, true);
    const mark = scene.spots.find((k) => k.text === "T");
    point(mark.point, state.distances.line.foot);
    point(line(scene, "probe").to, mark.point);
    point(line(scene, "probe").from, normal.A);
  }
  const reversed = solveSpatial(
    { ...normal, A: [1, 1, 1], B: [2, 1, 1] },
    -0.25,
  );
  point(reversed.probe, [0.75, 1, 1]);
  const zero = solveSpatial({ ...normal, B: normal.A }, 100);
  point(zero.probe, normal.A);
});

test("空间向量绘图 · 微小非零场景按真实尺度适配，拖动不会把所有分量归零", () => {
  const m = 0.000001;
  const s = solveSpatial({ ...normal, B: [4 * m, 0, 0], C: [0, 3 * m, 0] }, 1);
  const scene = spatialScene(s, "vectors");
  const camera = spatialFrame(360, 260, scene, camera3("top"));
  const a = camera.project(s.points.A),
    b = camera.project(s.points.B);
  assert.ok(Math.abs(b.x - a.x) > 90);
  assert.ok(scene.axisStep <= 0.000002);
  const c = movePoint(
    camera,
    s.points.B,
    b.x - camera.scale * m,
    b.y + camera.scale * m,
  );
  assert.deepEqual(c, [0.000003, -0.000001, 0]);
});

test("空间向量绘图 · 格线依照空间坐标等距投影，三视图切入相应坐标面", () => {
  const scene = spatialScene(example, "vectors");
  for (const [view, name, i, j] of [
    ["home", "xy", 0, 1],
    ["front", "xz", 0, 2],
    ["side", "yz", 1, 2],
    ["top", "xy", 0, 1],
  ]) {
    for (const perspective of [false, true]) {
      const frame = spatialFrame(375, 260, scene, camera3(view, perspective));
      const picture = spatialPlot(scene, frame, "B");
      const match = picture.match(/<g data-sv-grid="(\w+)"[^>]*>(.*?)<\/g>/);
      assert.equal(match?.[1], name);
      const lines = Array.from(
        match[2].matchAll(
          /<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/g,
        ),
      );
      assert.ok(lines.length > 2);
      let expected = 0;
      for (const [a, b] of [
        [i, j],
        [j, i],
      ]) {
        const [low, high] = scene.axisEnds[a].map((v) => v[a]);
        for (let k = -7; k <= 7; k++) {
          const u = k * scene.axisStep;
          if (k === 0 || u <= low || u >= high) continue;
          const check = scene.axisEnds[b].flatMap((point) => {
            const world = [...point];
            world[a] = u;
            const q = frame.project(world);
            return [q.x, q.y];
          });
          for (const [l, coord] of check.entries())
            assert.ok(
              Math.abs(Number(lines[expected][l + 1]) - coord) < 0.00051,
            );
          expected++;
        }
      }
      assert.equal(lines.length, expected);
      assert.doesNotMatch(
        spatialPlot(scene, frame, "B", false),
        /data-sv-grid/,
      );
    }
  }
});
