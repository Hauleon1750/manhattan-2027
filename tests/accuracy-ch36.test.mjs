import test from "node:test";
import assert from "node:assert/strict";
import { analyzeApplication } from "../src/math/applications.ts";
import { applicationFrame, applicationPlot } from "../src/draw/applications.ts";
import { parseTerm, sequence } from "../src/math/sequences.ts";
import { study } from "../src/math/sums.ts";
import {
  lesson,
  readValue,
  reverseLesson,
} from "../src/models/sequences-lesson.ts";
import { proof } from "../src/models/sums-steps.ts";
import { selectedValues } from "../src/models/sums-results.ts";
import { sumFrame, sumDiagram } from "../src/draw/sums.ts";

const attr = (s, key) =>
  Number(s.match(new RegExp(" " + key + '="([^"]+)"'))[1]);

test("缺口右侧极近的零点保留真实横坐标，实心交点不能盖掉空心端点", () => {
  for (const [width, height] of [
    [254, 162],
    [270, 214],
    [355, 128],
    [625, 477],
  ]) {
    for (const view of ["base", "shifted"]) {
      const m = analyzeApplication("hole", 0.999999);
      const frame = applicationFrame(width, height, m, view);
      const svg = applicationPlot(frame, m);
      const open = svg.match(/data-ap-limit="true">(<circle [^>]+>)/)[1];
      const [, x, y, root] = svg.match(
        /data-ap-root="cross" transform="translate\(([^ ]+) ([^)]+)\)">(<circle [^>]+>)/,
      );
      assert.equal(attr(open, "cx"), frame.upper.X(0));
      assert.equal(+x + attr(root, "cx"), frame.upper.X(0.000001));
      assert.equal(
        +y + attr(root, "cy"),
        frame.upper.Y(view === "base" ? -m.a : 0),
      );
      const d = Math.hypot(+x - attr(open, "cx"), +y - attr(open, "cy"));
      const inner = attr(open, "r") - attr(open, "stroke-width") / 2;
      const outer = attr(root, "r") + attr(root, "stroke-width") / 2;
      assert.ok(inner > d + outer, "两种标记之间须有可见间隔");
      assert.match(svg, />0 不取，右侧 1 根<\/text>/);
      for (const a of [0, 1, 1.000001]) {
        const state = analyzeApplication("hole", a);
        const plot = applicationPlot(
          applicationFrame(width, height, state, view),
          state,
        );
        assert.doesNotMatch(plot, /右侧 1 根/);
      }
    }
  }
});

test("等比与错位相减的正项部分和从下方趋近舍入分界，读数不倒退", () => {
  // Both infinite sums equal 1.000125. The finite sums are strictly smaller.
  const seq = sequence(
    "geometric",
    parseTerm("392049/400000"),
    parseTerm("1/50"),
    11,
  );
  const shift = study("shift", parseTerm("72009/78125"), parseTerm("1/25"), 16);
  for (const s of [seq, shift]) {
    const prev = s.rows.at(-2).sum,
      next = s.rows.at(-1).sum;
    assert.ok(prev.num * next.den < next.num * prev.den);
    for (const v of [prev, next]) {
      assert.ok(v.num * 1000000n < v.den * 1000125n);
      assert.ok(v.num * 1000000n > v.den * 1000115n);
      assert.equal(readValue(v), "≈1.00012");
      assert.equal(
        readValue({ ...v, num: -v.num, value: -v.value }),
        "≈−1.00012",
      );
    }
  }
  assert.match(lesson(seq, 11).addition, /上一步 ≈1\.00012，.*累计 ≈1\.00012/);
  assert.equal(selectedValues(shift, 16).answer, "≈1.00012");
});

test("精确分数按六位有效数字四舍五入，进位后再选择科学计数法", () => {
  for (const [num, den, label] of [
    [40001n, 40000n, "≈1.00003"],
    [-40001n, 40000n, "≈−1.00003"],
    [1999999n, 2000000000n, "≈0.001"],
    [999999500001n, 1000000n, "≈1×10⁶"],
    [1n, 10n ** 192n, "≈1×10⁻¹⁹²"],
  ]) {
    assert.equal(
      readValue({ num, den, value: Number(num) / Number(den) }),
      label,
    );
  }
});

test("等比零和反求先检查首项系数，区分趋近抵消和实际抵消", () => {
  const solve = (q) =>
    reverseLesson(
      sequence("geometric", parseTerm("3"), parseTerm(q), 4),
      "sum",
      parseTerm("0"),
    );
  assert.equal(solve("-1").status, "many");
  for (const q of ["-.999999", "-1.000001", "1"]) {
    const result = solve(q);
    assert.equal(result.status, "none");
    assert.match(result.rule, /a₁ = 0/);
    assert.match(result.rule, q === "1" ? /na₁/ : /1 − qⁿ/);
  }
});

test("裂项和累乘在首个无定义项停下，不能把前面已给的首项标成无定义", () => {
  for (const [method, bad, symbol] of [
    ["telescope", 3, "a₃"],
    ["multiply", 5, "a₅"],
  ]) {
    const s = study(method, parseTerm("1"), parseTerm("-4"), 5);
    const p = proof(s);
    const f = sumFrame(254, 144, s, p, 0);
    assert.equal(s.badIndex, bad);
    assert.equal(f.at, bad);
    const v = selectedValues(s, f.at);
    assert.ok(v.selectedName.endsWith(symbol));
    assert.ok(v.exactTerm.includes(symbol) && v.exactTerm.includes("无定义"));
    assert.equal(v.answer, "无定义");
    assert.match(f.detail, /缩短/);
  }
  for (const b of ["-1", "-2"]) {
    const s = study("telescope", parseTerm("1"), parseTerm(b), 1);
    const p = proof(s);
    const f = sumFrame(254, 144, s, p, 0);
    assert.doesNotMatch(f.detail + sumDiagram(f, s, p), /缩短/);
  }
});

test("和求项在二次项系数为零时，首项为常项，后续差分恒为零", () => {
  for (const c of ["0", "1", "-2/3"]) {
    const s = study("recover", parseTerm("0"), parseTerm(c), 5);
    assert.deepEqual(s.rows[0].term, parseTerm(c));
    assert.ok(s.rows.slice(1).every((r) => r.term.num === 0n));
    const step = proof(s).steps.find((t) => t.phase === "reduce");
    assert.doesNotMatch(step.detail, /一次式/);
    assert.match(step.detail, /p = 0/);
    assert.match(step.equation, /= 0/);
  }
});
