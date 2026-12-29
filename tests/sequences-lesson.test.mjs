import { test } from "node:test";
import assert from "node:assert/strict";
import { sequencesExamples, sequencesNotes } from "../src/lessons/sequences.ts";
import {
  parseTerm,
  sequence,
  fractionText,
  inverse,
} from "../src/math/sequences.ts";
import {
  lesson,
  readValue,
  reverseLesson,
} from "../src/models/sequences-lesson.ts";

const run = (first, q, n = 4) =>
  sequence("geometric", parseTerm(first), parseTerm(q), n);

test("数列七道例题逐一复算，题目、分析、推导、答案和易错点齐全", () => {
  assert.equal(sequencesExamples.length, 7);
  assert.ok(sequencesNotes.length >= 4);
  const results = sequencesExamples.map((e, i) => {
    assert.equal(e.example, String(i + 1));
    assert.equal(e.model, "sequences");
    for (const label of ["题目", "分析", "推导", "答案", "易错点"])
      assert.ok(
        e.steps.some((s) => s.startsWith(label)),
        e.title + " " + label,
      );
    assert.doesNotMatch(e.steps.join(""), /显然|易知|由此可得/);
    const a = sequence(e.kind, parseTerm(e.first), parseTerm(e.step), e.n);
    const x = inverse(
      e.kind,
      e.mode,
      e.mode === "step" ? a.first : a.step,
      parseTerm(e.target, "target"),
      e.n,
    );
    if (e.example === "3")
      assert.deepEqual(
        x.solutions.map((s) => s.value),
        [3, -3],
      );
    else if (e.example === "4") assert.equal(x.status, "many");
    else if (e.example === "7") assert.equal(x.status, "none");
    else
      assert.equal(
        x.solutions[0].value,
        e.mode === "step" ? a.step.value : a.first.value,
      );
    const r = a.rows.at(-1);
    return [fractionText(r.term), fractionText(r.sum)];
  });
  assert.deepEqual(results, [
    ["38", "245"],
    ["96", "189"],
    ["18", "26"],
    ["5", "0"],
    ["1/48", "11/48"],
    ["0", "30"],
    ["0", "3"],
  ]);
});

test("逐项读数与累加过程同步，第一项独立显示，零乘数不写 0⁰", () => {
  const g = run("3", "2");
  const r = lesson(g, 3);
  assert.equal(r.term, "12");
  assert.equal(r.sum, "21");
  assert.match(r.addition, /9 \+ 12 = 21/);
  assert.match(r.termRule, /2²/);
  const z = run("3", "0");
  const first = lesson(z, 1);
  assert.equal(first.term, "3");
  assert.equal(first.sum, "3");
  for (const a of [first, lesson(z, 2), lesson(z, 4)]) {
    assert.doesNotMatch(Object.values(a).join(""), /0⁰|0\^0/);
    assert.match(a.classification, /不是等比数列/);
  }
  assert.match(lesson(run("0", "3"), 4).classification, /不是等比数列/);
  assert.match(lesson(run("3", "1"), 4).sumRule, /4 × 3 = 12/);
  assert.doesNotMatch(lesson(run("3", "1"), 4).sumRule, /1 − q|1−q/);
  assert.match(lesson(run("3", "-1"), 4).addition, /3 \+ \(−3\) = 0/);
});

test("长分数标明六位有效数字的近似值，短分数保留精确值", () => {
  assert.equal(readValue(parseTerm("-1/3")), "−1/3");
  for (const a of [
    run("100", "-100", 32),
    run("1/3", ".000001", 32),
    run("0.999999", "-0.999999", 32),
  ]) {
    const row = a.rows.at(-1);
    assert.ok(fractionText(row.term).length > 10);
    assert.match(readValue(row.term), /^≈/);
    assert.match(lesson(a, 32).termRule, /≈/);
    assert.doesNotMatch(
      Object.values(lesson(a, 32)).join(""),
      /NaN|Infinity|undefined/,
    );
  }
});

test("反求说明明确区分偶次方双解、零和无穷多解与首项不允许取零", () => {
  const g = run("2", "3", 3);
  const a = reverseLesson(g, "step", parseTerm("18"));
  assert.match(a.answer, /3、−3/);
  assert.match(a.rule, /偶/);
  const b = reverseLesson(run("2", "-1"), "sum", parseTerm("0"));
  assert.match(b.answer, /无穷多解/);
  assert.match(b.rule, /非零/);
  const c = reverseLesson(run("2", "1"), "sum", parseTerm("0"));
  assert.match(c.answer, /无解/);
  assert.match(c.rule, /零/);
  const d = reverseLesson(run("1", "1", 3), "step", parseTerm("2"));
  assert.match(d.answer, /√2/);
  assert.ok(d.solutions.every((s) => s.exact === null));
});
