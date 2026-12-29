import test from "node:test";
import assert from "node:assert/strict";
import { extremaExamples, methods } from "../src/content.ts";
import { analyzeTrend, pointAt } from "../src/math/extrema.ts";
import { analyzeRange } from "../src/math/extrema-range.ts";

test("导数应用例题 · 三道方法的载入参数、观察点及解析结论与教材式推导一致", () => {
  assert.deepEqual(
    methods.filter((m) => m.model === "extrema"),
    extremaExamples,
  );
  const lessons = extremaExamples.map(
    ({ family, values: [a, x, u, v], steps }) => {
      assert.equal(steps.length, 4);
      const m = analyzeTrend(family, a);
      assert.equal(pointAt(m, x).d, 0);
      return { m, b: analyzeRange(m, u, v) };
    },
  );
  const [cubic, quartic, log] = lessons;
  assert.deepEqual(
    cubic.m.cuts.map((c) => [c.x, c.y]),
    [
      [-1, 2],
      [1, -2],
    ],
  );
  assert.deepEqual(
    quartic.b.max.points.map((c) => c.x),
    [-2, 0, 2],
  );
  assert.deepEqual(
    quartic.b.min.points.map((c) => c.x),
    [-Math.SQRT2, Math.SQRT2],
  );
  assert.equal(quartic.b.min.points[0].y, -4);
  assert.equal(log.b.max.points[0].y, Math.log(2) - 1);
  assert.equal(log.b.min.points[0].y, Math.log(4) - 2);
});
