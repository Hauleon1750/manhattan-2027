import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countLimit,
  parseCount,
  parseTerm,
  fractionText,
  canEnter,
  sequence,
  inverse,
} from "../src/math/sequences.ts";

const value = (s, field) => {
  const a = parseTerm(String(s), field);
  assert.ok(a, String(s));
  return a;
};
const run = (kind, first, step, n) =>
  sequence(kind, value(first), value(step), n);
const solve = (kind, mode, known, target, n) =>
  inverse(kind, mode, value(known), value(target, "target"), n);
const terms = (s) => s.rows.map((r) => fractionText(r.term));
const sums = (s) => s.rows.map((r) => fractionText(r.sum));
const roots = (s) => s.solutions.map((r) => r.expression);

test("数列输入接受六位小数和整数分数，归一化符号并精确约分", () => {
  for (const [raw, text] of [
    ["−2/6", "−1/3"],
    ["+19/38", "1/2"],
    [".000001", "1/1000000"],
    ["-1.125", "−9/8"],
    ["−0", "0"],
    [" 1 / 2 ", "1/2"],
    ["100000000/1000000", "100"],
    ["+100000000/1000000", "100"],
    ["-100000000/1000000", "−100"],
    ["−100000000/1000000", "−100"],
    ["-100", "−100"],
    ["0.1", "1/10"],
  ]) {
    const a = value(raw);
    assert.equal(fractionText(a), text);
    assert.ok(canEnter(a));
    assert.deepEqual(value(text), a);
  }
  for (const raw of [
    "",
    "/",
    "1e-2",
    "1.3/2",
    "0.0000001",
    "2/0",
    "-1/-2",
    "1/1000001",
    "1/3/4",
    "1/2a",
    "NaN",
    "Infinity",
    "101",
    "-100.000001",
    "100000001/1000000",
    "1 2",
  ])
    assert.equal(parseTerm(raw), null, raw);
});

test("数列项数必须为正整数，非法参数不能输入计算引擎", () => {
  assert.equal(parseTerm("1000000", "target").value, 1000000);
  for (const sign of ["+", "-", "−"]) {
    assert.equal(
      value(sign + "1000000000000/1000000", "target").value,
      sign === "+" ? 1000000 : -1000000,
    );
    assert.equal(parseTerm(sign + "100000001/1000000"), null);
    assert.equal(parseTerm(sign + "1000000000001/1000000", "target"), null);
  }
  assert.equal(parseTerm("-1000000.000001", "target"), null);
  assert.equal(parseCount("1"), 1);
  assert.equal(parseCount(String(countLimit)), countLimit);
  for (const raw of [
    "",
    "−1",
    "0",
    "3/1",
    "2.1",
    "2e1",
    String(countLimit + 1),
  ])
    assert.equal(parseCount(raw), null, raw);
  for (const n of [0, -2, 1.3, countLimit + 1, NaN, Infinity]) {
    assert.throws(() => run("arithmetic", 1, 2, n), RangeError);
    assert.throws(() => solve("geometric", "step", 1, 2, n), RangeError);
  }
  assert.throws(() => sequence("unknown", value(1), value(1), 4), RangeError);
  assert.throws(
    () => inverse("arithmetic", "unknown", value(1), value(2), 3),
    RangeError,
  );
  assert.throws(
    () => sequence("arithmetic", value(1), { num: 1n, den: 0n }, 1),
    RangeError,
  );
});

test("等差基准与差为零、首项为零和负分数", () => {
  const a = run("arithmetic", 2, 3, 4);
  assert.deepEqual(terms(a), ["2", "5", "8", "11"]);
  assert.deepEqual(sums(a), ["2", "7", "15", "26"]);
  assert.equal(a.trend, "up");
  const b = run("arithmetic", 0, "−1/3", 4);
  assert.deepEqual(terms(b), ["0", "−1/3", "−2/3", "−1"]);
  assert.deepEqual(sums(b), ["0", "−1/3", "−1", "−2"]);
  assert.equal(b.trend, "down");
  for (const first of [0, -3]) {
    const s = run("arithmetic", first, 0, 6);
    assert.equal(s.trend, "constant");
    assert.equal(s.rows[5].sum.value, first * 6);
  }
});

test("等比基准和 q=1 时的恒定项求和", () => {
  const g = run("geometric", 3, 2, 4);
  assert.deepEqual(terms(g), ["3", "6", "12", "24"]);
  assert.deepEqual(sums(g), ["3", "9", "21", "45"]);
  assert.equal(g.classification, "geometric");
  const c = run("geometric", 3, 1, 4);
  assert.equal(c.trend, "constant");
  assert.deepEqual(sums(c), ["3", "6", "9", "12"]);
  assert.equal(run("geometric", -2, "1/2", 3).trend, "up");
  assert.equal(run("geometric", -2, 2, 3).trend, "down");
});

test("负公比交错、q=−1 成对抵消，负首项不会改变交错性", () => {
  const a = run("geometric", -3, -1, 5);
  assert.equal(a.trend, "alternate");
  assert.deepEqual(sums(a), ["−3", "0", "−3", "0", "−3"]);
  const b = run("geometric", "2/3", "−3/2", 4);
  assert.deepEqual(terms(b), ["2/3", "−1", "3/2", "−9/4"]);
  assert.deepEqual(sums(b), ["2/3", "−1/3", "7/6", "−13/12"]);
});

test("q=0 保留首项，a₁=0 生成全零列，均不能冒充教材等比数列", () => {
  const a = run("geometric", -5, 0, 4);
  assert.equal(a.classification, "zeroRatio");
  assert.equal(a.trend, "tailZero");
  assert.deepEqual(terms(a), ["−5", "0", "0", "0"]);
  assert.deepEqual(sums(a), ["−5", "−5", "−5", "−5"]);
  assert.equal(run("geometric", 3, 0, 1).rows[0].term.value, 3);
  for (const q of [0, -1, 1, 100]) {
    const b = run("geometric", 0, q, 4);
    assert.equal(b.classification, "zeroFirst");
    assert.deepEqual(terms(b), ["0", "0", "0", "0"]);
    assert.equal(b.trend, "constant");
  }
});

test("极端值、接近 1 和微小量保持有限，抵消后不按浮点误差判零", () => {
  for (const q of [
    "0.000001",
    "−0.999999",
    "100",
    "99999999/1000000",
    "−999999/999998",
  ]) {
    const s = run("geometric", "−99999999/1000000", q, countLimit);
    for (const { term, sum } of s.rows) {
      assert.ok(Number.isFinite(term.value));
      assert.ok(Number.isFinite(sum.value));
      assert.notEqual(term.num, 0n);
      assert.notEqual(term.value, 0);
    }
  }
  const s = run("geometric", "1/3", "0.999999", 2);
  assert.equal(fractionText(s.rows[1].sum), "1999999/3000000");
  const t = run("geometric", 1, "-0.999999", 2);
  assert.equal(fractionText(t.rows[1].sum), "1/1000000");
});

// The model generates the table by recurrence. Check every row against closed
// forms, by cross multiplication without Number conversion or a shared reducer.
test("随机有理数逐项校验通项和前 n 项和，含 q=0、1 及负值", () => {
  let seed = 2027;
  const next = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 180; i++) {
    const A = BigInt(next(101) - 50),
      B = BigInt(1 + next(19));
    const C = BigInt(next(17) - 8),
      D = BigInt(1 + next(7));
    const n = 1 + next(countLimit);
    for (const family of ["arithmetic", "geometric"]) {
      const { rows } = run(family, A + "/" + B, C + "/" + D, n);
      assert.equal(rows.length, n);
      for (const [j, { index, term: x, sum: y }] of rows.entries()) {
        assert.equal(index, j + 1);
        const k = BigInt(index);
        if (family === "arithmetic") {
          assert.equal(x.num * B * D, (A * D + (k - 1n) * B * C) * x.den);
          assert.equal(
            y.num * 2n * B * D,
            k * (2n * A * D + (k - 1n) * B * C) * y.den,
          );
        } else {
          assert.equal(x.num * B * D ** (k - 1n), A * C ** (k - 1n) * x.den);
          if (C === D) assert.equal(y.num * B, k * A * y.den);
          else
            assert.equal(
              y.num * B * (D - C) * D ** (k - 1n),
              A * (D ** k - C ** k) * y.den,
            );
        }
      }
    }
  }
});

test("已知 a₁ 与 aₙ 求步长要区分 n=1，教材等比排除零项", () => {
  assert.deepEqual(roots(solve("arithmetic", "step", 2, 11, 4)), ["3"]);
  assert.deepEqual(roots(solve("arithmetic", "step", 4, -1, 4)), ["−5/3"]);
  for (const kind of ["arithmetic", "geometric"]) {
    assert.equal(solve(kind, "step", 4, 4, 1).status, "many");
    assert.equal(solve(kind, "step", 4, 3, 1).status, "none");
  }
  assert.equal(solve("geometric", "step", 0, 0, 1).status, "none");
  assert.equal(solve("geometric", "step", 0, 0, 4).status, "none");
  assert.equal(solve("geometric", "step", 1, 0, 2).status, "none");
});

test("反求公比按幂的奇偶和正负分类，双解、无解及根式结果", () => {
  assert.deepEqual(roots(solve("geometric", "step", 2, 18, 3)), ["3", "−3"]);
  assert.deepEqual(roots(solve("geometric", "step", 2, -18, 3)), []);
  assert.deepEqual(roots(solve("geometric", "step", 3, -24, 4)), ["−2"]);
  assert.deepEqual(roots(solve("geometric", "step", "3/5", "3/20", 3)), [
    "1/2",
    "−1/2",
  ]);
  const a = solve("geometric", "step", 1, 2, 3);
  assert.deepEqual(roots(a), ["√2", "−√2"]);
  assert.equal(a.solutions[0].exact, null);
  assert.ok(Math.abs(a.solutions[0].value - Math.sqrt(2)) < 1e-14);
  const b = solve("geometric", "step", 1, -2, 4);
  assert.deepEqual(roots(b), ["−³√2"]);
  assert.ok(Math.abs(b.solutions[0].value + Math.cbrt(2)) < 1e-14);
  const c = solve("geometric", "step", 1, "99.999999", 3);
  assert.equal(c.solutions[0].exact, null);
  assert.equal(
    solve("geometric", "step", "0.000001", 100, 2).solutions[0].exact.value,
    1e8,
  );
});

test("已知步长，分别从末项和前 n 项和反求首项，排除奇偶陷阱", () => {
  for (const [kind, d, an, total, first] of [
    ["arithmetic", 3, 11, 26, "2"],
    ["geometric", 2, 24, 45, "3"],
    ["geometric", 1, 3, 12, "3"],
    ["geometric", -2, -8, -5, "1"],
  ]) {
    assert.deepEqual(roots(solve(kind, "first", d, an, 4)), [first]);
    assert.deepEqual(roots(solve(kind, "sum", d, total, 4)), [first]);
  }
  assert.equal(solve("geometric", "sum", -1, 0, 4).status, "many");
  assert.equal(solve("geometric", "sum", -1, 2, 4).status, "none");
  assert.deepEqual(roots(solve("geometric", "sum", -1, 2, 3)), ["2"]);
  for (const mode of ["first", "sum"]) {
    assert.equal(solve("geometric", mode, 0, 3, 4).status, "none");
    assert.equal(solve("geometric", mode, 2, 0, 4).status, "none");
  }
  const big = solve("geometric", "first", "1/1000000", 100, countLimit);
  assert.ok(Number.isFinite(big.solutions[0].value));
  assert.ok(!canEnter(big.solutions[0].exact));
});

test("逐案将反求结果还原到独立生成的原条件，校验所有分支", () => {
  for (const kind of ["arithmetic", "geometric"])
    for (const n of [2, 3, 4, 5, 6])
      for (const a of [-2, -1, 1, 2])
        for (const d of [-2, -1, 1, 2]) {
          const original = [a];
          while (original.length < n) {
            const last = original.at(-1);
            original.push(kind === "arithmetic" ? last + d : last * d);
          }
          const t = original.at(-1),
            s = original.reduce((u, v) => u + v, 0);
          const byLast = solve(kind, "first", d, t, n);
          assert.equal(byLast.solutions[0].value, a);
          const step = solve(kind, "step", a, t, n);
          assert.ok(step.solutions.some((r) => r.value === d));
          for (const r of step.solutions)
            assert.equal(
              kind === "arithmetic"
                ? a + (n - 1) * r.value
                : a * r.value ** (n - 1),
              t,
            );
          const bySum = solve(kind, "sum", d, s, n);
          if (kind === "geometric" && d === -1 && n % 2 === 0)
            assert.equal(bySum.status, "many");
          else assert.equal(bySum.solutions[0].value, a);
        }
});
