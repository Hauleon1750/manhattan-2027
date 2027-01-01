import test from "node:test";
import assert from "node:assert/strict";
import { guide, studyKey, studyQuery } from "../src/lessons/study-guide.ts";

test("知识索引 · 第一至八章实验都有释义与两条不重复的关联题，所有目标可回访", () => {
  const labs = [
    "sets",
    "curve",
    "inequality",
    "transform",
    "exp-log",
    "properties",
    "derivative",
    "extrema",
    "applications",
    "trig",
    "sine",
    "triangle",
    "vectors",
    "dot-product",
    "complex",
    "sequences",
    "sums",
    "solids",
    "sections",
    "spatial",
    "lines",
    "conics",
    "parabola",
  ];
  assert.deepEqual(Object.keys(guide).sort(), labs.sort());
  const names = new Set();
  for (const [id, section] of Object.entries(guide)) {
    assert.ok(section.words.length >= 2, id);
    for (const [word, definition] of section.words) {
      assert.ok(word && !names.has(word), word);
      names.add(word);
      assert.ok(definition.endsWith("。"), definition);
      assert.doesNotMatch(definition, /显然|易知|由此可得|占位|待补充/);
    }
    assert.equal(new Set(section.next.map(([target]) => target)).size, 2);
    for (const [target, question] of section.next) {
      assert.notEqual(target, id);
      assert.ok(labs.includes(target), target);
      assert.ok(question.endsWith("？"), question);
    }
  }
  // At a hyperbola's vertex the sum can equal the focal distance.
  const range = guide.conics.next.find(([to]) => to === "sets")[1];
  assert.match(range, /非退化椭圆/);
  assert.match(range, /距离和/);
  // Follow directed links, not just the order of chapters.
  for (const start of labs) {
    const reached = new Set([start]);
    for (const current of reached)
      for (const [target] of guide[current].next) reached.add(target);
    assert.equal(reached.size, labs.length, start);
  }
});

test("检索 · 支持多关键词、全半角、上下标、减号及希腊字母，同一条记录须命中全部关键词", () => {
  const key = studyKey("第三章", "导数的应用", "x³ − 3x + a，Δ = 0");
  for (const text of [
    "导数  应用",
    " x^3-3X ",
    "第三章  Ｘ３",
    "delta=0",
    "Δ  0",
    "　",
  ])
    assert.ok(studyQuery(text)(key), text);
  assert.equal(studyQuery("导数 双曲线")(key), false);
  assert.equal(studyQuery(".*")(key), false);
  assert.equal(studyQuery("<img>")(key), false);
  const series = studyKey("前 n 项和 Sₙ", "φ = π/6", "ω");
  assert.ok(studyQuery("前n项和 Sn  phi=pi/6 omega")(series));
});

test("概念说明 · 限制条件与例外可以检索，定义不依赖其他页面的上下文", () => {
  const example = (id, word, text) => {
    const entry = guide[id].words.find(([name]) => name === word);
    assert.ok(entry, word);
    assert.match(entry[1], text);
  };
  example("applications", "恒成立", /每个|所有/);
  example("applications", "能成立", /至少/);
  example("sequences", "等比数列", /非零|不为零/);
  example("sums", "由和求项", /S₁/);
  example("extrema", "驻点", /不一定|未必/);
  example("sections", "异面直线", /同一平面/);
  example("spatial", "二面角", /180°|π/);
  example("lines", "斜率", /竖直/);
  example("conics", "离心率", /c\/a/);
  example("parabola", "降次", /一次/);
});
