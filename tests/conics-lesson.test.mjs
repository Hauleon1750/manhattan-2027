import test from "node:test";
import assert from "node:assert/strict";
import { solveConic } from "../src/math/conics.ts";
import { readConic } from "../src/models/conics-lesson.ts";
import { conicsNotes, conicsExamples } from "../src/lessons/conics.ts";
const ex = (id) => {
  const { kind, axis, values, branch } = conicsExamples[id - 1];
  return solveConic(kind, axis, values, branch);
};
const read = (id) => readConic(ex(id));
const rows = (id) => Object.fromEntries(read(id).formulas);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + " ≠ " + y);

test("椭圆双曲线读数 · 纵向方程、焦距、轴名与准线保持配对", () => {
  assert.equal(read(2).equation, "y²/100 + x²/64 = 1");
  assert.equal(rows(2)["焦距"], "2c = 12");
  assert.equal(rows(2)["离心率"], "e = 3/5");
  assert.match(rows(2)["准线"], /^y = ±50\/3/);
  assert.match(rows(2)["长轴"], /2a = 20/);
  assert.equal(read(5).equation, "y²/9 − x²/16 = 1");
  assert.equal(rows(5)["渐近线"], "y = ±(3/4)x");
  assert.match(rows(5)["实轴"], /2a = 6/);
  assert.match(rows(5)["虚轴"], /2b = 8/);
  assert.equal(rows(5)["焦距"], "2c = 10");
  assert.equal(rows(5)["离心率"], "e = 5/3");
});
test("椭圆双曲线读数 · 距离差、作图参数和焦点三角形根据分支联动", () => {
  assert.equal(read(3).invariant, "PF₁ + PF₂ = 10");
  assert.equal(read(4).invariant, "|PF₁ − PF₂| = 6");
  assert.match(read(4).proof[1], /PF₁ − PF₂ = 6/);
  assert.match(read(5).proof[1], /PF₂ − PF₁ = 6/);
  assert.match(rows(4)["坐标生成"], /x = 3√/);
  assert.match(rows(5)["坐标生成"], /y = −3√/);
  assert.match(rows(3)["准线验证"], /PF₂\/PH/);
  assert.match(rows(5)["准线验证"], /PF₁\/PH/);
  assert.match(rows(1)["三角形面积"], /12/);
  assert.match(rows(1)["三角形周长"], /18/);
  assert.match(rows(6)["焦点夹角"], /共线/);
});
test("椭圆双曲线读数 · 不把接近 1 的离心率读成 1，精确半轴平方不截断", () => {
  for (const kind of ["ellipse", "hyperbola"]) {
    const s = readConic(solveConic(kind, "x", [100, 0.000001, 0]));
    assert.match(s.equation, /0\.000000000001/);
    assert.equal(s.eShort, kind === "ellipse" ? "e < 1" : "e > 1");
    assert.match(Object.fromEntries(s.formulas)["离心率"], /≈ 5×10⁻¹⁷/);
    assert.match(s.d2, /≈ 5×10⁻¹⁵/);
  }
  const square = readConic(
    solveConic("ellipse", "y", [99.123456, 99.123455, 0]),
  );
  assert.match(square.relation, /0\.000198246911/);
});
test("椭圆双曲线读数 · 圆极限、退化与错误输入不保留虚假标准式和准线", () => {
  const circle = readConic(solveConic("ellipse", "x", [8, 8, 60]));
  assert.match(circle.status, /圆/);
  assert.equal(circle.eShort, "e = 0");
  assert.match(Object.fromEntries(circle.formulas)["准线"], /没有有限准线/);
  for (const [kind, a, b, text] of [
    ["ellipse", 0, 0, "原点"],
    ["ellipse", 3, 0, "线段"],
    ["ellipse", 2, 5, "a < b"],
    ["hyperbola", 3, 0, "射线"],
    ["hyperbola", 0, 3, "垂直平分线"],
    ["hyperbola", 0, 0, "全平面"],
  ]) {
    const info = readConic(solveConic(kind, "y", [a, b, 1]));
    assert.ok((info.status + info.proof.join("")).includes(text));
    assert.doesNotMatch(info.equation, /²\//);
    assert.equal(info.formulas.length, circle.formulas.length);
    assert.equal(info.proof.length, 3);
    assert.doesNotMatch(JSON.stringify(info), /Infinity|NaN|undefined/);
  }
});
test("椭圆双曲线读数 · 全部八题逐题独立代回题意，步骤完整且可载入", () => {
  assert.equal(conicsExamples.length, 8);
  conicsExamples.forEach(({ model, example, steps }, i) => {
    assert.equal(model, "conics");
    assert.equal(example, String(i + 1));
    for (const name of ["题目", "分析", "推导一", "推导二", "答案", "易错点"])
      assert.ok(steps.some((s) => s.startsWith(name)));
    assert.doesNotMatch(steps.join(""), /显然|易知|由此可得/);
  });
  assert.doesNotMatch(conicsNotes.flat().join(""), /显然|易知|由此可得/);
  near(ex(1).point.triangle.area, 12);
  near(Math.cos((ex(1).point.triangle.angle * Math.PI) / 180), -7 / 25);
  near(ex(2).shape.directrix, 50 / 3);
  near(ex(3).point.d2, 3);
  near(ex(3).point.directrixDistance, 15 / 4);
  near(ex(4).point.d1, 37 / 4);
  near(ex(4).point.d2, 13 / 4);
  near(ex(4).point.triangle.area, 15);
  near(ex(5).point.p.x, 3);
  near(ex(5).point.p.y, -15 / 4);
  near((ex(6).shape.foci[1].x * 8) / Math.hypot(6, 8), 8);
  const { x, y } = ex(7).point.p;
  near((x * x) / 25 + (y * y) / 9, 1);
  near((x * x) / 5.76 - (y * y) / 10.24, 1);
  near(ex(7).shape.c, 4);
  assert.equal(ex(8).shape.status, "rays");
});
