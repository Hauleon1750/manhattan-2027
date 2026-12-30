import test from "node:test";
import assert from "node:assert/strict";
import { initialLines, solveLines, lineModes } from "../src/math/lines.ts";
import {
  readLines,
  decimal,
  standardCircle,
} from "../src/models/lines-lesson.ts";
import { linesExamples } from "../src/lessons/lines.ts";
import { circleAt } from "../src/math/analytic.ts";
import { v } from "../src/math/vectors.ts";
function read(mode = "lineCircle", params = {}) {
  return readLines(solveLines(mode, { ...initialLines, ...params }));
}
test("直线与圆读数 · 五种方程与竖直、过原点、水平等特殊情形", () => {
  const values = (ab) =>
    read("lineCircle", { ab }).formulas.map((row) => row[1]);
  const regular = values([-2, 4, 4, 1]);
  assert.match(regular[0], /−1\/2.*153\.43/);
  assert.match(regular[1], /y − 4 = −\(1\/2\)\(x \+ 2\)/);
  assert.equal(regular[2], "y = −(1/2)x + 3");
  assert.equal(regular[3], "(y − 4)/(−3) = (x + 2)/6");
  assert.equal(regular[4], "x/6 + y/3 = 1");
  assert.equal(regular[5], "x + 2y − 6 = 0");
  const vertical = values([-2, 2, -2, -4]);
  assert.match(vertical[0], /斜率不存在.*90°/);
  assert.match(vertical[1], /x = −2/);
  assert.match(vertical[3], /横坐标相同/);
  assert.match(values([2, 2, 3, 3])[4], /原点/);
  assert.match(values([-2, -2, 2, -2])[3], /纵坐标相同/);
  assert.equal(values([-2, -2, 2, -2])[2], "y = −2");
  assert.match(values([0, 0, 0, 0])[5], /重合/);
});
test("直线与圆读数 · 极小有理数、负号配方、一般式与半径平方都保持精确", () => {
  assert.equal(decimal(-1n, 12), "−0.000000000001");
  assert.equal(decimal(12500000n, 6), "12.5");
  const c = circleAt(v(-1, 2), 0.000000000001);
  assert.equal(standardCircle(c), "(x + 1)² + (y − 2)² = 0.000000000001");
  const info = read("lineCircle", { c: [2, 1, 25] });
  assert.equal(info.formulas.at(-1)[1], "x² + y² − 4x − 2y − 20 = 0");
  assert.match(read("lineCircle", { c: [2, 1, -1] }).status, /无实圆/);
});
test("直线与圆读数 · 两圆只有相交时才有公共弦中点，相切仅保留切点", () => {
  const at = (x) => read("circles", { c: [0, 0, 25], d: [x, 0, 9] });
  const cut = at(4);
  assert.equal(cut.foot, "≈ (4, 0)");
  assert.equal(cut.measure, "公共弦长 ≈ 6");
  for (const x of [2, 8]) {
    const t = at(x);
    assert.equal(t.x, "≈ (5, 0)");
    assert.equal(t.y, "—");
    assert.equal(t.foot, "—");
    assert.equal(t.measure, "公共弦长 —");
    assert.equal(t.formulas.at(-1)[0], "切点处公切线");
  }
  for (const x of [0, 1, 9]) assert.equal(at(x).foot, "—");
  const line = read("lineCircle", { ab: [-4, 3, 4, 3], c: [0, 0, 9] });
  assert.equal(line.foot, line.x);
  assert.equal(line.foot, "≈ (0, 3)");
});
test("直线与圆读数 · 外点切线中竖直与非竖直方程均可精确代入验证", () => {
  const info = read("tangent", { ab: [3, 4, 0, 0], c: [0, 0, 9] });
  const lines = info.formulas.map((r) => r[1]);
  assert.ok(lines.includes("x − 3 = 0"));
  assert.ok(lines.includes("7x − 24y + 75 = 0"));
  const irrational = read("tangent", { ab: [4, 4, 0, 0], c: [0, 0, 9] });
  assert.ok(irrational.formulas.some((r) => r[1].includes("≈")));
  assert.match(
    read("tangent", { ab: [0, 0, 0, 0], c: [0, 0, 9] }).status,
    /圆内/,
  );
});
test("直线与圆读数 · 所有例题含题目、分析、推导、答案和易错点，参数可直接复现", () => {
  const expected = [
    "intersect",
    "perpendicular",
    "parallel",
    "secant",
    "outside",
    "secant",
    "internal",
    "empty",
  ];
  assert.equal(linesExamples.length, expected.length);
  linesExamples.forEach((item, i) => {
    const { model, example, mode, values, steps } = item;
    assert.equal(model, "lines");
    assert.equal(example, String(i + 1));
    assert.equal(
      solveLines(mode, { ...initialLines, ...values }).result.kind,
      expected[i],
    );
    for (const word of ["题目", "分析", "推导", "答案", "易错点"])
      assert.ok(
        steps.some((s) => s.startsWith(word)),
        word,
      );
    assert.doesNotMatch(steps.join(""), /显然|易知|由此可得/);
  });
});
test("直线与圆读数 · 模式边界和坐标极值不出现伪方程、失效数值或缺失步骤", () => {
  for (const mode of lineModes)
    for (const values of [
      { ab: [0, 0, 0, 0], mn: [0, 0, 0, 0], c: [0, 0, 0], d: [0, 0, 0] },
      {
        ab: [99.123456, -99.999999, 99.123457, -99.999998],
        c: [-99.999999, 99.999998, -1e-12],
      },
      {
        ab: [100, 100, -100, -99.999999],
        mn: [100, 100, -100, -99.999999],
        c: [100, 100, 1e-12],
        d: [100, 100, 1e-12],
      },
      { ab: [0, 0, 100, 1e-6], c: [0, 1, 1], d: [0, 0, 1] },
    ]) {
      const info = read(mode, values);
      assert.equal(info.formulas.length, 9);
      assert.equal(info.proof.length, 3);
      assert.doesNotMatch(
        JSON.stringify(info),
        /Infinity|NaN|undefined|[" ]-0\b|\/0(?: |")/,
      );
    }
});

test("接近相切时，弦长很小但大于零，仍应区分两个交点的坐标", () => {
  const s = read("lineCircle", {
    ab: [99.1, 99, 99.099999, -100],
    c: [99, 99, 0.01],
  });
  assert.equal(s.status, "相交 · 2 个交点");
  assert.notEqual(s.x, s.y);
  assert.ok([s.x, s.y].includes("≈ (99.1, 99)"));
  assert.match(s.x + s.y, /98\.99999999/);
});
