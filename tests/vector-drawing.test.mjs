import test from "node:test";
import assert from "node:assert/strict";
import { origin, v, solveVectors } from "../src/math/vectors.ts";
import { vectorScene, vectorPlane, vectorGraph } from "../src/draw/vectors.ts";
const defaults = [3, 1, -1, 2, 2, -1, 5, 4];
const scene = (mode = "add", law = "triangle", values = defaults) =>
  vectorScene(solveVectors(mode, values), law);
const segment = (s, id) => s.arrows.find((a) => a.id === id);
const close = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-8 * Math.max(1, Math.abs(y)), x + " ≠ " + y);

test("平面向量绘图 · 手机横竖屏、桌面和坐标极值保持单位长度相同及坐标可逆", () => {
  for (const [w, h] of [
    [260, 200],
    [313, 230],
    [335, 132],
    [615, 365],
  ]) {
    for (const mode of [
      "add",
      "subtract",
      "scale",
      "translate",
      "unit",
      "combine",
      "decompose",
    ])
      for (const params of [
        defaults,
        [100, -100, -99.999999, 100, 100, -100, -100, 100],
        [0, 0, 0, 0, 0, 0, 0, 0],
      ]) {
        const s = scene(mode, "parallel", params),
          p = vectorPlane(w, h, s);
        const o = p.project(origin);
        close(p.project(v(1, 0)).x - o.x, o.y - p.project(v(0, 1)).y);
        for (const { start, end } of s.arrows) {
          for (const pt of [start, end]) {
            const px = p.project(pt),
              q = p.unproject(px);
            close(q.x, pt.x);
            close(q.y, pt.y);
            assert.ok(
              px.x >= 15 && px.x <= w - 15 && px.y >= 15 && px.y <= h - 15,
            );
          }
          const a = p.project(start),
            b = p.project(end);
          close(
            Math.hypot(a.x - b.x, a.y - b.y),
            p.scale * Math.hypot(end.x - start.x, end.y - start.y),
          );
        }
        const svg = vectorGraph(s, p, "a", true);
        assert.doesNotMatch(svg, /Infinity|NaN|undefined/);
        for (const key of ["a", "b"]) {
          const node = svg
            .split('data-handle="' + key + '"')[1]
            .match(/cx="([^"]+)" cy="([^"]+)"/);
          const expected = p.project(s.state[key]);
          close(+node[1], expected.x);
          close(+node[2], expected.y);
        }
      }
  }
});

test("平面向量绘图 · 相加首尾相接，平行四边形补全两边，正确绘制和向量", () => {
  for (const rule of ["triangle", "parallel"]) {
    const s = scene("add", rule);
    assert.deepEqual(segment(s, "c").start, origin);
    assert.deepEqual(segment(s, "c").end, v(2, 3));
    assert.deepEqual(segment(s, "shift-b").start, v(3, 1));
    assert.deepEqual(segment(s, "shift-b").end, v(2, 3));
    if (rule === "parallel") {
      assert.deepEqual(segment(s, "shift-a").start, v(-1, 2));
      assert.deepEqual(segment(s, "shift-a").end, v(2, 3));
    } else assert.equal(segment(s, "shift-a"), undefined);
  }
});

test("平面向量绘图 · 作差从减向量终点指向被减向量终点，平行四边形使用相反向量", () => {
  const t = scene("subtract"),
    p = scene("subtract", "parallel");
  assert.deepEqual(segment(t, "c").start, t.state.b);
  assert.deepEqual(segment(t, "c").end, t.state.a);
  assert.deepEqual(segment(p, "c").start, origin);
  assert.deepEqual(segment(p, "c").end, v(4, -1));
  assert.deepEqual(segment(p, "second").end, v(1, -2));
  assert.deepEqual(segment(p, "shift-b").end, v(4, -1));
});

test("平面向量绘图 · 平移起终点、负倍数和系数解的几何意义", () => {
  const p = scene("translate");
  assert.deepEqual(segment(p, "c").start, v(-1, 2));
  assert.deepEqual(segment(p, "c").end, v(2, 3));
  const m = scene("combine", "parallel");
  assert.deepEqual(segment(m, "first").end, v(6, 2));
  assert.deepEqual(segment(m, "second").end, v(1, -2));
  assert.deepEqual(segment(m, "shift-a").end, v(7, 0));
  assert.deepEqual(segment(scene("decompose"), "shift-b").end, v(5, 4));
  assert.deepEqual(
    segment(scene("scale", "triangle", [3, 1, 1, 2, -2, 1, 0, 0]), "c").end,
    v(-6, -2),
  );
});

test("平面向量绘图 · 零向量只画标记，单位化无结果，共线分解不伪造辅助边", () => {
  const zeros = [0, 0, 0, 0, 0, 0, 0, 0];
  const s = scene("add", "parallel", zeros);
  const text = vectorGraph(s, vectorPlane(320, 220, s), "b", true);
  assert.match(text, /zero-vector/);
  assert.doesNotMatch(text, /arrow-head/);
  const u = scene("unit", "triangle", zeros);
  assert.equal(segment(u, "c"), undefined);
  for (const t of [
    [2, 1, 4, 2, 1, 1, 0, 1],
    [2, 1, 4, 2, 1, 1, 6, 3],
    [100, 99.999999, 99.999999, 99.999998, 0, 0, 100, -100],
  ]) {
    const d = scene("decompose", "parallel", t);
    assert.equal(segment(d, "shift-b"), undefined);
    assert.deepEqual(segment(d, "c").end, d.state.target);
    assert.equal(d.limited, d.state.basis.kind === "unique");
  }
});
test("平面向量绘图 · 全部向量很短时放大两轴，刻度和箭头仍能分辨", () => {
  for (const size of [0.1, 0.000001, 0.000012, 0.012345]) {
    const s = scene("add", "parallel", [size, 0, 0, size, 0, 0, 0, 0]);
    const plane = vectorPlane(260, 200, s);
    const p = plane.project(s.state.a),
      q = plane.project(s.state.b),
      o = plane.project(origin);
    assert.ok(p.x - o.x > 35);
    close(p.x - o.x, o.y - q.y);
    const graph = vectorGraph(s, plane, "a", true);
    assert.equal(graph.match(/class="arrow-head"/g).length, 5);
    assert.doesNotMatch(graph, /NaN|Infinity|undefined|>[^<]*\d\.\d{11}/);
    assert.match(graph, />−?0\.0*\d+<\/text>/);
  }
});
