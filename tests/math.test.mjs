import test from "node:test";
import assert from "node:assert/strict";
import { combine, contains, intervalText } from "../src/math/sets.ts";
import { solve, equation } from "../src/math/curve.ts";
const I = (l, r, lc = true, rc = true) => ({ l, r, lc, rc });
const print = (a, b, op) =>
  combine(a, b, op).map(intervalText).join(" ∪ ") || "∅";
test("相接时双开保留缺口，一闭可合并，双闭交于一点", () => {
  assert.equal(
    print(I(0, 1, true, false), I(1, 2, false), 1),
    "[0, 1) ∪ (1, 2]",
  );
  assert.equal(print(I(0, 1), I(1, 2, false), 1), "[0, 2]");
  assert.equal(print(I(0, 1), I(1, 2), 0), "{1}");
});
test("空集、反向和单点", () => {
  assert.equal(intervalText(I(1, 0)), "∅");
  assert.equal(intervalText(I(1, 1, false)), "∅");
  assert.equal(print(I(0, 0), I(0, 0), 2), "∅");
  assert.equal(print(I(2, 1), I(0, 0), 3), "{0}");
});
test("差集可拆为两段或两个单点", () => {
  assert.equal(print(I(-2, 2), I(-1, 1, false), 2), "[-2, -1] ∪ (1, 2]");
  assert.equal(print(I(0, 1), I(0, 1, false, false), 2), "{0} ∪ {1}");
});
test("40,000 种区间与运算组合，逐点核对并检查规范化", () => {
  const cases = [];
  for (let l = -2; l <= 2; l++)
    for (let r = -2; r <= 2; r++)
      for (const lc of [true, false])
        for (const rc of [true, false]) cases.push(I(l, r, lc, rc));
  for (const a of cases)
    for (const b of cases)
      for (let op = 0; op < 4; op++) {
        const result = combine(a, b, op);
        for (let i = 0; i < result.length; i++) {
          const cur = result[i],
            prev = result[i - 1];
          assert.ok(cur.l < cur.r || (cur.l === cur.r && cur.lc && cur.rc));
          if (prev)
            assert.ok(
              prev.r < cur.l || (prev.r === cur.l && !prev.rc && !cur.lc),
            );
        }
        for (let x = -2.5; x <= 2.5; x += 0.5) {
          const member = ({ l, r, lc, rc }) =>
            x >= l && x <= r && (x !== l || lc) && (x !== r || rc);
          const A = member(a),
            B = member(b);
          assert.equal(
            result.some((i) => contains(i, x)),
            [A && B, A || B, A && !B, B && !A][op],
          );
        }
      }
});
test("开口与顶点、两个实根", () => {
  assert.deepEqual(solve(-1, 2, 3), {
    kind: "开口向下",
    roots: [-1, 3],
    delta: 16,
    vertex: [1, 4],
  });
  assert.deepEqual(solve(1, 0, -4).roots, [-2, 2]);
});
test("十进制重根、极小判别式", () => {
  assert.deepEqual(solve(0.1, 0.6, 0.9).roots, [-3]);
  assert.equal(solve(0.1, 0.6, 0.9).delta, 0);
  assert.equal(solve(0.000001, 0.000001, 0.000001).delta, -3e-12);
  assert.equal(solve(0.000001, 0.000003, 0.000002).roots.length, 2);
});
test("稳定求解大小相差悬殊的根", () => {
  const [x, y] = solve(0.000001, 100, 0.000001).roots;
  assert.ok(Math.abs(x * y - 1) < 1e-12);
});
test("无实根与线性、常数、恒零", () => {
  assert.deepEqual(solve(1, 0, 1).roots, []);
  assert.deepEqual(solve(0, 2, -6), { kind: "一次函数", roots: [3] });
  assert.deepEqual(solve(0, 0, 2).roots, []);
  assert.equal(solve(0, 0, 0).roots, "all");
});
test("公式化简", () => {
  assert.equal(equation(-1, 1, -2), "y = −x² + x − 2");
  assert.equal(equation(0, 0, 0), "y = 0");
});
test("9,261 组整数系数核对根数、代回与顶点", () => {
  for (let a = -10; a <= 10; a++)
    for (let b = -10; b <= 10; b++)
      for (let c = -10; c <= 10; c++) {
        const { roots, vertex } = solve(a, b, c);
        if (!a && !b && !c) {
          assert.equal(roots, "all");
          continue;
        }
        const d = b * b - 4 * a * c;
        assert.equal(roots.length, a ? Math.sign(d) + 1 : Number(!!b));
        const f = (x) => a * x * x + b * x + c;
        for (const x of roots) assert.ok(Math.abs(f(x)) < 1e-10);
        if (a) {
          const [x, y] = vertex;
          assert.ok(
            Math.abs(f(x) - y) < 1e-10 && Math.abs(f(x + 1) - f(x - 1)) < 1e-10,
          );
        }
      }
});
