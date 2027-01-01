import { fraction, type Fraction } from "./vectors.ts";

export type SequenceKind = "arithmetic" | "geometric";
export type InverseMode = "step" | "first" | "sum";
export type { Fraction };

// Even the unreduced numerators of a₁q³¹ fit in 256 decimal digits. Keeping
// this bound also preserves finite, nonzero Number coordinates for the SVG.
export const countLimit = 32;
const absolute = (x: bigint) => (x < 0n ? -x : x);
const inRange = (x: Fraction, bound: bigint) =>
  x.den > 0n && x.den <= 1000000n && absolute(x.num) <= x.den * bound;
export const canEnter = (x: Fraction) => inRange(x, 100n);

export function parseCount(raw: string) {
  const s = raw.trim();
  const n = Number(s);
  return /^\d+$/.test(s) && n >= 1 && n <= countLimit ? n : null;
}

// Build fractions from the original input. The browser slider and displayed
// decimals never become the source for a fraction entered by hand.
export function parseTerm(
  raw: string,
  field: "parameter" | "target" = "parameter",
) {
  const bound = field === "target" ? 1000000n : 100n;
  const s = raw.trim().replace("−", "-").replace(",", ".");
  if (s.length > 24) return null;
  const ratio = /^([+-]?\d+)\s*\/\s*(\d+)$/.exec(s);
  if (ratio) {
    const num = BigInt(ratio[1]),
      den = BigInt(ratio[2]);
    return den > 0n && den <= 1000000n && absolute(num) <= den * bound
      ? fraction(num, den)
      : null;
  }
  if (!/^[+-]?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(s)) return null;
  const [whole, part = ""] = s.split(".");
  const result = fraction(BigInt(whole + part), 10n ** BigInt(part.length));
  return inRange(result, bound) ? result : null;
}

export const fractionText = (x: Fraction) =>
  String(x.num).replace("-", "−") + (x.den === 1n ? "" : "/" + x.den);
const add = (a: Fraction, b: Fraction) =>
  fraction(a.num * b.den + b.num * a.den, a.den * b.den);
const sub = (a: Fraction, b: Fraction) =>
  fraction(a.num * b.den - b.num * a.den, a.den * b.den);
const product = (a: Fraction, b: Fraction) =>
  fraction(a.num * b.num, a.den * b.den);
const quotient = (a: Fraction, b: Fraction) =>
  fraction(a.num * b.den, a.den * b.num);
const one = fraction(1n, 1n);
const zero = fraction(0n, 1n);
const integer = (n: number) => fraction(BigInt(n), 1n);

function check(
  kind: SequenceKind,
  a: Fraction,
  b: Fraction,
  n: number,
  reverse = false,
) {
  if (kind !== "geometric" && kind !== "arithmetic")
    throw new RangeError("请选择等差或等比模型。");
  if (!Number.isInteger(n) || n < 1 || n > countLimit)
    throw new RangeError("项数限 1 至 " + countLimit + " 的整数。");
  if (
    ![a, b].every(
      (x, i) =>
        inRange(x, reverse && i === 1 ? 1000000n : 100n) &&
        x.value === Number(x.num) / Number(x.den) &&
        fraction(x.num, x.den).den === x.den,
    )
  )
    throw new RangeError(
      "参数限 ±100，反求目标限 ±1000000。分母为不超过一百万的正整数。",
    );
}

function describe(kind: SequenceKind, a: Fraction, d: Fraction) {
  if (kind === "arithmetic")
    return {
      classification: "arithmetic",
      trend: d.num === 0n ? "constant" : d.num > 0n ? "up" : "down",
    } as const;
  if (a.num === 0n)
    return { classification: "zeroFirst", trend: "constant" } as const;
  if (d.num === 0n)
    return { classification: "zeroRatio", trend: "tailZero" } as const;
  return {
    classification: "geometric",
    trend:
      d.num < 0n
        ? "alternate"
        : d.num === d.den
          ? "constant"
          : (d.num - d.den) * a.num > 0n
            ? "up"
            : "down",
  } as const;
}

export function sequence(
  kind: SequenceKind,
  first: Fraction,
  step: Fraction,
  n: number,
) {
  check(kind, first, step, n);
  const rows = [];
  let term = first,
    sum = zero;
  for (let index = 1; index <= n; index++) {
    if (index > 1)
      term = kind === "arithmetic" ? add(term, step) : product(term, step);
    sum = add(sum, term);
    rows.push({ index, term, sum });
  }
  return { kind, first, step, n, rows, ...describe(kind, first, step) };
}
export type Sequence = ReturnType<typeof sequence>;
export type SequenceRow = Sequence["rows"][number];

type Solution = { value: number; expression: string } & (
  { exact: Fraction } | { exact: null; radicand: Fraction; degree: number }
);
const asRoot = (x: Fraction): Solution => ({
  exact: x,
  value: x.value,
  expression: fractionText(x),
});

function integerRoot(x: bigint, degree: bigint) {
  let lo = 0n,
    hi = x;
  while (lo <= hi) {
    const mid = (lo + hi) / 2n;
    const power = mid ** degree;
    if (power === x) return mid;
    if (power < x) lo = mid + 1n;
    else hi = mid - 1n;
  }
  return null;
}

export function superscript(n: number) {
  return String(n).replace(/[-0-9]/g, (c) =>
    c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)],
  );
}

function positiveRoot(x: Fraction, degree: number): Solution {
  const p = integerRoot(x.num, BigInt(degree)),
    q = integerRoot(x.den, BigInt(degree));
  if (p !== null && q !== null) return asRoot(fraction(p, q));
  const index = degree === 2 ? "" : superscript(degree);
  const radicand = x.den === 1n ? fractionText(x) : "(" + fractionText(x) + ")";
  return {
    exact: null,
    radicand: x,
    degree,
    value: x.value ** (1 / degree),
    expression: index + "√" + radicand,
  };
}

type Reason =
  | "zeroTerm"
  | "zeroRatio"
  | "same"
  | "different"
  | "negativeEven"
  | "cancelled"
  | "impossibleSum"
  | "arithmetic"
  | "power"
  | "divide"
  | "sum";
type Recovery = {
  status: "none" | "many" | "finite";
  reason: Reason;
  solutions: Solution[];
};
const no = (reason: Reason): Recovery => ({
  status: "none",
  reason,
  solutions: [],
});
const many = (reason: Reason): Recovery => ({
  status: "many",
  reason,
  solutions: [],
});
const finite = (reason: Reason, ...solutions: Solution[]): Recovery => ({
  status: "finite",
  reason,
  solutions,
});

// For the inverse problem we explicitly impose the textbook definition, not
// just a recurrence. Dividing by a₁, a power of q or the sum factor is guarded.
export function inverse(
  kind: SequenceKind,
  mode: InverseMode,
  known: Fraction,
  target: Fraction,
  n: number,
): Recovery {
  check(kind, known, target, n, true);
  if (mode !== "step" && mode !== "first" && mode !== "sum")
    throw new RangeError("请选择反求条件。");
  const k = n - 1;
  if (mode === "step") {
    if (kind === "geometric" && (!known.num || !target.num))
      return no("zeroTerm");
    if (n === 1)
      return sub(known, target).num === 0n ? many("same") : no("different");
    if (kind === "arithmetic")
      return finite(
        "arithmetic",
        asRoot(quotient(sub(target, known), integer(k))),
      );
    const r = quotient(target, known);
    if (r.num < 0n && k % 2 === 0) return no("negativeEven");
    const root = positiveRoot(fraction(absolute(r.num), r.den), k);
    const negative = root.exact
      ? asRoot(fraction(-root.exact.num, root.exact.den))
      : { ...root, value: -root.value, expression: "−" + root.expression };
    if (k % 2 === 0) return finite("power", root, negative);
    return finite("power", r.num > 0n ? root : negative);
  }
  if (kind === "arithmetic") {
    const first =
      mode === "first"
        ? sub(target, product(known, integer(k)))
        : sub(
            quotient(target, integer(n)),
            product(known, fraction(BigInt(k), 2n)),
          );
    return finite("arithmetic", asRoot(first));
  }
  if (!known.num) return no("zeroRatio");
  const power = (degree: number) =>
    fraction(known.num ** BigInt(degree), known.den ** BigInt(degree));
  if (mode === "first") {
    if (!target.num) return no("zeroTerm");
    return finite("divide", asRoot(quotient(target, power(k))));
  }
  const factor =
    known.num === known.den
      ? integer(n)
      : quotient(sub(one, power(n)), sub(one, known));
  if (factor.num === 0n)
    return target.num === 0n ? many("cancelled") : no("impossibleSum");
  if (!target.num) return no("zeroTerm");
  return finite("sum", asRoot(quotient(target, factor)));
}
