import { fraction, type Fraction } from "./vectors.ts";
import { canEnter } from "./sequences.ts";

export const methods = [
  "group",
  "telescope",
  "shift",
  "reverse",
  "add",
  "multiply",
  "construct",
  "recover",
] as const;
export type Method = (typeof methods)[number];
export const sumLimit = 16;
export type SumRow = {
  index: number;
  term: Fraction;
  sum: Fraction;
  closed: Fraction;
};

export const scalar = (k: number) => fraction(BigInt(k), 1n);
export const plus = (x: Fraction, y: Fraction) =>
  fraction(x.num * y.den + y.num * x.den, x.den * y.den);
export const minus = (x: Fraction, y: Fraction) =>
  fraction(x.num * y.den - y.num * x.den, x.den * y.den);
export const times = (x: Fraction, y: Fraction) =>
  fraction(x.num * y.num, x.den * y.den);
export const divide = (x: Fraction, y: Fraction) =>
  fraction(x.num * y.den, x.den * y.num);
const zero = scalar(0),
  one = scalar(1),
  two = scalar(2);
const power = (x: Fraction, n: number) =>
  fraction(x.num ** BigInt(n), x.den ** BigInt(n));
export const isOne = (x: Fraction) => x.num === x.den;
const valid = (x: Fraction) =>
  canEnter(x) &&
  x.value === Number(x.num) / Number(x.den) &&
  fraction(x.num, x.den).den === x.den;

// Cyclically shifting a row or reducing a product must not erase a zero
// denominator. Test the original finite list before any cancellation.
function domain(method: Method, y: Fraction, n: number) {
  if (y.den !== 1n) return null;
  const j = -Number(y.num);
  if (method === "telescope" && j >= 1 && j <= n + 1)
    return { badIndex: Math.max(1, j - 1), zeroFactor: j };
  if (method === "multiply" && j >= 1 && j <= n - 1)
    return { badIndex: j + 1, zeroFactor: j };
  return null;
}

export function study(method: Method, x: Fraction, y: Fraction, n: number) {
  if (!methods.includes(method)) throw new RangeError("请选择数列方法。");
  if (!Number.isInteger(n) || n < 1 || n > sumLimit)
    throw new RangeError("项数限 1 至 " + sumLimit + " 的整数。");
  if (!valid(x) || !valid(y))
    throw new RangeError(
      "参数限 ±100，可输入六位小数或分母不超过一百万的分数。",
    );
  const goal =
    method === "group" ||
    method === "telescope" ||
    method === "shift" ||
    method === "reverse"
      ? ("sum" as const)
      : ("term" as const);
  const fixed =
    method === "construct" && !isOne(y) ? divide(two, minus(one, y)) : null;
  const base = { method, x, y, n, goal, fixed };
  const invalid = domain(method, y, n);
  if (invalid)
    return {
      ...base,
      ...invalid,
      valid: false as const,
      rows: [] as SumRow[],
      answer: null,
    };

  const v = (k: number) => plus(scalar(k), y);
  const S = (k: number) => plus(times(x, scalar(k * k)), y);
  const triangle = (k: number) => scalar((k * (k + 1)) / 2);
  // Direct terms or original recurrences. The resulting running total is an
  // independent check of the analytic answer used in the proof.
  function next(k: number, previous: Fraction): Fraction {
    switch (method) {
      case "group":
        return plus(times(x, scalar(k)), power(y, k));
      case "telescope":
        return divide(x, times(v(k), v(k + 1)));
      case "shift":
        return k === 1 ? x : times(times(x, scalar(k)), power(y, k - 1));
      case "reverse":
        return k === 1 ? x : plus(previous, y);
      case "add":
        return k === 1 ? x : plus(previous, plus(times(y, scalar(k - 1)), one));
      case "multiply":
        return k === 1 ? x : times(previous, divide(v(k), v(k - 1)));
      case "construct":
        return k === 1 ? x : plus(times(previous, y), two);
      case "recover":
        return k === 1 ? S(1) : minus(S(k), S(k - 1));
    }
  }
  function closed(k: number): Fraction {
    switch (method) {
      case "group": {
        const geo = isOne(y)
          ? scalar(k)
          : times(y, divide(minus(one, power(y, k)), minus(one, y)));
        return plus(times(x, triangle(k)), geo);
      }
      case "telescope":
        return minus(divide(x, v(1)), divide(x, v(k + 1)));
      case "shift": {
        if (!y.num) return x;
        if (isOne(y)) return times(x, triangle(k));
        // (1−q)Sₖ = c(1+q+⋯+qᵏ⁻¹) − kc qᵏ.
        const qk = power(y, k);
        const geometric = divide(minus(one, qk), minus(one, y));
        return times(
          x,
          divide(minus(geometric, times(scalar(k), qk)), minus(one, y)),
        );
      }
      case "reverse": {
        const pair = plus(times(two, x), times(scalar(k - 1), y));
        return divide(times(scalar(k), pair), two);
      }
      case "add":
        return plus(plus(x, times(y, triangle(k - 1))), scalar(k - 1));
      case "multiply":
        return k === 1 ? x : times(x, divide(v(k), v(1)));
      case "construct": {
        if (k === 1) return x;
        if (!fixed) return plus(x, scalar(2 * (k - 1)));
        return plus(fixed, times(minus(x, fixed), power(y, k - 1)));
      }
      case "recover":
        return k === 1 ? plus(x, y) : times(x, scalar(2 * k - 1));
    }
  }
  const rows: SumRow[] = [];
  let term = zero,
    sum = zero;
  for (let index = 1; index <= n; index++) {
    term = next(index, term);
    sum = plus(sum, term);
    rows.push({ index, term, sum, closed: closed(index) });
  }
  return { ...base, valid: true as const, rows, answer: rows[n - 1].closed };
}
export type Study = ReturnType<typeof study>;
export type ValidStudy = Extract<Study, { valid: true }>;
