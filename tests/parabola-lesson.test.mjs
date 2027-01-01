import test from "node:test";
import assert from "node:assert/strict";
import { initialParabola, solveSection } from "../src/math/parabola.ts";
import { readSection, sectionHint } from "../src/models/parabola-lesson.ts";
import { parabolaExamples, parabolaNotes } from "../src/lessons/parabola.ts";
const solve = (i) =>
  solveSection({ ...initialParabola, ...parabolaExamples[i - 1].params });
const read = (i) => readSection(solve(i));
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + " ≠ " + y);
const table = (i) => Object.fromEntries(read(i).rows);

test("抛物线综合读数 · 联立系数、焦点弦和坐标关系采用同一消元式", () => {
  const a = read(4);
  assert.equal(a.curve, "y² = 4x");
  assert.equal(a.linear, "y = x − 1");
  assert.equal(a.elimination, "x² − 6x + 1 = 0");
  assert.equal(a.basis, "Δ = 32 > 0");
  assert.equal(a.metric, "|AB| = 8");
  assert.match(a.invariant, /y₁y₂ = −4/);
  assert.match(table(4)["根的和"], /= 6/);
  assert.match(table(4)["根的积"], /= 1/);
  assert.match(table(4)["中点 M"], /\(3, 2\)/);
  assert.match(table(4)["交点 A"], /≈/);
  assert.equal(read(5).linear, "x = 1.5");
  assert.match(read(5).invariant, /最短/);
  assert.equal(read(2).curve, "x² = −6y");
  assert.match(read(2).focus, /−1\.5/);
  assert.match(read(2).directrix, /y = 1\.5/);
});
test("抛物线综合读数 · 一次和常量矛盾均无虚假判别式、韦达或相切结论", () => {
  for (const s of [
    solve(3),
    solve(9),
    solveSection({ ...solve(9).input, line: [0.5, 0, 0] }),
  ]) {
    const info = readSection(s);
    assert.doesNotMatch(info.status, /相切/);
    assert.doesNotMatch(JSON.stringify(info), /Δ\s*[=<>]|√Δ|x₁x₂ = |y₁y₂ = /);
    assert.match(info.status, s.result.degree ? /一次/ : /常量/);
    assert.match(info.basis, s.result.degree ? /A = 0.*B ≠ 0/ : /A = B = 0/);
    assert.equal(Object.fromEntries(info.rows)["根的和"], "不适用");
    assert.match(info.metric, /无弦/);
  }
  const tangent = read(6);
  assert.match(tangent.status, /相切/);
  assert.equal(tangent.basis, "Δ = 0");
  assert.equal(Object.fromEntries(tangent.rows)["交点 B"], "无第二点");
});
test("抛物线综合读数 · 竖直、中心中点、截距范围与极值条件", () => {
  assert.match(read(6).range, /n < 1/);
  assert.match(read(7).linear, /9x \+ 25y − 34 = 0/);
  assert.match(read(7).method, /中点/);
  assert.match(read(8).method, /定点/);
  assert.match(read(10).range, /n² < 34/);
  assert.match(read(10).extreme, /最大/);
  assert.match(read(11).range, /n² > 9/);
  assert.match(read(11).extreme, /不能取|取不到/);
  assert.match(table(11)["弦长"], /32\/3/);
  const center = readSection(
    solveSection({ ...solve(7).input, line: [1, 0, 0] }),
  );
  assert.match(center.method, /中心|方向不唯一/);
  assert.match(read(12).linear, /y = x \+ 2/);
});
test("抛物线综合读数 · 长系数保留精确整数与分数，近渐近线仍使用二次关系", () => {
  const s = solveSection({
    ...initialParabola,
    mode: "midpoint",
    kind: "ellipse",
    values: [99.123456, 98.765431],
    line: [0, 41.234567, -13.876543],
  });
  const info = readSection(s);
  for (const key of ["A", "B", "C"]) {
    assert.ok(
      info.exact
        .join(" ")
        .includes(String(s.result.coefficients[key]).replace("-", "−")),
    );
  }
  assert.ok(info.exact.join(" ").includes(String(s.result.delta)));
  assert.match(info.basis, /Δ.*> 0/);
  const nearAsym = readSection(
    solveSection({ ...solve(9).input, line: [0.500001, 1, 0] }),
  );
  assert.match(nearAsym.status, /2 个交点/);
  assert.match(nearAsym.basis, /Δ/);
  assert.match(nearAsym.elimination, /x²/);
});
test("抛物线综合读数 · 无效曲线、坐标边界和无解状态不残留上次结果", () => {
  const cases = [
    { ...initialParabola, values: [0, 0] },
    { ...solve(8).input, values: [0, 0] },
    { ...solve(7).input, values: [1, 2] },
    { ...solve(7).input, values: [0, 2] },
    { ...solve(7).input, values: [2, 0] },
    { ...solve(11).input, values: [0, 0] },
    { ...solve(11).input, values: [0, 1] },
    { ...solve(11).input, values: [1, 0] },
    { ...solve(11).input, line: [0, 1, 0] },
    { ...initialParabola, values: [0.000001, -0.000001] },
    {
      ...solve(9).input,
      values: [100, 0.000001],
      line: [-99.111111, 99.999999, 0],
    },
  ];
  for (const input of cases) {
    const s = solveSection(input),
      info = readSection(s);
    assert.equal(info.rows.length, read(1).rows.length);
    assert.equal(info.proof.length, 3);
    assert.doesNotMatch(JSON.stringify(info), /NaN|undefined|Infinity/);
    if (!s.result) {
      assert.match(info.status, /退化|无效/);
      assert.doesNotMatch(info.elimination, /²/);
      if (s.shape.status === "swapped")
        assert.match(sectionHint(s, false), /a ≥ b > 0.*圆/);
      assert.equal(info.metric, "未联立");
      assert.match(info.precision, /暂不判断交点个数/);
      for (const [name, value] of info.rows.slice(3))
        assert.equal(value, "不适用", name);
    }
  }
});
test("抛物线综合读数 · 未联立与联立后无实交点分别标注", () => {
  // p = 0 时等距轨迹为 x 轴，x = 1、y = 0、y = 1 与它的交点数各不相同。
  const free = { ...initialParabola, mode: "free" };
  for (const [vertical, n] of [
    [true, 1],
    [false, 0],
    [false, 1],
  ]) {
    const s = solveSection({
      ...free,
      values: [0, 1],
      vertical,
      line: [0, n, 0],
    });
    assert.equal(s.result, null);
    const info = readSection(s);
    assert.match(info.proof[0], /退化为直线/);
    assert.doesNotMatch(JSON.stringify(info), /无交点|无弦|无第二点/);
    const rows = Object.fromEntries(info.rows);
    assert.equal(rows["交点 A"], "不适用");
    assert.equal(rows["交点 B"], "不适用");
  }
  const empty = readSection(solveSection({ ...free, line: [1, 2, 0] }));
  assert.match(empty.status, /无实交点/);
  assert.equal(empty.metric, "无弦");
  assert.equal(Object.fromEntries(empty.rows)["交点 A"], "无");
});
test("抛物线综合读数 · 十二题条件、推导和答案逐项核对", () => {
  assert.equal(parabolaExamples.length, 12);
  parabolaExamples.forEach(({ title, model, example, steps }, i) => {
    assert.ok(title.length >= 6);
    assert.equal(model, "parabola");
    assert.equal(example, String(i + 1));
    for (const word of ["题目", "分析", "推导一", "推导二", "答案", "易错点"])
      assert.ok(steps.some((s) => s.startsWith(word)));
    assert.doesNotMatch(steps.join(""), /显然|易知|由此可得/);
  });
  assert.doesNotMatch(parabolaNotes.flat().join(""), /显然|易知|由此可得/);
  near(solve(1).probe.distance, 4);
  near(solve(1).result.chord, 8);
  near(solve(2).probe.focus.y, -1.5);
  near(solve(2).result.chord, 6);
  assert.equal(solve(3).result.degree, 1);
  near(solve(3).result.points[0].x, -4);
  near(solve(4).result.chord, 8);
  near(solve(4).focal.product.value, -4);
  assert.equal(solve(5).focal.attainsMinimum, true);
  near(solve(5).result.chord, 6);
  assert.equal(solve(6).result.type, "touch");
  near(solve(6).result.points[0].x, 1);
  near(solve(7).result.mid.x, 1);
  near(solve(7).result.mid.y, 1);
  near(solve(8).anchor.x, 3);
  near(solve(8).anchor.y, 2);
  assert.equal(solve(8).result.type, "two");
  assert.equal(solve(9).result.degree, 1);
  near(solve(9).result.points[0].x, -2);
  near(solve(10).result.chord, 30 / Math.sqrt(17));
  near(solve(10).family.threshold.value, 34);
  near(solve(11).result.chord, 32 / 3);
  near(solve(12).result.product.value, -8);
  const { x, y } = solve(12).result.mid;
  near(y, (x * x) / 2 + 2);
});
test("抛物线综合读数 · 舍入到九位后看似重合的极近交点仍分开列示", () => {
  const s = solveSection({
    ...initialParabola,
    mode: "fixed",
    values: [99.941522, 1],
    line: [1.522507, 21.557449, 65.642734],
  });
  assert.equal(s.result.type, "two");
  const [a, b] = s.result.points;
  assert.equal(a.x.toPrecision(9), b.x.toPrecision(9));
  assert.equal(a.y.toPrecision(9), b.y.toPrecision(9));
  const info = readSection(s),
    rows = Object.fromEntries(info.rows);
  assert.match(info.precision, /极近/);
  assert.match(rows["交点 A"], /21\.55744898/);
  assert.equal(rows["交点 B"], "(21.557449, 65.642734)");
  assert.ok(info.exact.some((row) => row.startsWith("点 A")));
  assert.match(info.metric, /10⁻⁸/);
});
test("抛物线综合读数 · 近轴远交点的巨大弦长用科学记数法，保留精确平方", () => {
  const s = solveSection({
    ...initialParabola,
    mode: "free",
    line: [0.000001, 0, 0],
  });
  const info = readSection(s);
  assert.equal(s.result.type, "two");
  assert.match(info.metric, /4×10¹²/);
  assert.ok(info.exact.includes("|AB|² = " + s.result.chordSquared.num));
});
test("抛物线综合读数 · 定点横坐标为零时截距恒定，并辨认竖直方向", () => {
  for (const k of [0, 1, 2, -3.125]) {
    const s = solveSection({ ...solve(12).input, line: [k, 0, 2] });
    const info = readSection(s);
    assert.match(info.method, /h = 0/);
    assert.match(info.method, /n 恒为 j/);
    assert.equal(s.line.yIntercept.value, 2);
  }
  assert.match(read(8).method, /n = j − kh/);
  const vertical = readSection(
    solveSection({ ...solve(12).input, vertical: true }),
  );
  assert.match(vertical.method, /x = h/);
  assert.doesNotMatch(vertical.method, /n = j/);
});
test("抛物线综合读数 · 过焦点沿轴时重合，平移后才是严格平行", () => {
  for (const opening of ["right", "left", "up", "down"]) {
    const spec = {
      ...initialParabola,
      opening,
      vertical: opening === "up" || opening === "down",
      line: [0, 0, 0],
    };
    const axis = readSection(solveSection(spec));
    assert.match(axis.invariant, /重合/);
    assert.match(axis.method, /重合/);
    assert.doesNotMatch(axis.invariant + axis.method + axis.range, /平行/);
    const parallel = readSection(
      solveSection({ ...spec, mode: "free", line: [0, 1, 0] }),
    );
    assert.match(parallel.extreme, /平行/);
  }
});
test("抛物线综合读数 · 提示随交点与可拖动点变化，无虚假焦点或自动方向操作", () => {
  const hint = (i) => sectionHint(solve(i), !solve(i).automatic);
  assert.match(hint(4), /拖 F/);
  assert.doesNotMatch(hint(6), /拖 F/);
  assert.match(hint(6), /切点/);
  assert.match(hint(9), /一次/);
  assert.doesNotMatch(hint(9), /A、B/);
  assert.match(hint(7), /拖 M/);
  assert.doesNotMatch(hint(7), /拖 K/);
  assert.match(hint(8), /拖 T/);
  assert.match(hint(8), /拖 K/);
  const no = solveSection({ ...solve(9).input, line: [0.5, 0, 0] });
  assert.match(sectionHint(no, true), /无交点/);
});
