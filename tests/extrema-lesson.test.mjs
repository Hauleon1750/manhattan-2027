import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeTrend, pointAt, families } from "../src/math/extrema.ts";
import { analyzeRange } from "../src/math/extrema-range.ts";
import { lesson } from "../src/models/extrema-lesson.ts";

function read(id, a, x, u = -2, v = 2) {
  const m = analyzeTrend(id, a);
  return lesson(m, pointAt(m, x), analyzeRange(m, u, v));
}

test("导数应用读数 · 区间与分界点逐行交错，精确根和并列取点完整保留", () => {
  const { values, signs, comparisons } = read("quartic", 2, Math.sqrt(2));
  assert.equal(values.roots, "−√2、0、√2");
  assert.equal(values.x, "√2");
  assert.equal(values.slope, "= 0");
  assert.equal(values.increasing, "[−√2, 0]、[√2, +∞)");
  assert.deepEqual(
    signs.map((r) => r.cells[1]),
    ["−", "0", "+", "0", "−", "0", "+"],
  );
  assert.deepEqual(
    signs.filter((r) => r.active).map((r) => r.cells),
    [["√2", "0", "极小值 = −4"]],
  );
  assert.deepEqual(
    comparisons.map((r) => r.cells[3]),
    ["最大", "最小", "最大", "最小", "最大"],
  );
  assert.equal(values.max, "= 0，x = −2、0、2");
  assert.equal(values.min, "= −4，x = −√2、√2");
});

test("导数应用读数 · 二重零点、三重零点与非驻点的极值分别说明", () => {
  const flat = read("cubic", 0, 0);
  assert.equal(flat.values.increasing, "ℝ");
  assert.equal(flat.values.decreasing, "无");
  assert.match(flat.values.roots, /二重/);
  assert.match(flat.signs[1].cells[2], /非极值驻点/);
  assert.match(flat.comparisons[1].cells[0], /驻点/);
  const triple = read("quartic", 0, 0);
  assert.match(triple.values.roots, /三重/);
  assert.match(triple.signs[1].cells[2], /极小值/);
  const corner = read("absolute", -2, 0);
  assert.equal(corner.values.slope, "不可导");
  assert.equal(corner.values.roots, "无");
  assert.equal(corner.comparisons[1].cells[0], "折点");
  assert.match(corner.values.max, /^= 1/);
});

test("导数应用读数 · 不把分数及根式驻点写成舍入后的小数", () => {
  const q = read("quadratic", 3, 1 / 3);
  assert.equal(q.values.roots, "1/3");
  assert.equal(q.values.min, "= −1/3，x = 1/3");
  const c = read("cubic", 2, -Math.sqrt(2));
  assert.equal(c.values.max, "= 4√2，x = −√2");
  assert.equal(c.values.min, "= −4√2，x = √2");
  const tiny = read("quadratic", 0.000001, 4);
  assert.equal(tiny.values.roots, "1000000");
  assert.match(tiny.values.proof, /窗外/);
  assert.equal(read("log", 3, 1 / 3).values.slope, "= 0");
  assert.match(read("exp", 0, 0.1).values.y, /^≈ /);
});

test("导数应用读数 · 空集、无界、缺失界值与恒定各有不同结论", () => {
  const empty = read("log", 2, -1, -2, 0);
  assert.equal(empty.values.scope, "∅");
  assert.match(empty.values.max, /无有效点/);
  assert.equal(empty.comparisons.length, 0);
  assert.equal(empty.signs.filter((r) => r.active).length, 0);
  const cross = read("reciprocal", -1, 0);
  assert.match(cross.values.max, /无上界/);
  assert.match(cross.values.min, /无下界/);
  assert.equal(cross.values.slope, "无定义");
  assert.equal(cross.values.increasing, "(−∞, 0)、(0, +∞)");
  const missing = read("hole", 1, 1, 3, 1);
  assert.match(missing.values.min, /趋近 2.*取不到/);
  assert.match(missing.values.reason, /排序/);
  const constant = read("reciprocal", 0, 0);
  assert.equal(constant.values.min, "= 0，所有有效点");
  assert.equal(constant.values.min, constant.values.max);
  assert.equal(constant.values.roots, "定义域内所有点");
  assert.equal(constant.values.increasing, "无");
  assert.equal(constant.values.decreasing, "无");
  assert.equal(read("log", 1, 1, 1, 1).comparisons[0].cells[3], "均取");
});

test("导数应用读数 · 所有预设中分界与观察位置同步，无浮点尾差或无效符号", () => {
  for (const id of Object.keys(families)) {
    for (const a of [
      -4, -3.999999, -0.000001, 0, 0.000001, 0.1, 1, 1.000001, 4,
    ]) {
      const m = analyzeTrend(id, a);
      for (const x of [-3.999999, 0, 0.000001, 4, ...m.cuts.map((c) => c.x)]) {
        const view = read(id, a, x, -3.999999, 3.999999);
        assert.doesNotMatch(
          JSON.stringify(view),
          /undefined|NaN|Infinity|[+−] [−+]|−0\b(?!\.)/,
        );
        assert.doesNotMatch(
          view.values.formula + " " + view.values.rule,
          /\.\d{7}/,
        );
        assert.equal(
          view.signs.filter((r) => r.active).length,
          id === "log" && x < 0 ? 0 : 1,
        );
        assert.ok(view.signs.length <= 7 && view.comparisons.length <= 5);
      }
    }
  }
});

test("导数应用读数 · 试一试按有效端点、内部缺口和并列取点提问", () => {
  const check = (...args) => read(...args).values.rangeCheck;
  assert.match(check("quartic", 2, 0), /并列/);
  assert.match(check("quadratic", 1, 0, -2, 0), /比较两端/);
  assert.match(check("log", 2, 1, -2, 2), /左端.*定义域/);
  assert.match(check("hole", 1, 1, -2, 1), /右端.*定义域/);
  assert.match(check("reciprocal", 2, 0), /缺口.*两侧/);
  assert.match(check("absolute", 0, 0), /恒定/);
});
