import { test } from "node:test";
import assert from "node:assert/strict";
import { coordinatePlane } from "../src/draw/curve.ts";
import { propertyGraph } from "../src/draw/properties.ts";
import { sineGraph } from "../src/draw/sine.ts";
import { analyze, presets } from "../src/math/properties.ts";
import { defaults, sine } from "../src/math/sine.ts";

const widths = [258, 298, 313, 328, 350, 368, 450, 614];
function marks(svg) {
  return Array.from(
    svg.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>([^<]+)<\/text>/g),
    ([, x, y, word]) => ({ x: +x, y: +y, word }),
  );
}
function spacing(a, b) {
  assert.ok(
    Math.abs(a.x - b.x) >= 4 * (a.word.length + b.word.length) + 1 ||
      Math.abs(a.y - b.y) >= 20,
    JSON.stringify([a, b]),
  );
}
test("坐标刻度 · 纵轴负刻度和原点分列时仍与真实投影横纵坐标对齐", () => {
  for (const width of widths) {
    const height = Math.min(300, Math.max(162, width * 0.51));
    const p = coordinatePlane(width, height, 5, 6);
    const origin = marks(p.grid).find((m) => m.word === "0");
    assert.equal(Math.abs(origin.x - p.X(0)), 9);
    const negatives = marks(p.labels).filter(
      (m) => +m.word < 0 && m.y > p.Y(0) + 17,
    );
    assert.ok(negatives.length);
    for (const m of negatives) {
      assert.equal(m.y, p.Y(+m.word) + 4);
      spacing(origin, m);
    }
  }
});

test("函数性质 · 双探针在纵轴附近、重合及接近图框时不压住刻度或彼此", () => {
  for (const id of Object.keys(presets))
    for (const width of widths) {
      for (const [x1, x2] of [
        [-1.5, -0.5],
        [-0.5, -1.5],
        [0.2, 0.1],
        [0, 0],
        [-2, 2],
        [2, 2],
        [-2, -2],
        [0.5, -0.5],
        [-0.1, 0.1],
      ]) {
        const labels = marks(propertyGraph(width, analyze(id, x1, x2)));
        const points = labels.filter((m) => /^x[₁₂]$/.test(m.word));
        assert.equal(points.length, 2);
        for (const p of points) {
          assert.ok(p.x >= 10 && p.x <= width - 10);
          for (const m of labels) if (p !== m) spacing(p, m);
        }
      }
    }
});

test("正弦五点 · 峰谷编号与投影刻度分行，正负振幅都能看清", () => {
  for (const width of widths)
    for (const args of [defaults, [-2, -1, 0, 1], [2, 0.5, 0, 0]]) {
      const labels = marks(sineGraph(width, sine(args)));
      const axis = labels.find((m) => m.word === "y");
      const vertical = labels.filter((m) => m.x === axis.x && m !== axis);
      assert.ok(vertical.length >= 2);
      for (const m of vertical) spacing(axis, m);
      const last = labels.find((m) => m.word === "x");
      const xs = labels.filter((m) => m.y === last.y && m !== last);
      assert.equal(xs.length, 5);
      const numbered = labels.slice(-7, -2);
      assert.deepEqual(
        numbered.map((m) => m.word),
        ["1", "2", "3", "4", "5"],
      );
      numbered.forEach((m, i) => {
        assert.equal(m.x, xs[i].x);
        spacing(m, xs[i]);
      });
    }
});
