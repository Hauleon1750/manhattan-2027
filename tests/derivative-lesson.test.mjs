import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDerivative, presets } from "../src/math/derivative.ts";
import { lesson, compareSides } from "../src/models/derivative-lesson.ts";
const read = (...args) => lesson(analyzeDerivative(...args));

test("导数读数 · 点斜式化简保留负号、常数项与水平切线", () => {
  assert.equal(read("square", 1, 1).equation, "y = 2x − 1");
  assert.equal(read("linear", -1, 1).equation, "y = 2x + 1");
  assert.equal(read("cube", -1, 1).equation, "y = 3x + 2");
  assert.equal(read("cube", 0, 1).equation, "y = 0");
  assert.equal(read("absolute", -2, 2).equation, "y = −x");
  assert.equal(read("reciprocal", -3, 0.5).equation, "y = −x/9 − 2/3");
  assert.equal(
    read("reciprocal", -3.999999, 1).equation,
    "y = (−7.999998 − x)/(−3.999999)²",
  );
  assert.equal(read("log", 1, -1).equation, "y = x − 1");
  assert.equal(read("sin", 0, 0).equation, "y = x");
  assert.equal(read("exp", 0, 0.5).equation, "y = x + 1");
});
test("导数读数 · 未舍入的解析表达式和数值近似分别标记", () => {
  const m = read("sin", -1, 0.1);
  assert.equal(m.equation, "y = cos(−1)(x + 1) + sin(−1)");
  assert.match(m.derivative, /^≈ /);
  assert.match(m.secant, /^≈ /);
  assert.equal(read("exp", 2, 0).equation, "y = e²(x − 2) + e²");
  assert.equal(read("log", 0.3, 0.3).equation, "y = (x − 0.3)/0.3 + ln(0.3)");
  assert.equal(read("log", 0.3, 0.3).derivative, "= 10/3");
  const tiny = read("cube", 0, 0.000001);
  assert.equal(tiny.delta, "= 0.000000000000000001");
  assert.equal(tiny.secant, "= 0.000000000001");
  assert.match(tiny.briefSecant, /^≈ /);
  assert.equal(tiny.derivative, "= 0");
});
test("导数读数 · 缺失的点、零增量和左右极限不等分别解释", () => {
  const h0 = read("square", 1, 0);
  assert.equal(h0.secant, "无定义");
  assert.equal(h0.derivative, "= 2");
  assert.match(h0.reason, /重合/);
  const corner = read("absolute", 0, 0);
  assert.match(corner.reason, /左导数.*−1.*右导数.*1/);
  assert.equal(corner.derivative, "不可导");
  assert.doesNotMatch(corner.equation, /y =/);
  assert.equal(read("log", 0, 1).derivative, "无定义");
  assert.match(read("log", 1, -1).reason, /Q/);
  assert.match(read("reciprocal", -1, 2).reason, /断点/);
});
test("导数读数 · 对照表保留两个方向的符号，绝不越过定义域边界取极限", () => {
  for (const { left, right } of compareSides("absolute", 0)) {
    assert.equal(left, "= −1");
    assert.equal(right, "= 1");
  }
  for (const id of ["log", "reciprocal"]) {
    const rows = compareSides(id, 0.000001);
    assert.ok(rows.every((r) => r.left === "—" && r.right !== "—"));
  }
  assert.ok(
    compareSides("log", 0).every((r) => r.left === "—" && r.right === "—"),
  );
});
test("导数读数 · 极值与微小非零分量不泄露计算异常或负零", () => {
  for (const id of Object.keys(presets))
    for (const x of [
      -4, -3.999999, -0.000001, 0, 0.000001, 0.123457, 3.999999, 4,
    ]) {
      for (const h of [-8, -x, -0.000001, 0, 0.000001, 8]) {
        const result = read(id, x, h);
        for (const s of Object.values(result))
          assert.doesNotMatch(s, /NaN|Infinity|undefined|null|^= −0$/);
        if (result.derivative.startsWith("≈ "))
          assert.notEqual(result.derivative, "≈ 0");
      }
    }
});
