import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTerm, fractionText } from "../src/math/sequences.ts";
import { methods, study, sumLimit } from "../src/math/sums.ts";

const number = (s) => parseTerm(String(s));
const run = (m, x, y, n) => study(m, number(x), number(y), n);
const valid = (...args) => {
  const result = run(...args);
  assert.ok(result.valid, args.join(" "));
  return result;
};
const terms = (m) => m.rows.map((r) => fractionText(r.term));
const totals = (m) => m.rows.map((r) => fractionText(r.sum));

test("求和与递推的八个入口只接收合法项号和已约分参数", () => {
  assert.deepEqual(methods, [
    "group",
    "telescope",
    "shift",
    "reverse",
    "add",
    "multiply",
    "construct",
    "recover",
  ]);
  for (const method of methods) {
    for (const n of [NaN, 0, -1, 0.5, sumLimit + 1, Infinity])
      assert.throws(() => run(method, 1, 2, n), RangeError);
    assert.throws(
      () => study(method, { num: 3n, den: 0n, value: Infinity }, number(1), 4),
      RangeError,
    );
    assert.throws(
      () => study(method, { num: 2n, den: 2n, value: 1 }, number(1), 4),
      RangeError,
    );
    assert.throws(
      () => study(method, number(0), { num: 1n, den: 8n, value: 0 }, 4),
      RangeError,
    );
  }
  assert.throws(() => run("unknown", 1, 2, 4), RangeError);
});

test("分组求和保留每个同类项，单独处理单位底数、零底数和负底数", () => {
  const a = valid("group", 2, 3, 4);
  assert.deepEqual(terms(a), ["5", "13", "33", "89"]);
  assert.equal(fractionText(a.answer), "140");
  assert.equal(valid("group", 2, 1, 4).answer.value, 24);
  assert.equal(valid("group", 2, 0, 4).answer.value, 20);
  assert.equal(valid("group", 0, -1, 7).answer.value, -1);
  assert.equal(valid("group", 0, -1, 8).answer.value, 0);
});

test("裂项相消严格保留首尾，含单项与分数位移", () => {
  const a = valid("telescope", 6, 0, 5);
  assert.deepEqual(terms(a), ["3", "1", "1/2", "3/10", "1/5"]);
  assert.equal(a.answer.value, 5);
  assert.equal(fractionText(valid("telescope", 6, 0, 1).answer), "3");
  assert.equal(fractionText(valid("telescope", 1, "-3/2", 2).answer), "−8/3");
  assert.equal(fractionText(valid("telescope", 2, -5, 3).answer), "3/2");
});

test("裂项或累乘在分母为零时立即标明首个无定义项，不能拿首尾相消掩盖中间断点", () => {
  for (const [mode, y, n, k] of [
    ["telescope", -1, 1, 1],
    ["telescope", -2, 1, 1],
    ["telescope", -4, 8, 3],
    ["telescope", -6, 5, 5],
    ["multiply", -1, 2, 2],
    ["multiply", -4, 5, 5],
  ]) {
    for (const x of [0, 1]) {
      const r = run(mode, x, y, n);
      assert.equal(r.valid, false);
      assert.equal(r.badIndex, k);
      assert.equal(r.answer, null);
      assert.deepEqual(r.rows, []);
    }
  }
  assert.ok(valid("multiply", 3, -1, 1));
  assert.ok(valid("multiply", 4, -4, 4));
  assert.ok(valid("telescope", 0, "-0.999999", 5));
  assert.ok(valid("multiply", 0, "-1.000001", 6));
});

test("错位相减检查补出的尾项、q=1、q=0 与负公比", () => {
  const a = valid("shift", 1, 2, 4);
  assert.deepEqual(terms(a), ["1", "4", "12", "32"]);
  assert.deepEqual(totals(a), ["1", "5", "17", "49"]);
  assert.equal(a.answer.value, 49);
  assert.equal(valid("shift", 2, 1, 8).answer.value, 72);
  assert.equal(valid("shift", 3, -1, 4).answer.value, -6);
  assert.equal(fractionText(valid("shift", "1/3", "1/2", 4).answer), "13/12");
  const z = valid("shift", 3, 0, 6);
  assert.deepEqual(terms(z), ["3", "0", "0", "0", "0", "0"]);
  assert.equal(z.answer.value, 3);
  assert.equal(valid("shift", 0, 0, 1).answer.value, 0);
});

test("倒序相加的奇数项中间项出现两次，负公差与单项同样适用", () => {
  const a = valid("reverse", -2, 3, 5);
  assert.deepEqual(terms(a), ["−2", "1", "4", "7", "10"]);
  assert.equal(a.answer.value, 20);
  for (const n of [1, 2, 3, 7, 16]) {
    const b = valid("reverse", "7/3", "-5/2", n);
    for (const [j, r] of b.rows.entries()) {
      const z = b.rows[n - 1 - j].term;
      assert.equal(
        (r.term.num * z.den + z.num * r.term.den) * BigInt(n) * b.answer.den,
        2n * b.answer.num * r.term.den * z.den,
      );
    }
  }
});

test("累加 n−1 条递推得到通项，不能漏掉首项", () => {
  const a = valid("add", 2, 2, 5);
  assert.deepEqual(terms(a), ["2", "5", "10", "17", "26"]);
  assert.equal(a.answer.value, 26);
  assert.equal(valid("add", 3, 0, 1).answer.value, 3);
  assert.equal(valid("add", 3, 0, 7).answer.value, 9);
  assert.equal(fractionText(valid("add", "2/3", "-1/2", 4).answer), "2/3");
});

test("累乘只约去非零分母，零首项不需要除以序列项", () => {
  assert.deepEqual(terms(valid("multiply", 3, 2, 6)), [
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
  ]);
  assert.deepEqual(terms(valid("multiply", 0, 4, 3)), ["0", "0", "0"]);
  assert.deepEqual(terms(valid("multiply", 3, -4, 4)), ["3", "2", "1", "0"]);
  assert.equal(valid("multiply", 9, -1, 1).answer.value, 9);
  assert.equal(
    fractionText(valid("multiply", "3/2", "-3/2", 3).answer),
    "−9/2",
  );
});

test("构造新数列同时核查移项的常数、零列、q=1 与 q=0", () => {
  const a = valid("construct", 6, "1/2", 5);
  assert.deepEqual(terms(a), ["6", "5", "9/2", "17/4", "33/8"]);
  assert.equal(a.fixed.value, 4);
  assert.equal(fractionText(a.answer), "33/8");
  assert.deepEqual(terms(valid("construct", 4, "1/2", 4)), [
    "4",
    "4",
    "4",
    "4",
  ]);
  assert.deepEqual(terms(valid("construct", 5, 0, 4)), ["5", "2", "2", "2"]);
  const b = valid("construct", 0, 1, 4);
  assert.equal(b.fixed, null);
  assert.deepEqual(terms(b), ["0", "2", "4", "6"]);
  assert.deepEqual(terms(valid("construct", 3, -1, 4)), ["3", "−1", "3", "−1"]);
});

test("从和求通项必须把 S₁ 与后续差分分开，常数项不会消失在首项中", () => {
  const m = valid("recover", 2, 5, 4);
  assert.deepEqual(terms(m), ["7", "6", "10", "14"]);
  assert.deepEqual(totals(m), ["7", "13", "23", "37"]);
  assert.equal(m.answer.value, 14);
  assert.equal(valid("recover", 2, 5, 1).answer.value, 7);
  assert.deepEqual(terms(valid("recover", 0, -3, 4)), ["−3", "0", "0", "0"]);
  assert.deepEqual(terms(valid("recover", 2, 0, 4)), ["2", "6", "10", "14"]);
});

test("靠近 1 和极端参数时，每一项的递推与解析公式精确吻合", () => {
  for (const m of methods) {
    for (const y of [
      "0.999999",
      "1.000001",
      "-0.000001",
      "1/999983",
      "-99999999/1000000",
      "100",
      "-100",
    ]) {
      const a = valid(m, "-99999999/1000000", y, sumLimit);
      for (const r of a.rows) {
        assert.ok(Number.isFinite(r.term.value));
        assert.ok(Number.isFinite(r.sum.value));
        assert.deepEqual(r.closed, a.goal === "sum" ? r.sum : r.term);
      }
      assert.deepEqual(a.answer, a.rows.at(-1).closed);
    }
  }
});

// Independent unreduced pairs. No call to the model's formula, fraction
// reduction, recurrence or approximations participates in these references.
test("随机分数交叉验证八种方法，逐个下标检查原式、目标与完整前缀", () => {
  let seed = 2027;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const plus = ([a, b], [c, d]) => [a * d + b * c, b * d];
  const times = ([a, b], [c, d]) => [a * c, b * d];
  const power = ([a, b], n) => [a ** BigInt(n), b ** BigInt(n)];
  const as = (x) => [BigInt(x), 1n];
  const check = (q, [a, b]) => assert.equal(q.num * b, q.den * a);
  for (let round = 0; round < 64; round++) {
    const p = [BigInt(random(41) - 20), BigInt(1 + random(11))];
    const q = [BigInt(random(21) - 10), BigInt(1 + random(9))];
    const n = 1 + random(sumLimit);
    for (const m of methods) {
      const a = run(m, p.join("/"), q.join("/"), n);
      let t = p,
        sum = as(0),
        bad = 0;
      for (let i = 1; i <= n; i++) {
        const k = as(i),
          v = plus(q, k);
        if (m === "group") t = plus(times(p, k), power(q, i));
        if (m === "telescope") {
          const den = times(v, plus(v, as(1)));
          if (den[0] === 0n) {
            bad = i;
            break;
          }
          t = times(p, [den[1], den[0]]);
        }
        if (m === "shift") t = times(times(p, k), power(q, i - 1));
        if (m === "reverse" && i > 1) t = plus(t, q);
        if (m === "add" && i > 1) t = plus(t, plus(times(q, as(i - 1)), as(1)));
        if (m === "multiply" && i > 1) {
          const u = plus(q, as(i - 1));
          if (u[0] === 0n) {
            bad = i;
            break;
          }
          t = times(times(t, v), [u[1], u[0]]);
        }
        if (m === "construct" && i > 1) t = plus(times(q, t), as(2));
        if (m === "recover") {
          const total = plus(times(p, as(i * i)), q);
          t = plus(total, [-sum[0], sum[1]]);
        }
        sum = plus(sum, t);
        if (a.valid) {
          const r = a.rows[i - 1];
          check(r.term, t);
          check(r.sum, sum);
          check(
            r.closed,
            ["group", "telescope", "shift", "reverse"].includes(m) ? sum : t,
          );
        }
      }
      assert.equal(a.valid, bad === 0);
      if (!a.valid) assert.equal(a.badIndex, bad);
    }
  }
});
