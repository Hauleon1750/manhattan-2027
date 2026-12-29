import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTerm } from "../src/math/sequences.ts";
import { methods, study, sumLimit } from "../src/math/sums.ts";
import { proof, frameAt, frameForTerm } from "../src/models/sums-steps.ts";
const build = (m, x, y, n) =>
  proof(study(m, parseTerm(String(x)), parseTerm(String(y)), n));
const frames = (p) => p.steps.map((_, i) => frameAt(p, i));
const group = (frame, row) =>
  frame.cells.filter((c) => c.row === row).map((c) => [c.column, c.label]);

test("裂项相消在消项之前逐对高亮，消项后只剩首尾，单项无假配对", () => {
  const p = build("telescope", 6, 0, 5),
    all = frames(p);
  // “加”“减” describe the operation. U may itself be negative or zero.
  for (const c of [-6, 0, 6]) {
    const q = build("telescope", c, "-3/2", 4);
    assert.deepEqual(q.labels, ["加项", "减项", "保留"]);
    assert.doesNotMatch(
      q.steps.map((s) => s.title + s.detail).join(""),
      /正项|负项|一正一负/,
    );
  }
  const split = all.find((f) => f.phase === "split"),
    aligned = all.find((f) => f.phase === "align");
  assert.deepEqual(group(split, 1).slice(0, 2), [
    [1, "−U₂"],
    [2, "−U₃"],
  ]);
  assert.deepEqual(group(aligned, 1).slice(0, 2), [
    [2, "−U₂"],
    [3, "−U₃"],
  ]);
  const focus = all.filter((f) => f.phase === "focus");
  assert.equal(focus.length, 4);
  for (const [i, f] of focus.entries()) {
    const pair = f.cells.filter((c) => c.tone === "hot");
    assert.equal(pair.length, 2);
    assert.equal(pair[0].column, i + 2);
    assert.equal(pair[1].column, i + 2);
    assert.equal(pair[1].label, "−" + pair[0].label);
    const after = all[all.indexOf(f) + 1];
    assert.equal(after.phase, "cancel");
    assert.equal(
      after.cells.filter((c) => c.tone === "crossed").length,
      2 * (i + 1),
    );
  }
  assert.deepEqual(group(all.at(-1), 2), [
    [1, "U₁"],
    [2, "0"],
    [3, "0"],
    [4, "0"],
    [5, "0"],
    [6, "−U₆"],
  ]);
  assert.ok(
    !frames(build("telescope", 5, -3, 1)).some((f) => f.phase === "cancel"),
  );
});

test("错位相减让 qS 整行右移一列，幂次对齐后逐列相减，末项带负号", () => {
  const p = build("shift", 1, 2, 4),
    all = frames(p);
  const before = all.find((f) => f.phase === "split"),
    after = all.find((f) => f.phase === "align");
  assert.deepEqual(
    group(before, 1).map(([j, s]) => [j + 1, s]),
    group(after, 1),
  );
  assert.deepEqual(group(after, 0), [
    [1, "X₀"],
    [2, "2X₁"],
    [3, "3X₂"],
    [4, "4X₃"],
  ]);
  assert.deepEqual(group(after, 1), [
    [2, "X₁"],
    [3, "2X₂"],
    [4, "3X₃"],
    [5, "4X₄"],
  ]);
  const columns = all.filter((f) => f.phase === "focus");
  assert.equal(columns.length, 5);
  columns.forEach((f, i) => assert.equal(group(f, 2).length, i + 1));
  assert.deepEqual(group(all.at(-1), 2), [
    [1, "X₀"],
    [2, "X₁"],
    [3, "X₂"],
    [4, "X₃"],
    [5, "−4X₄"],
  ]);
  const one = build("shift", 2, 1, 4)
    .steps.map((s) => s.detail)
    .join(" ");
  assert.match(one, /不能除|不能再除/);
  assert.match(one, /20/);
  const zero = build("shift", 3, 0, 4)
    .steps.map((s) => s.detail)
    .join(" ");
  assert.doesNotMatch(zero, /0⁰|0\^0/);
});

test("倒序相加的活跃列分别指向首尾，奇数项的中心仍计两次", () => {
  const all = frames(build("reverse", -2, 3, 5));
  const pairing = all.filter((f) => f.phase === "focus");
  assert.equal(pairing.length, 5);
  pairing.forEach((f, i) => {
    assert.equal(f.at, i + 1);
    assert.equal(f.pair, 5 - i);
    assert.equal(group(f, 2).length, i + 1);
    assert.equal(f.cells.filter((c) => c.tone === "hot").length, 2);
  });
  assert.match(pairing[2].detail, /中间|两次/);
});

test("累加与累乘对应的中间因子跨相邻列消去，不能越过无定义的原式", () => {
  for (const mode of ["add", "multiply"]) {
    const p = build(mode, 0, 2, 6),
      groups = frames(p).filter((f) => f.phase === "focus");
    assert.equal(groups.length, 4);
    for (const f of groups) {
      const active = f.cells
        .filter((c) => c.tone === "hot")
        .sort((a, b) => a.row - b.row);
      assert.equal(active.length, 2);
      assert.equal(active[0].column + 1, active[1].column);
      assert.equal(active[1].label.replace("−", ""), active[0].label);
    }
    assert.equal(
      frames(p)
        .at(-1)
        .cells.filter((c) => c.tone === "crossed").length,
      8,
    );
  }
  const invalid = build("multiply", 3, -3, 5);
  assert.equal(invalid.steps.length, 1);
  assert.equal(invalid.steps[0].phase, "invalid");
  assert.match(invalid.steps[0].detail, /第 4 项|a₄/);
  assert.deepEqual(frameAt(invalid, 0).cells, []);
});

test("已知和、构造新数列与分组求和为特殊参数保留独立推导", () => {
  const explain = (m, x, y, n = 4) =>
    build(m, x, y, n)
      .steps.map((s) => s.detail)
      .join(" ");
  assert.match(explain("recover", 2, 5), /n = 1|首项/);
  assert.match(explain("recover", 2, 5), /n ≥ 2/);
  assert.match(explain("recover", 2, 0), /合并|统一/);
  assert.match(explain("construct", 4, "1/2"), /零列|全零/);
  assert.match(explain("construct", 1, 1), /等差/);
  assert.match(explain("construct", 1, 0), /第二项/);
  assert.match(explain("group", 2, 1), /逐项|每项|每一项/);
  for (const m of ["add", "multiply", "construct", "recover"])
    assert.match(explain(m, 2, 3, 1), /首项|第一项/);
});

test("逐项定位可逆，帧索引和公式不依赖绘制尺寸，长分数不污染定义", () => {
  for (const m of methods)
    for (const n of [1, 2, 5, sumLimit]) {
      const p = build(m, "-99999999/1000000", "-1/999983", n);
      for (let k = 1; k <= n; k++) {
        const i = frameForTerm(p, k);
        assert.ok(i >= 0 && i < p.steps.length);
        const f = frameAt(p, i);
        assert.equal(f.at, k, m + " 第 " + k + " 项");
      }
      for (const f of frames(p)) {
        assert.ok(f.at >= 1 && f.at <= n);
        assert.doesNotMatch(
          [f.title, f.equation, f.detail].join(""),
          /undefined|NaN|Infinity|显然|易知|由此可得/,
        );
        assert.ok(f.detail.length > 6 && f.equation.length > 1);
        for (const c of f.cells)
          assert.ok(c.column >= 1 && c.column <= p.width);
      }
      assert.equal(p.steps.at(-1).phase, "answer");
    }
});
