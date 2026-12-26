import assert from "node:assert/strict";
import test from "node:test";
import { propertyGraph, propertyPlane } from "../src/draw/properties.ts";
import {
  analyze,
  presets,
  valueAt,
  valueText,
} from "../src/math/properties.ts";
import { contains, intervalText } from "../src/math/sets.ts";

const intervals = (m, rising) =>
  m.pieces
    .filter((p) => p.rising === rising)
    .map((p) => intervalText(p.interval));
const bounds = (m) => [m.min?.y ?? null, m.max?.y ?? null];

test("函数性质 · 六个预设的自然定义域、严格单调区间和全局最值", () => {
  const cases = [
    ["square", ["[0, +∞)"], ["(-∞, 0]"], [0, null], "偶函数"],
    ["down", ["(-∞, 0]"], ["[0, +∞)"], [null, 2], "偶函数"],
    ["shift", ["[1, +∞)"], ["(-∞, 1]"], [-1, null], "非奇非偶函数"],
    ["cube", ["ℝ"], [], [null, null], "奇函数"],
    ["absolute", ["[0, +∞)"], ["(-∞, 0]"], [0, null], "偶函数"],
    ["reciprocal", [], ["(-∞, 0)", "(0, +∞)"], [null, null], "奇函数"],
  ];
  for (const [id, up, down, expected, parity] of cases) {
    const m = analyze(id, -1, 1);
    assert.deepEqual(intervals(m, true), up);
    assert.deepEqual(intervals(m, false), down);
    assert.deepEqual(bounds(m), expected);
    assert.equal(m.parity, parity);
    assert.equal(m.symmetric, true);
    assert.equal(m.reflected, m.points[1].y);
  }
});

test("函数性质 · 两点跨越顶点、重合或次序反转都不能改变函数本身的单调区间", () => {
  assert.equal(analyze("square", -1, 2).comparison, "turn");
  assert.equal(analyze("down", 2, -2).comparison, "turn");
  assert.equal(analyze("shift", 1, 0.8).comparison, "falling");
  assert.equal(analyze("cube", 2, -2).comparison, "rising");
  assert.equal(analyze("absolute", 0, 0).comparison, "same");
  const tied = analyze("shift", 1.7, 0.3, true);
  assert.deepEqual(tied.max, { xs: [0.3, 1.7], y: -0.51 });
  assert.deepEqual(tied.min, { xs: [1], y: -1 });
  assert.deepEqual(intervals(tied, false), ["[0.3, 1]"]);
  assert.deepEqual(intervals(tied, true), ["[1, 1.7]"]);
});

test("函数性质 · 反比例函数在零两侧各自递减，只在定义域内取值", () => {
  const across = analyze("reciprocal", -1, 2, true);
  assert.deepEqual(across.domain.map(intervalText), ["[-1, 0)", "(0, 2]"]);
  assert.equal(across.comparison, "gap");
  assert.ok(across.points[0].y < across.points[1].y);
  assert.deepEqual(bounds(across), [null, null]);
  for (const [l, r, b] of [
    [-2, 0, [null, -0.5]],
    [0, 2, [0.5, null]],
    [-2, -0.1, [-10, -0.5]],
    [2, 0.1, [0.5, 10]],
  ]) {
    const m = analyze("reciprocal", l, r, true);
    assert.deepEqual(bounds(m), b);
    assert.equal(m.comparison, l * r === 0 ? "undefined" : "falling");
  }
  const empty = analyze("reciprocal", 0, 0, true);
  assert.deepEqual(empty.domain, []);
  assert.deepEqual(empty.pieces, []);
  assert.equal(empty.parity, null);
  assert.equal(empty.reflected, null);
  assert.equal(valueAt("reciprocal", 0), null);
  assert.equal(analyze("reciprocal", 0, 1).parity, "奇函数");
});

test("函数性质 · 判奇偶先查定义域，再查恒等式，单个点不能替代全称条件", () => {
  const half = analyze("square", 0.5, 2, true);
  assert.equal(half.reflected, null);
  assert.equal(half.parity, "非奇非偶函数");
  assert.equal(half.symmetric, false);
  const misleading = analyze("cube", -1, 2, true);
  assert.equal(misleading.reflected, 1);
  assert.equal(misleading.parity, "非奇非偶函数");
  assert.equal(analyze("cube", -2, 2, true).parity, "奇函数");
  assert.equal(analyze("shift", 0, 1).parity, "非奇非偶函数");
  assert.equal(analyze("reciprocal", -0.5, 0.5, true).parity, "奇函数");
  const point = analyze("cube", 0, 0, true);
  assert.deepEqual(point.pieces, []);
  assert.equal(point.parity, "既是奇函数又是偶函数");
  assert.deepEqual(bounds(point), [0, 0]);
  assert.equal(analyze("down", 0, 0, true).parity, "偶函数");
  assert.equal(analyze("absolute", 1, 1, true).parity, "非奇非偶函数");
});

test("函数性质 · 小数及循环小数保留确切函数值，拒绝无效取点", () => {
  assert.equal(valueAt("cube", -0.3), -0.027);
  assert.equal(valueAt("square", 0.1), 0.01);
  assert.equal(valueText("reciprocal", -0.6), "−5/3");
  assert.equal(valueText("reciprocal", 0.8), "1.25");
  assert.equal(valueText("reciprocal", 0), "无定义");
  for (const x of [NaN, Infinity, -2.1, 0.05])
    assert.throws(() => analyze("cube", 0, x), RangeError);
});

test("函数性质 · 穷举 6 × 41² 个闭区间，独立核对取值、最值、对称性及各段升降", () => {
  const grid = Array.from({ length: 41 }, (_, i) => (i - 20) / 10);
  const formulas = {
    square: (x) => x * x,
    down: (x) => 2 - x * x,
    shift: (x) => (x - 1) ** 2 - 1,
    absolute: Math.abs,
    cube: (x) => x ** 3,
    reciprocal: (x) => 1 / x,
  };
  for (const id of Object.keys(presets)) {
    const f = formulas[id];
    for (const x1 of grid)
      for (const x2 of grid) {
        const m = analyze(id, x1, x2, true);
        const l = Math.min(x1, x2),
          r = Math.max(x1, x2);
        const xs = grid.filter(
          (x) => x >= l && x <= r && (id !== "reciprocal" || x !== 0),
        );
        assert.deepEqual(
          grid.filter((x) => m.domain.some((i) => contains(i, x))),
          xs,
        );
        assert.equal(
          m.symmetric,
          xs.length > 0 && xs.every((x) => xs.includes(-x)),
        );
        const noMin = id === "reciprocal" && l < 0 && r >= 0;
        const noMax = id === "reciprocal" && l <= 0 && r > 0;
        for (const [end, op, missing] of [
          [m.min, Math.min, noMin],
          [m.max, Math.max, noMax],
        ]) {
          if (!xs.length || missing) assert.equal(end, null);
          else {
            const target = op(...xs.map(f));
            assert.ok(Math.abs(end.y - target) < 1e-10);
            assert.deepEqual(
              end.xs,
              xs.filter((x) => Math.abs(f(x) - target) < 1e-10),
            );
          }
        }
        for (const { interval, rising } of m.pieces) {
          const values = xs.filter((x) => contains(interval, x)).map(f);
          for (let i = 1; i < values.length; i++)
            assert.equal(Math.sign(values[i] - values[i - 1]), rising ? 1 : -1);
        }
      }
  }
});

const paths = (svg) =>
  [...svg.matchAll(/class="trend-curve (\w+)" d="([^"]+)"/g)].map(
    ([, dir, d]) => ({
      dir,
      coords: d
        .replace(/[MLQC]/g, " ")
        .trim()
        .split(/\s+/)
        .map(Number),
    }),
  );
test("函数性质绘图 · 反比例曲线在零两侧各自成段，没有跨越断点的连线", () => {
  for (const width of [260, 313, 606]) {
    for (const [l, r, count] of [
      [-2, 2, 2],
      [-1, 0, 1],
      [0, 1.5, 1],
      [0, 0, 0],
    ]) {
      const graph = propertyGraph(width, analyze("reciprocal", l, r, true));
      const lines = paths(graph);
      assert.equal(lines.length, count);
      const { sx, sy, height } = propertyPlane(width, "reciprocal");
      for (const { dir, coords } of lines) {
        assert.equal(dir, "decreasing");
        const side = Math.sign(coords[0] - width / 2);
        for (let i = 0; i < coords.length; i += 2) {
          const x = (coords[i] - width / 2) / sx,
            y = (height / 2 - coords[i + 1]) / sy;
          assert.equal(Math.sign(x), side);
          assert.ok(Math.abs(x * y - 1) < 1e-10);
          assert.ok(x >= l - 1e-12 && x <= r + 1e-12);
        }
      }
    }
  }
});

test("函数性质绘图 · 三次曲线精确经过两端点与内部采样点", () => {
  for (const [l, r] of [
    [-2, 1.5],
    [0.1, 1.9],
    [-1.9, -0.1],
  ]) {
    const g = propertyGraph(310, analyze("cube", l, r, true));
    const [curve] = paths(g),
      { sx, sy, height } = propertyPlane(310, "cube");
    assert.equal(curve.dir, "increasing");
    assert.equal(curve.coords.length, 8);
    for (let i = 0; i <= 100; i++) {
      const t = i / 100,
        u = 1 - t,
        [a, b, c, d] = [u ** 3, 3 * t * u * u, 3 * t * t * u, t ** 3];
      const [x0, y0, x1, y1, x2, y2, x3, y3] = curve.coords;
      const x = (a * x0 + b * x1 + c * x2 + d * x3 - 155) / sx,
        y = (height / 2 - a * y0 - b * y1 - c * y2 - d * y3) / sy;
      assert.ok(Math.abs(x ** 3 - y) < 1e-10);
    }
  }
});

test("函数性质绘图 · 最值并列不漏标，单点不重复标，独立和联动取点可辨认", () => {
  for (const width of [242, 260, 298, 313, 385, 609]) {
    for (const id of Object.keys(presets)) {
      for (const [l, r] of [
        [-2, 2],
        [0, 0],
        [0.1, -0.1],
        [0, 1.9],
        [1, 1],
        [-2, -1.9],
      ]) {
        const m = analyze(id, l, r, true),
          compact = width === 242;
        const g = propertyGraph(width, m, compact);
        assert.doesNotMatch(g, /NaN|Infinity|undefined/);
        assert.equal(paths(g).length, m.pieces.length);
        assert.equal(
          (g.match(/class="extreme"/g) || []).length,
          new Set([...(m.min?.xs || []), ...(m.max?.xs || [])]).size,
        );
        assert.equal((g.match(/data-probe=/g) || []).length, compact ? 0 : 2);
      }
    }
  }
  assert.match(
    propertyGraph(313, analyze("absolute", -1, 1)),
    /symmetry-guide/,
  );
  assert.doesNotMatch(
    propertyGraph(313, analyze("shift", -1, 1)),
    /symmetry-guide/,
  );
});

test("函数性质绘图 · 六个预设的全部可选点和最值菱形都落在固定视野内", () => {
  for (const id of Object.keys(presets))
    for (const width of [260, 298, 313, 385, 609]) {
      const { height, X, Y } = propertyPlane(width, id);
      for (let t = -20; t <= 20; t++) {
        const x = t / 10,
          y = valueAt(id, x);
        if (y === null) continue;
        assert.ok(
          Math.min(X(x), width - X(x), Y(y), height - Y(y)) >= 12,
          id + " " + x + " " + width,
        );
      }
    }
});

test("函数性质绘图 · 默认两点的标注避开抛物线，取点重合时仍各有位置", () => {
  for (const width of [260, 298, 313, 606]) {
    const { height, sx, Y } = propertyPlane(width, "square");
    for (const x2 of [-0.5, -1.5]) {
      const graph = propertyGraph(width, analyze("square", -1.5, x2));
      const labels = [
        ...graph.matchAll(
          /<text x="([\d.]+)" y="([\d.]+)"[^>]*>x[₁₂]<\/text>/g,
        ),
      ];
      assert.equal(labels.length, 2);
      assert.ok(Number(labels[1][1]) - Number(labels[0][1]) > 20);
      for (const [, x, y] of labels) {
        const u = (Number(x) - width / 2) / sx;
        assert.ok(Number(y) >= 12 && Number(y) < height);
        assert.ok(Math.abs(Number(y) - 4 - Y(u * u)) > 10);
      }
    }
  }
});
