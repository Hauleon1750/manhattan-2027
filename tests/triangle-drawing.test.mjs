import assert from "node:assert/strict";
import test from "node:test";
import { trianglePlane, triangleGraph } from "../src/draw/triangle.ts";
import {
  solveTriangle,
  fromVertices,
  foot,
  circumcenter,
} from "../src/math/triangle.ts";

const close = (v, x, tolerance = 1e-8) =>
  assert.ok(Math.abs(v - x) < tolerance, v + " ≠ " + x);
const preset = (params = [7, 10, 30]) => solveTriangle("SSA", params).solutions;
const normal = { focus: 2, selected: 0, guide: "height" };
const circle = (text, marker) => {
  const match = text
    .split(marker)[1]
    .match(/cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/);
  return { x: +match[1], y: +match[2], r: +match[3] };
};

test("解三角形绘图 · 三边严格等比，坐标正反投影与拖动后的镜像保持一致", () => {
  const tilted = fromVertices([
    { x: 2, y: 3 },
    { x: 7, y: 0 },
    { x: 1, y: -5 },
  ]);
  for (const width of [260, 298, 313, 640]) {
    for (const t of [...preset(), tilted]) {
      for (const guide of ["height", "circle", "none"]) {
        for (const focus of [0, 1, 2]) {
          const scene = { ...normal, active: t, guide, focus };
          const plane = trianglePlane(width, scene);
          const svg = triangleGraph(scene, plane);
          assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
          const vertices = t.points.map((p, i) => {
            const q = circle(svg, 'data-index="' + i + '"');
            close(q.x, plane.project(p).x);
            close(q.y, plane.project(p).y);
            close(plane.unproject(q).x, p.x);
            close(plane.unproject(q).y, p.y);
            assert.ok(
              q.x >= 20 &&
                q.x <= width - 20 &&
                q.y >= 20 &&
                q.y <= plane.height - 20,
            );
            return q;
          });
          for (let i = 0; i < 3; i++) {
            const u = vertices[(i + 1) % 3],
              v = vertices[(i + 2) % 3];
            close(Math.hypot(u.x - v.x, u.y - v.y), t.sides[i] * plane.scale);
          }
          assert.ok(
            svg.includes(
              'class="edge highlighted" data-side="' + "abc"[focus] + '"',
            ),
          );
          assert.ok(
            svg.includes(
              'class="angle highlighted" data-angle="' + "ABC"[focus] + '"',
            ),
          );
          if (guide === "height") {
            const f = circle(svg, 'class="altitude"'),
              p = plane.project(foot(t, focus));
            close(f.x, p.x);
            close(f.y, p.y);
          }
          if (guide === "circle") {
            const o = circle(svg, 'class="circumcircle"'),
              p = plane.project(circumcenter(t));
            close(o.x, p.x);
            close(o.y, p.y);
            for (const q of vertices)
              close(Math.hypot(q.x - o.x, q.y - o.y), o.r);
          }
        }
      }
    }
  }
});

test("解三角形绘图 · SSA 两解共用 A、C 与同一尺度，B₁、B₂ 位于正射线上", () => {
  for (const width of [260, 313, 594]) {
    const ts = preset();
    const projected = [];
    for (const selected of [0, 1]) {
      const t = ts[selected],
        other = ts[1 - selected];
      const scene = { ...normal, active: t, other, selected };
      const plane = trianglePlane(width, scene);
      const svg = triangleGraph(scene, plane);
      const A = circle(svg, 'data-index="0"'),
        C = circle(svg, 'data-index="2"');
      projected.push([A, C]);
      const p = circle(svg, 'data-index="1"'),
        q = circle(svg, 'class="alternate-vertex"');
      assert.ok(p.x > A.x && q.x > A.x);
      assert.equal(p.x > q.x, selected === 0);
      for (const v of [p, q]) {
        close(v.y, A.y);
        close(Math.hypot(v.x - C.x, v.y - C.y), 7 * plane.scale);
      }
      assert.match(svg, /B₁/);
      assert.match(svg, /B₂/);
      assert.match(svg, /other-triangle/);
    }
    assert.deepEqual(projected[0], projected[1]);
  }
});

test("解三角形绘图 · 横屏两解切换时高线与外接圆共用固定尺度和公共顶点", () => {
  const pair = preset();
  for (const guide of ["height", "circle", "none"])
    for (const focus of [0, 1, 2]) {
      const frames = pair.map((active, selected) => {
        const scene = {
          active,
          other: pair[1 - selected],
          selected,
          focus,
          guide,
        };
        const p = trianglePlane(335, scene, false, 123);
        assert.equal(p.height, 123);
        const svg = triangleGraph(scene, p);
        if (guide === "circle") {
          const { x, y, r } = circle(svg, 'class="circumcircle"');
          const otherCircle = circle(svg, 'class="other-circumcircle"');
          close(otherCircle.r, r);
          for (const point of pair[1 - selected].points) {
            const pos = p.project(point);
            close(Math.hypot(pos.x - otherCircle.x, pos.y - otherCircle.y), r);
          }
          assert.ok(x >= r && y >= r && x + r <= p.width && y + r <= p.height);
        }
        if (guide === "height") {
          const { x, y } = circle(svg, 'class="altitude"');
          assert.ok(x >= 0 && y >= 0 && x <= p.width && y <= p.height);
        }
        return [
          p.scale,
          p.project(active.points[0]),
          p.project(active.points[2]),
        ];
      });
      assert.deepEqual(frames[0], frames[1]);
    }
});

test("解三角形绘图 · SSA 无解保留辅助圆，直角显示方角标志，退化图不伪造面积", () => {
  for (const miss of [
    [4, 10, 30],
    [5, 10, 120],
    [10, 10, 90],
  ]) {
    const scene = { ...normal, miss };
    const plane = trianglePlane(313, scene),
      svg = triangleGraph(scene, plane);
    const circleInfo = circle(svg, 'class="search-circle"');
    close(circleInfo.r, miss[0] * plane.scale);
    assert.doesNotMatch(svg, /triangle-face|alternate-vertex/);
  }
  const scene = {
    ...normal,
    active: solveTriangle("SAS", [3, 4, 90]).solutions[0],
  };
  const svg = triangleGraph(scene, trianglePlane(313, scene));
  assert.match(svg, /class="right-angle"/);
  const raw = {
    ...normal,
    sketch: [
      { x: 1, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 0 },
    ],
  };
  const flat = triangleGraph(raw, trianglePlane(313, raw));
  assert.match(flat, /共线或重合/);
  assert.equal((flat.match(/class="vertex"/g) || []).length, 3);
  assert.doesNotMatch(flat, /triangle-face|NaN|Infinity/);
});

test("解三角形绘图 · 对极扁或极大的三角形保留可见比例且坐标有限", () => {
  for (const active of [
    solveTriangle("ASA", [45, 100, 134.999999]).solutions[0],
    solveTriangle("SAS", [100, 100, 179.999999]).solutions[0],
    ...preset([99.999999, 100, 0.000001]),
  ]) {
    const scene = { ...normal, active, guide: "circle" };
    const plane = trianglePlane(260, scene);
    const svg = triangleGraph(scene, plane);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    assert.ok(Math.max(...active.sides) * plane.scale > 70);
    assert.match(svg, /outer-arc|circumcircle/);
  }
});
