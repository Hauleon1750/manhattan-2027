import test from "node:test";
import assert from "node:assert/strict";
import {
  families,
  analyzeTrend,
  pointAt,
  samplePair,
} from "../src/math/extrema.ts";
import { analyzeRange } from "../src/math/extrema-range.ts";
import { trendPlot, plotState } from "../src/draw/extrema.ts";

function chart(id, a, x, u = -2, v = 2, w = 316, h = 262, mode = "both") {
  const m = analyzeTrend(id, a),
    range = analyzeRange(m, u, v),
    probe = pointAt(m, x);
  const frame = plotState(w, h, m, probe, range, mode);
  return { m, range, probe, frame, s: trendPlot(frame, m, probe) };
}
const near = (x, y, tol = 1e-8) =>
  assert.ok(Math.abs(x - y) < tol, x + " ≠ " + y);
const attr = (s, k) => Number(s.match(new RegExp(" " + k + '="([^"]+)"'))[1]);
const paths = (s) =>
  [
    ...s.matchAll(
      /<path class="ex-path" data-row="(\d)" data-sign="(-?\d)" d="([^"]+)"/g,
    ),
  ].map(([, row, sign, d]) => ({
    row: +row,
    sign: +sign,
    coords: d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number),
  }));
test("导数联图 · 两层共用横坐标，反投影和观测值与曲线坐标相符", () => {
  for (const [
    id,
    {
      initial: [a, x, u, v],
    },
  ] of Object.entries(families))
    for (const [w, h] of [
      [260, 172],
      [314, 270],
      [608, 430],
    ]) {
      const { s, frame, probe } = chart(id, a, x, u, v, w, h);
      const marks = [...s.matchAll(/<circle class="ex-probe" [^>]+>/g)];
      assert.equal(marks.length, id === "absolute" ? 1 : id === "hole" ? 0 : 2);
      for (const [mark] of marks) {
        const row = attr(mark, "data-row");
        near(attr(mark, "cx"), frame.X(x));
        near(
          attr(mark, "cy"),
          frame.rows
            .find((r) => r.index === row)
            .Y(row === 0 ? probe.y : probe.d),
        );
      }
      for (const y of [u, v, x, 0]) near(frame.inverse(frame.X(y)), y);
      for (const f of frame.rows) near(f.X(x), frame.X(x));
      assert.equal(
        (s.match(/class="ex-selection"/g) || []).length,
        2 * frame.domain.length,
      );
    }
});
test("导数联图 · 沿每条 SVG 路径独立反投影，检查函数值、符号和像素插值误差", () => {
  for (const id of Object.keys(families))
    for (const a of [-1, 0, 1.25]) {
      const { s, frame } = chart(id, a, 0.6);
      assert.ok(paths(s).length >= 2);
      for (const { row, sign, coords: xy } of paths(s)) {
        const f = frame.rows[row];
        for (let j = 2; j < xy.length; j += 2) {
          for (const t of [0.25, 0.5, 0.75]) {
            const u = xy[j - 2] * (1 - t) + xy[j] * t;
            const x = frame.inverse(u),
              y = xy[j - 1] * (1 - t) + xy[j + 1] * t;
            const pair = samplePair(id, a, x);
            assert.notEqual(pair[row], null);
            near(f.Y(pair[row]), y, 0.36);
            assert.equal(Math.sign(pair[1]) || 0, sign);
          }
        }
      }
    }
});
test("导数联图 · 断点不连线，折点的导函数画两空心点，常值时恢复可导", () => {
  for (const [id, a, gap, holes, marks] of [
    ["reciprocal", 1, 0, 0, 0],
    ["reciprocal", 0, 0, 2, 0],
    ["hole", 1, 1, 2, 0],
    ["log", 1, 0, 0, 0],
    ["absolute", 1, 0, 2, 1],
  ]) {
    const { s, frame } = chart(id, a, gap);
    assert.equal((s.match(/class="ex-open"/g) || []).length, holes);
    assert.equal((s.match(/class="ex-probe"/g) || []).length, marks);
    for (const { coords, row } of paths(s)) {
      const xs = coords
        .filter((_, i) => i % 2 === 0)
        .map((v) => frame.inverse(v));
      assert.ok(Math.max(...xs) <= gap + 1e-8 || Math.min(...xs) >= gap - 1e-8);
      if (id === "log") assert.ok(Math.min(...xs) > 0);
    }
  }
  assert.doesNotMatch(chart("absolute", 0, 0).s, /ex-open/);
});
test("导数联图 · 单图与双图等宽，切换可见层不改变横坐标与切分位置", () => {
  for (const mode of ["both", "original", "derivative"]) {
    const { s, frame } = chart("quartic", 1, -1, -2, 2, 320, 230, mode);
    assert.deepEqual(
      frame.rows.map((f) => f.index),
      mode === "both" ? [0, 1] : mode === "original" ? [0] : [1],
    );
    for (const f of frame.rows) {
      // f′ also turns at ±1/√3. Splitting those two arcs must keep their signs.
      const parts = paths(s).filter((p) => p.row === f.index);
      assert.deepEqual(
        parts.map((p) => p.sign),
        f.index ? [-1, 1, 1, -1, -1, 1] : [-1, 1, -1, 1],
      );
      for (let i = 1; i < parts.length; i++) {
        if (parts[i - 1].sign !== parts[i].sign) {
          const left = parts[i - 1].coords;
          near(left.at(-2), parts[i].coords[0]);
          near(left.at(-1), parts[i].coords[1]);
          if (f.index) near(left.at(-1), f.Y(0));
        }
      }
      for (const x of [-1, 0, 1])
        near(f.X(x), chart("quartic", 1, -1, -2, 2, 320, 230).frame.X(x));
    }
  }
});
test("导数联图 · 极小非零参数、临界点在窗外、空域及观察点靠近断点", () => {
  for (const id of Object.keys(families))
    for (const [a, x] of [
      [0, 0],
      [-4, 4],
      [4, -4],
      [0.000001, 0.000001],
      [-0.000001, -0.000001],
      [4, 0.000001],
    ]) {
      const { s, frame } = chart(id, a, x, -4, -3, 260, 170);
      assert.doesNotMatch(s, /NaN|Infinity|undefined/);
      for (const { row, coords } of paths(s)) {
        for (let i = 0; i < coords.length; i += 2) {
          assert.ok(coords[i] >= -0.00001 && coords[i] <= 260.00001);
          assert.ok(
            coords[i + 1] >= -0.00001 &&
              coords[i + 1] <= frame.rows[row].height + 0.00001,
          );
        }
      }
    }
});
