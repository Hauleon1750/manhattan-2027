import test from "node:test";
import assert from "node:assert/strict";
import {
  applicationsExamples,
  explain,
  formatCondition,
} from "../src/lessons/applications.ts";
import { methods } from "../src/content.ts";
import { analyzeApplication } from "../src/math/applications.ts";

test("七道教学例题可从方法库逐一载入，题目与验算结果一致", () => {
  assert.deepEqual(
    methods.filter((m) => m.model === "applications"),
    applicationsExamples,
  );
  const fixtures = applicationsExamples.map((e, i) => {
    assert.equal(e.example, String(i + 1));
    for (const tag of ["题目", "分析", "推导", "答案", "易错点"])
      assert.ok(e.steps.some((step) => step.startsWith(tag)));
    return analyzeApplication(e.id, e.a, e.sign);
  });
  assert.deepEqual(
    fixtures.map((m) => m.roots.length),
    [2, 2, 3, 1, 2, 0, 0],
  );
  assert.deepEqual(
    fixtures.map((m) => m.all.holds),
    [true, false, false, true, false, false, true],
  );
  assert.equal(fixtures[1].some.holds, true);
});
test("动态判词保留开端点、无界和临界值的语义", () => {
  const base = analyzeApplication("cubic", 2);
  assert.equal(formatCondition(base.all), "a ≥ 2");
  assert.equal(formatCondition(base.some), "a ≥ −2");
  const hole = analyzeApplication("hole", 1, ">");
  assert.equal(formatCondition(hole.all), "a ≥ 1");
  assert.match(explain(hole).min, /不取到/);
  const r = analyzeApplication("reciprocal", 0, "<");
  assert.equal(formatCondition(r.all), "没有这样的 a");
  assert.equal(formatCondition(r.some), "任意实数 a");
  assert.match(explain(r).roots, /无交点/);
  assert.match(explain(base).roots, /相切/);
  assert.match(explain(base).roots, /端点/);
  assert.ok(!explain(base).roots.includes("≈"));
});
test("近似坐标标注精度，精确读数和负号不受小数尾差影响", () => {
  const m = explain(analyzeApplication("cubic", 2.000001));
  assert.match(m.min, /0\.000001/);
  assert.ok(!m.min.includes("e-"));
  assert.match(explain(analyzeApplication("exp", -0.000001)).roots, /≈/);
  assert.match(
    explain(analyzeApplication("hole", 0.999999)).roots,
    /0\.000001/,
  );
});

test("极小交点的坐标按八位小数舍入，保留数学负号且不混用指数记号", () => {
  for (const [a, expected] of [
    [0.000001, "0.00000033"],
    [-0.000001, "−0.00000033"],
    [0.000002, "0.00000067"],
    [-0.000002, "−0.00000067"],
  ]) {
    const roots = explain(analyzeApplication("cubic", a)).roots;
    assert.equal(roots.split("；")[1], "相交 x ≈ " + expected);
    assert.doesNotMatch(roots, /[e-]/);
  }
});

test("判号表下的说明对应平移后的 f，保留开口和两支的端点", () => {
  const hole = explain(analyzeApplication("hole", 1, ">"));
  assert.equal(hole.min, "0（不取到）");
  assert.equal(hole.max, "2，x = 2");
  assert.match(hole.proof, /趋近 a − 1.*取到 a \+ 1/);
  const branches = explain(analyzeApplication("reciprocal", -0.5));
  assert.match(branches.proof, /左支.*a − 1\/2.*负无穷/);
  assert.match(branches.proof, /右支.*正无穷.*a \+ 1\/2/);
});
