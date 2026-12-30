import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTerm, fractionText } from "../src/math/sequences.ts";
import { methods, study } from "../src/math/sums.ts";
import { proof } from "../src/models/sums-steps.ts";
import { sumsExamples, methodInfo } from "../src/lessons/sums.ts";

test("数列八法例题与入口参数逐一对应，完整推导可重现题目所求", () => {
  assert.deepEqual(
    sumsExamples.map((e) => e.method),
    methods,
  );
  const answers = sumsExamples.map((e, i) => {
    assert.equal(e.model, "sums");
    assert.equal(e.example, String(i + 1));
    for (const label of ["题目", "分析", "推导", "答案", "易错点"])
      assert.ok(
        e.steps.some((s) => s.startsWith(label)),
        e.title + " " + label,
      );
    assert.doesNotMatch(e.steps.join(""), /显然|易知|由此可得|[<>]/);
    const [x, y, n] = e.values;
    const m = study(e.method, parseTerm(x), parseTerm(y), n);
    assert.equal(m.valid, true);
    const answer = fractionText(m.answer);
    assert.ok(e.steps.find((s) => s.startsWith("答案")).includes(answer));
    assert.ok(
      proof(m)
        .steps.at(-1)
        .equation.endsWith("= " + answer),
    );
    return answer;
  });
  assert.deepEqual(answers, ["140", "5", "49", "20", "26", "8", "33/8", "14"]);
});

test("八种模板写出原式、符号解释、适用条件和易错点", () => {
  for (const m of methods) {
    const guide = methodInfo[m];
    assert.equal(guide.symbols.length, 2);
    assert.equal(guide.names.length, 2);
    assert.ok(guide.formula.includes("="));
    assert.ok(guide.select.length > 12);
    assert.ok(guide.trap.length > 12);
    assert.ok(guide.note.length > 5);
    assert.doesNotMatch(Object.values(guide).join(""), /显然|易知|由此可得/);
  }
});
