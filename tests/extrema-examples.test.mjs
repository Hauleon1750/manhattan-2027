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
      assert.deepEqual(
        steps.map((line) => line.split("　")[0]),
        ["题目", "分析", "推导一", "推导二", "答案", "易错点"],
      );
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

test("载入教学 · 每道题都按题目、分析、推导、答案、易错点的顺序完整呈现", () => {
  const presets = methods.filter((m) => m.example !== undefined);
  assert.equal(presets.length, 80);
  for (const { title, steps } of presets) {
    let previous = -1;
    for (const tag of ["题目", "分析", "推导", "答案", "易错点"]) {
      const index = steps.findIndex((s) => s.startsWith(tag));
      assert.ok(
        index > previous && steps[index].length > 8,
        title + " · " + tag,
      );
      previous = index;
    }
    assert.doesNotMatch(
      steps.join(""),
      /显然|容易得[到出]|易知|由此可得/,
      title,
    );
  }
});
