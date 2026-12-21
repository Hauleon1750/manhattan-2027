import test from "node:test";
import assert from "node:assert/strict";
import { graph } from "../src/draw/curve.ts";
import { numberLine, scale } from "../src/draw/sets.ts";
import { solve } from "../src/math/curve.ts";
test("数轴刻度与指针互逆、区间端点裁剪", () => {
  for (const width of [260, 315, 600, 890]) {
    const axis = scale(width);
    for (let i = -10; i <= 10; i++) assert.equal(axis.value(axis.x(i)), i);
    assert.equal(axis.value(-20), -10);
    assert.equal(axis.value(width + 20), 10);
    const a = { l: 1, r: 1, lc: true, rc: true };
    const output = numberLine(width, a, { ...a, rc: false }, [a]);
    assert.equal(output.match(/<circle/g).length, 2);
    assert.ok(output.includes("∅"));
  }
});
test("极值系数的路径有限且零点标记数量正确", () => {
  for (const a of [-100, -0.000001, 0, 0.000001, 100])
    for (const b of [-100, 0, 100])
      for (const c of [-100, 0, 100])
        for (const fixed of [true, false]) {
          const sol = solve(a, b, c);
          const markup = graph(300, a, b, c, sol, false, fixed);
          assert.doesNotMatch(markup, /NaN|Infinity|undefined/);
          const count =
            (sol.vertex ? 1 : 0) + (sol.roots === "all" ? 0 : sol.roots.length);
          assert.equal((markup.match(/<circle/g) || []).length, count);
        }
});
