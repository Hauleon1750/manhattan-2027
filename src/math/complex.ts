import { fraction, isZero, v, validInput, type Vec } from "./vectors.ts";

export const complexOps = [
  "add",
  "subtract",
  "multiply",
  "divide",
  "conjugate",
  "power",
] as const;
export type ComplexOp = (typeof complexOps)[number];
export type Operand = "a" | "b";
export const maxExponent = 999999;
const units = 1_000_000n;
const scale = units * units;
const tick = (n: number) => BigInt(Math.round(n * 1e6));

export function classify(z: Vec) {
  if (!z.y) return z.x ? "real" : "zero";
  return z.x ? "imaginary" : "pure";
}
export function locationOf(z: Vec) {
  if (!z.y) return !z.x ? "原点" : z.x > 0 ? "正实轴" : "负实轴";
  if (!z.x) return z.y > 0 ? "正虚轴" : "负虚轴";
  if (z.y > 0) return z.x > 0 ? "第一象限" : "第二象限";
  return z.x < 0 ? "第三象限" : "第四象限";
}

const cycle = [v(1, 0), v(0, 1), v(-1, 0), v(0, -1)];
export function iPower(n: number) {
  if (!Number.isInteger(n) || n < 0 || n > maxExponent)
    throw new RangeError("指数限 0 到 999999 的整数。");
  const remainder = n % 4;
  return { cycles: Math.floor(n / 4), remainder, value: cycle[remainder] };
}

function describe(z: Vec) {
  const re = tick(z.x),
    im = tick(z.y);
  return {
    re,
    im,
    square: re * re + im * im,
    modulus: Math.hypot(z.x, z.y),
    conjugate: v(z.x, -z.y),
    kind: classify(z),
    location: locationOf(z),
  } as const;
}

// Keep a common denominator all the way through the algebraic steps.
// A product unit is 10^-12, including the rationalized numerator of a quotient.
const parts = (re: bigint, im: bigint, den = scale) => ({ re, im, den });
export type ComplexParts = ReturnType<typeof parts>;

export function solveComplex(
  op: ComplexOp,
  values: readonly number[],
  focus: Operand = "a",
  exponent = 1,
) {
  if (values.length !== 4 || !values.every(validInput))
    throw new RangeError("请输入四个 −100 到 100 的数，最多六位小数。");
  const a = v(values[0], values[1]),
    b = v(values[2], values[3]);
  const first = describe(a),
    second = describe(b);
  const sameReal = a.x === b.x,
    sameImag = a.y === b.y;
  const power = iPower(exponent);
  const unary = op === "conjugate" || op === "power";
  const useSecond = unary && focus === "b";
  const source = useSecond ? b : a,
    selected = useSecond ? second : first;
  const { re: x, im: y } = first,
    { re: u, im: w } = second;

  function evaluate() {
    switch (op) {
      case "add":
        return parts((x + u) * units, (y + w) * units);
      case "subtract":
        return parts((x - u) * units, (y - w) * units);
      case "multiply":
        return parts(x * u - y * w, x * w + y * u);
      case "divide":
        return second.square === 0n
          ? null
          : parts(x * u + y * w, y * u - x * w, second.square);
      case "conjugate":
        return parts(selected.re * units, -selected.im * units);
      case "power": {
        const r = BigInt(power.value.x),
          s = BigInt(power.value.y);
        return parts(
          (selected.re * r - selected.im * s) * units,
          (selected.re * s + selected.im * r) * units,
        );
      }
      default:
        throw new RangeError("请选择一种复数运算。");
    }
  }
  function transform() {
    if (op === "power") return { degrees: power.remainder * 90, scale: 1 };
    if ((op !== "multiply" && op !== "divide") || isZero(b)) return null;
    const angle = (Math.atan2(b.y, b.x) * 180) / Math.PI;
    return op === "multiply"
      ? { degrees: angle, scale: second.modulus }
      : { degrees: angle ? -angle : 0, scale: 1 / second.modulus };
  }

  const exact = evaluate();
  const quotient =
    op === "divide" && exact
      ? {
          real: fraction(exact.re, exact.den),
          imag: fraction(exact.im, exact.den),
        }
      : null;
  const c = quotient
    ? v(quotient.real.value, quotient.imag.value)
    : exact
      ? v(Number(exact.re) / Number(scale), Number(exact.im) / Number(scale))
      : null;
  return {
    op,
    a,
    b,
    c,
    first,
    second,
    sameReal,
    sameImag,
    equal: sameReal && sameImag,
    focus,
    source,
    selected,
    exponent,
    power,
    exact,
    quotient,
    rotation: transform(),
  };
}
export type ComplexState = ReturnType<typeof solveComplex>;
