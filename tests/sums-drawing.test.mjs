import { test } from "node:test";
import assert from "node:assert/strict";
import { methods, study } from "../src/math/sums.ts";
import { parseTerm } from "../src/math/sequences.ts";
import { proof } from "../src/models/sums-steps.ts";
import { sumFrame, sumDiagram, pickTerm } from "../src/draw/sums.ts";

const build = (m, x, y, n) => {
  const s = study(m, parseTerm(String(x)), parseTerm(String(y)), n);
  const p = proof(s);
  const draw = (index, w = 315, h = 214) => {
    const f = sumFrame(w, h, s, p, index);
    return { f, svg: sumDiagram(f, s, p) };
  };
  return { s, p, draw };
};
const tags = (s, pattern) => [...s.matchAll(pattern)].map((a) => a[0]);
const attr = (s, k) => Number(s.match(new RegExp(" " + k + '="([^"]+)"'))[1]);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " 应等于 " + b);

test("错位动画移动的是整行字符，平移距离恰为一列，列头和上行不动", () => {
  const { p, draw } = build("shift", 1, 2, 4);
  const split = draw(p.steps.findIndex((s) => s.phase === "split"));
  const aligned = draw(p.steps.findIndex((s) => s.phase === "align"));
  const cells = (chart, row) =>
    tags(chart.svg, /<g data-cell="[^"]+"[^>]+>/g).filter(
      (t) => attr(t, "data-row") === row,
    );
  for (const r of [0, 1]) {
    const left = cells(split, r),
      right = cells(aligned, r);
    assert.equal(left.length, 4);
    assert.equal(right.length, 4);
    for (const [i, a] of left.entries()) {
      close(attr(right[i], "data-x") - attr(a, "data-x"), r * aligned.f.pitch);
      close(attr(right[i], "data-y"), attr(a, "data-y"));
    }
  }
  assert.match(aligned.svg, /class="sum-shift"/);
});

test("相消动画先出现两个强调格，再同时划掉两格，保留公式原字", () => {
  const { p, draw } = build("telescope", 6, 0, 5);
  const i = p.steps.findIndex((s) => s.phase === "focus");
  const before = draw(i),
    after = draw(i + 1);
  assert.equal(tags(before.svg, /data-tone="hot"/g).length, 2);
  assert.equal(tags(before.svg, /class="sum-cross"/g).length, 0);
  assert.equal(tags(after.svg, /class="sum-cross"/g).length, 2);
  assert.match(after.svg, />U₂<\/text>/);
  assert.match(after.svg, />−U₂<\/text>/);
});

test("项值散点图保留负值与正整数下标，反投影和横拖选取恢复原项", () => {
  const { p, draw } = build("reverse", -2, 3, 5);
  const { f, svg } = draw(
    p.steps.findIndex((s) => s.phase === "focus" && s.at === 2),
  );
  const dots = tags(svg, /<circle class="sum-point" [^>]+>/g);
  assert.equal(dots.length, 5);
  dots.forEach((t, i) => {
    close((f.zero - attr(t, "cy")) / f.scale, [-2, 1, 4, 7, 10][i]);
    assert.equal(pickTerm(f, attr(t, "cx")), i + 1);
  });
  assert.equal(pickTerm(f, -10), 1);
  assert.equal(pickTerm(f, 700), 5);
  assert.match(svg, /data-index="2" data-point="active"/);
  assert.match(svg, /data-index="4" data-point="pair"/);
  assert.doesNotMatch(svg, /<polyline/);
});

test("最窄公式窗始终容纳当前成对操作，所有符号和点不越界", () => {
  for (const mode of methods) {
    const { p, draw } = build(mode, "-99999999/1000000", "-1/999983", 16);
    for (const [i, step] of p.steps.entries()) {
      const { f, svg } = draw(i, 260, 144);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      assert.ok(f.first <= step.column && f.last >= step.column);
      assert.ok(f.first >= 1 && f.last <= p.width);
      const wanted = f.cells.filter((c) => c.tone === "hot").length;
      if (step.phase === "focus")
        assert.equal(tags(svg, /data-tone="hot"/g).length, wanted);
      for (const t of tags(svg, /<text [^>]+>/g)) {
        assert.ok(attr(t, "x") > 0 && attr(t, "x") < 260);
        assert.ok(attr(t, "y") > 0 && attr(t, "y") < 144);
      }
    }
  }
});

test("无定义时不遗留上一个公式或项值点，单项零值仍能定位", () => {
  const bad = build("telescope", 1, -3, 6).draw(0).svg;
  assert.match(bad, /无定义/);
  assert.doesNotMatch(bad, /data-cell|sum-point|NaN/);
  const ok = build("multiply", 0, -1, 1).draw(0);
  assert.equal(tags(ok.svg, /class="sum-point"/g).length, 1);
  assert.equal(pickTerm(ok.f, 20), 1);
});

test("同号系数改变项值时，纵轴按整刻度缩放，图中点位反映实际变化", () => {
  const a = build("shift", 1, 2, 4).draw(0, 260, 144);
  const b = build("shift", "1.25", 2, 4).draw(0, 260, 144);
  const end = ({ svg }) =>
    attr(tags(svg, /<circle class="sum-point" [^>]+>/g).at(-1), "cy");
  // The fourth term grows from 32 to 40, both plotted against 50.
  assert.ok(end(a) > end(b));
  for (const chart of [a, b]) {
    assert.match(chart.svg, />50<\/text>/);
    close(chart.f.zero - chart.f.top, 50 * chart.f.scale);
  }
  for (const [m, x, y] of [
    ["shift", -100, -100],
    ["shift", "1/1000000", "-1/1000000"],
    ["reverse", -2, 3],
    ["group", 0, 0],
  ]) {
    const { s, draw } = build(m, x, y, 16);
    const { f, svg } = draw(0, 260, 144);
    assert.ok(Number.isFinite(f.scale) && f.scale > 0);
    const dots = tags(svg, /<circle class="sum-point" [^>]+>/g);
    assert.equal(dots.length, 16);
    for (const [i, t] of dots.entries()) {
      const py = attr(t, "cy");
      assert.ok(py >= f.top - 1e-10 && py <= f.bottom + 1e-10);
      close(py, f.zero - f.scale * s.rows[i].term.value);
    }
  }
});
