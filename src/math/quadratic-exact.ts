import { coefficientTicks, fmt, type Solution } from "./curve.ts";
import { fraction } from "./vectors.ts";

type Reading = { exact: string; decimal: string; short: string };
export type QuadraticReadings = {
  roots: Reading[];
  delta?: Reading;
  axis?: Reading;
  ordinate?: Reading;
  signAt: (x: number) => -1 | 0 | 1 | null;
};

// Parse the written decimal, including the exponential notation used by
// Number.toString. Never compare a decimal with a rounded drawing coordinate.
function decimalPair(text: string) {
  const [mantissa, exponent = "0"] = text.split("e");
  const [whole, digits = ""] = mantissa.split(".");
  const scale = BigInt(digits.length - Number(exponent));
  const n = BigInt(whole + digits);
  return scale < 0n ? [n * 10n ** -scale, 1n] : [n, 10n ** scale];
}

function ratioText(n: bigint, d: bigint) {
  const { num, den } = fraction(n, d);
  return den === 1n ? String(num) : num + "/" + den;
}

function rational(n: bigint, d: bigint, value: number): Reading {
  const decimal = fmt(value);
  const [p, q] = decimalPair(decimal);
  if (p * d === q * n) return { exact: decimal, short: decimal, decimal };
  const exact = ratioText(n, d);
  // The compact row has to fit two endpoints on small screens. Longer
  // fractions also appear in full in the dedicated algebraic reading.
  return { exact, short: exact.length <= 7 ? exact : decimal, decimal };
}

function gcd(x: bigint, y: bigint) {
  while (y) [x, y] = [y, x % y];
  return x < 0n ? -x : x;
}

export function rootName(count: number, i: number) {
  return count === 1 ? "x₀" : i === 0 ? "x₁" : "x₂";
}

export function quadraticReadings(
  { roots, delta, vertex }: Solution,
  coefficients: readonly [number, number, number],
): QuadraticReadings {
  const [A, B, C] = coefficientTicks(...coefficients).map(BigInt);
  const result: QuadraticReadings = {
    roots: [],
    signAt(x) {
      if (!Number.isFinite(x)) return null;
      const [p, q] = decimalPair(String(x));
      // The multiplier 10⁶ q² is positive, including for negative x.
      const n = A * p ** 2n + B * p * q + C * q ** 2n;
      return n > 0n ? 1 : n < 0n ? -1 : 0;
    },
  };
  if (roots === "all") return result;
  if (!A) {
    if (B) result.roots = [rational(-C, B, roots[0])];
    return result;
  }
  const D = B ** 2n - 4n * A * C;
  result.delta = rational(D, 1_000_000_000_000n, delta!);
  result.axis = rational(-B, 2n * A, vertex![0]);
  result.ordinate = rational(-D, 4_000_000n * A, vertex![1]);
  if (D < 0n) return result;
  if (D === 0n) {
    result.roots = [result.axis];
    return result;
  }

  // Normalize the denominator to be positive, so minus always gives x₁.
  // The floating square root only proposes an integer. The BigInt identity
  // decides whether it really is a square even when D exceeds 2^53.
  const r = BigInt(Math.round(Math.sqrt(Number(D))));
  const den = A > 0n ? 2n * A : -2n * A;
  const mid = A > 0n ? -B : B;
  const g = gcd(gcd(A, B), C);
  result.roots = roots.map((x, i) => {
    if (r ** 2n === D) return rational(mid + (i ? r : -r), den, x);
    const decimal = fmt(x);
    let exact: string;
    if (!B) {
      const squared = ratioText(-C, A);
      exact =
        (i ? "" : "-") +
        "√" +
        (squared.includes("/") ? "(" + squared + ")" : squared);
    } else {
      exact = "(" + mid / g + (i ? "+√" : "−√") + D / g ** 2n + ")/" + den / g;
    }
    return { exact, decimal, short: decimal };
  });
  return result;
}
