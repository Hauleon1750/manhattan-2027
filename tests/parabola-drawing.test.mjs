import test from "node:test";
import assert from "node:assert/strict";
import {
  initialParabola,
  solveSection,
  openings,
} from "../src/math/parabola.ts";
import { v } from "../src/math/vectors.ts";
import { analyticPlane } from "../src/draw/analytic.ts";
import {
  sectionScene,
  sectionGraph,
  sectionHandles,
  defaultSectionLayers,
  draggedLine,
  draggedIntercept,
} from "../src/draw/parabola.ts";

const near = (x, y, tol = 1e-8) =>
  assert.ok(
    Number.isFinite(x) && Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)),
    x + " ≠ " + y,
  );
const attr = (s, k) => Number(s.match(new RegExp(" " + k + '="([^"]+)"'))[1]);
const pair = (p, q) => {
  near(p.x, q.x);
  near(p.y, q.y);
};
function plot(input = {}, layers = {}, width = 328, height = 219) {
  const state = solveSection({ ...initialParabola, ...input });
  const scene = sectionScene(state, { ...defaultSectionLayers, ...layers });
  const f = analyticPlane(width, height, scene.bounds);
  const handles = sectionHandles(state, f);
  const svg = sectionGraph(scene, f, handles, "G");
  const point = (id) => {
    const hit = svg.match(
      new RegExp('<g data-pa-point="' + id + '"><circle[^>]+>'),
    )[0];
    return f.unproject(v(attr(hit, "cx"), attr(hit, "cy")));
  };
  const guide = (id) => {
    const hit = svg.match(
      new RegExp('<g data-pa-guide="' + id + '"><line[^>]+>'),
    )[0];
    return [1, 2].map((i) =>
      f.unproject(v(attr(hit, "x" + i), attr(hit, "y" + i))),
    );
  };
  return { state, scene, f, svg, point, guide, handles };
}
test("抛物线综合绘图 · 四开口用精确二次贝塞尔，独立反算图上的点、焦点和准线", () => {
  for (const opening of openings)
    for (const [p, t] of [
      [0.000001, -3.5],
      [2, 1.234567],
      [99.999999, -0.5],
    ]) {
      const { svg, f, point, guide, state } = plot({ opening, values: [p, t] });
      const d = svg.match(/<path data-pa-curve="parabola" d="([^"]+)"/)[1];
      const xy = d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
      assert.equal(xy.length, 6);
      const focus = point("F");
      pair(point("P"), state.probe.p);
      pair(point("H"), state.probe.foot);
      pair(focus, state.probe.focus);
      const directrix = guide("directrix");
      const horizontal = opening === "left" || opening === "right";
      const axis = horizontal ? "x" : "y";
      for (const p of directrix) near(p[axis], -focus[axis]);
      for (let j = 0; j <= 32; j++) {
        const t = j / 32;
        const value = (i) =>
          (1 - t) ** 2 * xy[i] +
          2 * t * (1 - t) * xy[i + 2] +
          t * t * xy[i + 4];
        const q = f.unproject(v(value(0), value(1)));
        const lhs = Math.hypot(q.x - focus.x, q.y - focus.y);
        const rhs = Math.abs(q[axis] - directrix[0][axis]);
        near(lhs / p, rhs / p);
      }
    }
});
test("抛物线综合绘图 · 交点、弦中点和辅助线与联立计算一致，竖直弦等比", () => {
  for (const [width, height] of [
    [260, 153],
    [328, 208],
    [557, 390],
  ])
    for (const opening of openings)
      for (const vertical of [
        false,
        opening === "right" || opening === "left",
      ]) {
        const { state, point, guide, f } = plot(
          { opening, vertical, line: [1, 0, 0] },
          { wide: true },
          width,
          height,
        );
        const [a, b] = guide("chord");
        pair(point("A"), a);
        pair(point("B"), b);
        pair(point("M"), state.result.mid);
        pair(a, state.result.points[0]);
        pair(b, state.result.points[1]);
        const x = f.project(a),
          y = f.project(b);
        near(Math.hypot(x.x - y.x, x.y - y.y) / f.scale, state.result.chord);
        for (const p of guide("line")) {
          if (vertical) near(p.x, state.anchor.x);
          else near(p.y - state.anchor.y, p.x - state.anchor.x);
        }
      }
});
test("抛物线综合绘图 · 降一次和零次时没有错连弦，相切只保留一个点", () => {
  const hyper = { kind: "hyperbola", values: [2, 1], mode: "free" };
  for (const [input, count] of [
    [{ ...hyper, line: [0.5, 0, 0] }, 0],
    [{ ...hyper, line: [0.5, 1, 0] }, 1],
    [{ mode: "free", line: [1, 1, 0] }, 1],
    [{ mode: "free", line: [1, 2, 0] }, 0],
    [{ mode: "free", line: [0, 1, 0] }, 1],
  ]) {
    const { svg } = plot(input, { wide: true });
    assert.equal((svg.match(/data-pa-point="[AB]"/g) || []).length, count);
    assert.doesNotMatch(svg, /data-pa-guide="chord"|data-pa-point="M"/);
    if (input.kind === "hyperbola") {
      assert.equal(svg.match(/data-cn-branch=/g).length, 2);
      assert.equal(svg.match(/data-pa-guide="asymptote"/g).length, 2);
    }
  }
});
test("抛物线综合绘图 · 近渐近线远交点在全景可见，设置不改变精确结论", () => {
  const spec = {
    kind: "hyperbola",
    values: [2, 1],
    mode: "free",
    line: [0.500001, 1, 0],
  };
  const normal = plot(spec),
    expanded = plot(spec, { wide: true });
  assert.equal(normal.scene.limited, true);
  assert.equal(expanded.scene.limited, false);
  assert.ok(expanded.f.scale < normal.f.scale / 1000);
  assert.deepEqual(normal.state.result, expanded.state.result);
  pair(expanded.point("A"), normal.state.result.points[0]);
  pair(expanded.point("B"), normal.state.result.points[1]);
  assert.doesNotMatch(expanded.svg, /NaN|Infinity|undefined/);
});
test("抛物线综合绘图 · 拖点目标、斜率和竖直分支互相反算，指定中点自动定向", () => {
  const list = [
    {},
    { mode: "free" },
    { mode: "fixed", vertical: true, line: [0, -2, 3] },
    { kind: "ellipse", values: [5, 3], mode: "midpoint", line: [1, 1, 1] },
  ];
  for (const spec of list) {
    const { handles, state, f } = plot(spec);
    const anchor = handles.find((h) => h.name === "G");
    pair(anchor.point, state.anchor);
    const selected = handles.find((h) => h.name === "K");
    if (state.automatic) assert.equal(selected, undefined);
    else {
      const target = draggedLine(state.anchor, selected.point, f.scale);
      assert.equal(target.vertical, state.input.vertical);
      if (!target.vertical) near(target.k, state.input.line[0]);
    }
    assert.equal(
      handles.some((h) => h.name === "P"),
      state.shape.kind === "parabola",
    );
  }
  assert.equal(draggedLine(v(1, 1), v(1.001, 3), 24).vertical, true);
  near(draggedLine(v(1, 1), v(-1, 2), 24).k, -0.5);
});
test("抛物线综合绘图 · 调截距时绕原截点转过竖直方向，横纵截距不可混用", () => {
  for (const y of [-100, -1, 0, 1, 99.999999]) {
    const pivot = v(0, y);
    for (const offset of [-1, 0, 1]) {
      const at = draggedIntercept(pivot, v(offset / 20, y + 2), 20);
      assert.equal(at.vertical, true);
      assert.equal(at.n, 0);
    }
    assert.deepEqual(draggedIntercept(pivot, v(2, y - 1), 20), {
      vertical: false,
      k: -0.5,
      n: y,
    });
  }
  for (const x of [
    -100, -99.999999, -1.899999, -1, 0, 0.000001, 1, 12.25, 100,
  ]) {
    const pivot = v(x, 0);
    assert.equal(draggedIntercept(pivot, v(x, 2), 20).n, x);
    for (const target of [
      v(x + 1, -80),
      v(x - 1, -80),
      v(x - 3, 1),
      v(x + 8, 2),
      v(x + 3, 0),
    ]) {
      const result = draggedIntercept(pivot, target, 20);
      const { vertical, k, n } = result;
      assert.equal(vertical, false);
      assert.ok(Math.abs(n) <= 100 && Math.abs(k) <= 100);
      assert.ok(Math.abs(k * x + n) <= 0.000000500001);
      const input = {
        ...initialParabola,
        mode: "free",
        line: [k, n, 0],
        vertical,
      };
      const state = solveSection(input);
      assert.equal(state.line.slope.value, k);
      const want = target.y / (target.x - x);
      const max = Math.min(100, 100 / Math.abs(x));
      assert.ok(Math.abs(k - Math.max(-max, Math.min(max, want))) < 1.0001e-6);
    }
  }
});
test("抛物线综合绘图 · 隐藏辅助线、超大坐标及退化参数不产生旧交点或无效标记", () => {
  const noGuides = plot({}, { guides: false, mid: false });
  assert.doesNotMatch(
    noGuides.svg,
    /data-pa-guide="directrix"|data-pa-point="H"|data-pa-point="M"/,
  );
  assert.match(noGuides.svg, /data-pa-point="A"/);
  for (const spec of [
    { values: [0, 1] },
    { kind: "ellipse", mode: "free", values: [2, 3] },
    { kind: "hyperbola", mode: "free", values: [2, 0] },
  ]) {
    const { svg, handles } = plot(spec);
    assert.equal(handles.length, 0);
    assert.doesNotMatch(
      svg,
      /data-pa-point|data-pa-curve|data-cn-branch|data-pa-guide="line"/,
    );
  }
  for (const spec of [
    { values: [100, 4], mode: "free", line: [0.000001, -98.765432, 0] },
    {
      kind: "ellipse",
      mode: "midpoint",
      values: [99.999999, 0.000001],
      line: [99.123456, 99.987654, -88.888888],
    },
    {
      kind: "hyperbola",
      mode: "free",
      values: [3, 1],
      line: [0.333333, 99.987654, 0],
    },
  ]) {
    const { svg } = plot(spec, { wide: true });
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  }
});
test("抛物线综合绘图 · 指定中点时保留可拖动输入，并在真实成弦后标记垂足投影", () => {
  const input = {
    kind: "ellipse",
    values: [5, 3],
    mode: "midpoint",
    line: [0, 1, 1],
  };
  const valid = plot(input);
  pair(valid.point("M"), v(1, 1));
  pair(valid.guide("midY")[1], v(0, 1));
  pair(valid.guide("midX")[1], v(1, 0));
  const invalid = plot({ ...input, line: [0, 6, 0] });
  assert.match(invalid.svg, /data-pa-handle="G"/);
  assert.doesNotMatch(invalid.svg, /data-pa-point="M"|data-pa-guide="mid/);
});
