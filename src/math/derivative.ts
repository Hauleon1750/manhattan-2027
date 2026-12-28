import { fraction, type Fraction } from "./vectors.ts";

export const presets = {
  linear: { formula: "2x + 1", rule: "2", initial: [0, 1] },
  square: { formula: "x²", rule: "2x", initial: [1, 1] },
  cube: { formula: "x³", rule: "3x²", initial: [-1, 1.5] },
  reciprocal: { formula: "1/x", rule: "−1/x²", initial: [1, 1] },
  exp: { formula: "eˣ", rule: "eˣ", initial: [0, 1] },
  log: { formula: "ln x", rule: "1/x", initial: [1, 1] },
  sin: { formula: "sin x", rule: "cos x", initial: [0, 1.5] },
  absolute: { formula: "|x|", rule: "x/|x|（x ≠ 0）", initial: [0, 1] },
} as const;
export type DerivativeId = keyof typeof presets;
export type Side = -1 | 1;
export const scale = 1_000_000;
const unit = BigInt(scale);
export const ticks = (x: number) => Math.round(x * scale);
export const validParameter = (n: number, i = 0) =>
  Number.isFinite(n) &&
  Math.abs(n) <= (i === 0 ? 4 : 8) &&
  ticks(n) / scale === n;

// The sampler accepts arbitrary abscissas. Only user inputs use the decimal grid.
export function functionValue(id: DerivativeId, x: number): number | null {
  switch (id) {
    case "linear":
      return 2 * x + 1;
    case "square":
      return x * x;
    case "cube":
      return x * x * x;
    case "reciprocal":
      return x === 0 ? null : 1 / x;
    case "exp":
      return Math.exp(x);
    case "log":
      return x > 0 ? Math.log(x) : null;
    case "sin":
      return Math.sin(x);
    case "absolute":
      return Math.abs(x);
  }
}

export interface Reading {
  value: number;
  exact: Fraction | null;
}
function rational(n: bigint, d = 1n): Reading {
  const exact = fraction(n, d);
  return { exact, value: exact.value };
}
const approximate = (value: number): Reading => ({ value, exact: null });

function ordinate(id: DerivativeId, x: number) {
  const t = BigInt(ticks(x));
  switch (id) {
    case "linear":
      return rational(2n * t + unit, unit);
    case "square":
      return rational(t * t, unit ** 2n);
    case "cube":
      return rational(t ** 3n, unit ** 3n);
    case "absolute":
      return rational(t < 0n ? -t : t, unit);
    case "reciprocal":
      return t === 0n ? null : rational(unit, t);
    case "exp":
      if (x === 0) return rational(1n);
      break;
    case "log":
      if (x === 1) return rational(0n);
      break;
    case "sin":
      if (x === 0) return rational(0n);
      break;
  }
  const y = functionValue(id, x);
  return y === null ? null : approximate(y);
}

// No sampling increment enters the analytic derivative.
function slope(id: DerivativeId, x: number) {
  const t = BigInt(ticks(x));
  switch (id) {
    case "linear":
      return rational(2n);
    case "square":
      return rational(2n * t, unit);
    case "cube":
      return rational(3n * t * t, unit ** 2n);
    case "absolute":
      return t === 0n ? null : rational(t > 0n ? 1n : -1n);
    case "reciprocal":
      return t === 0n ? null : rational(-unit * unit, t * t);
    case "log":
      return t <= 0n ? null : rational(unit, t);
    case "exp":
      return x === 0 ? rational(1n) : approximate(Math.exp(x));
    case "sin":
      return x === 0 ? rational(1n) : approximate(Math.cos(x));
  }
}

function change(
  id: DerivativeId,
  x: number,
  q: number,
  h: number,
  pY: Reading,
  qY: Reading,
) {
  if (!h) return rational(0n);
  const a = pY.exact,
    b = qY.exact;
  if (a && b) return rational(b.num * a.den - a.num * b.den, b.den * a.den);
  // Avoid subtracting nearly equal ordinates. For log close to its boundary,
  // use the positive endpoint ratio instead of forming 1 + h/x near zero.
  if (id === "exp") return approximate(pY.value * Math.expm1(h));
  if (id === "log")
    return approximate(
      Math.abs(h) < x / 2 ? Math.log1p(h / x) : Math.log(q / x),
    );
  const mid = (ticks(x) + ticks(q)) / (2 * scale);
  return approximate(2 * Math.cos(mid) * Math.sin(h / 2));
}

function offset(y: Reading, x: number, k: Reading) {
  const a = y.exact,
    b = k.exact;
  if (a && b)
    return rational(
      a.num * b.den * unit - b.num * a.den * BigInt(ticks(x)),
      a.den * b.den * unit,
    );
  return approximate(y.value - k.value * x);
}

export function analyzeDerivative(id: DerivativeId, x: number, h: number) {
  if (
    !Object.hasOwn(presets, id) ||
    !validParameter(x) ||
    !validParameter(h, 1)
  )
    throw new RangeError("请选择函数，横坐标限 ±4，增量限 ±8，最多六位小数。");
  const q = (ticks(x) + ticks(h)) / scale;
  const pY = ordinate(id, x),
    qY = ordinate(id, q);
  const delta = pY && qY ? change(id, x, q, h, pY, qY) : null;
  const secant =
    delta && h !== 0
      ? delta.exact
        ? rational(delta.exact.num * unit, delta.exact.den * BigInt(ticks(h)))
        : approximate(delta.value / h)
      : null;
  const derivative = slope(id, x);
  return {
    id,
    x,
    h,
    q,
    pY,
    qY,
    delta,
    secant,
    derivative,
    intercept: pY && derivative ? offset(pY, x, derivative) : null,
    corner: id === "absolute" && x === 0,
    crossesBreak: id === "reciprocal" && x * q < 0,
  };
}
export type DerivativeState = ReturnType<typeof analyzeDerivative>;

// Keep every displayed increment representable in both the field and slider.
// Never let a demonstration jump across x = 0 or silently evaluate 0/0.
export function approachSteps(id: DerivativeId, x: number, side: Side) {
  if (functionValue(id, x) === null) return [];
  const restricted = (id === "log" || id === "reciprocal") && side * x < 0;
  const cap = restricted ? Math.abs(ticks(x)) - 1 : scale;
  return [scale, 500000, 200000, 100000, 50000, 20000, 10000, 1000, 100, 10, 1]
    .filter((t) => t <= cap)
    .map((t) => (side * t) / scale);
}
