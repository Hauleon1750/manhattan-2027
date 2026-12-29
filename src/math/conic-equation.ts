import { perfectRoot, surdValue, type Line } from "./analytic.ts";
import { fraction, v, type Vec } from "./vectors.ts";

// The laboratory uses centred conics with their axes parallel to x and y.
// Clearing the input denominators gives A x² + B y² + C x + D y + E = 0.
export interface ConicEquation {
  A: bigint;
  B: bigint;
  C: bigint;
  D: bigint;
  E: bigint;
}
const sq = (n: bigint) => n * n;
const abs = (n: bigint) => (n < 0n ? -n : n);
function gcd(u: bigint, v: bigint) {
  u = abs(u);
  v = abs(v);
  while (v) {
    [u, v] = [v, u % v];
  }
  return u;
}

function substitute(q: ConicEquation, line: Line) {
  // Express the dependent coordinate as (m r + n)/d. For vertical lines
  // use r = y and x = n/d. No infinite slope is ever constructed.
  const vertical = line.b === 0n;
  const { A: x, B: y, C: h, D: j, E } = q;
  const A = vertical ? y : x,
    B = vertical ? x : y,
    C = vertical ? j : h,
    D = vertical ? h : j;
  let d = vertical ? line.a : line.b,
    m = vertical ? 0n : -line.a,
    n = -line.c;
  if (d < 0n) {
    d = -d;
    m = -m;
    n = -n;
  }
  const variable: "x" | "y" = vertical ? "y" : "x";
  const leading = A * d * d + B * m * m;
  const first = 2n * B * m * n + C * d * d + D * m * d;
  const constant = B * n * n + D * n * d + E * d * d;
  // Normalise the coefficients once. The displayed discriminant always
  // belongs to this exact same polynomial, including after common factors.
  const divisor =
    gcd(gcd(leading, first), constant) *
    ((leading || first || constant) < 0n ? -1n : 1n);
  if (!divisor) throw new RangeError("非退化圆锥曲线不能包含整条直线。");
  return {
    vertical,
    m,
    n,
    d,
    q: { A, B, C, D, E },
    leading,
    coefficients: {
      A: leading / divisor,
      B: first / divisor,
      C: constant / divisor,
      variable,
    },
  };
}
type Section = ReturnType<typeof substitute>;

// The locus of secants among parallel lines follows directly by expanding
// the discriminant in the intercept n, before substituting its current value.
// With k=m/d it is (C+Dk)²−4(A+Bk²)E + 4(BkC−AD)n − 4ABn².
function parallelChords({ q, leading, m, d }: Section) {
  const { A, B, C, D, E } = q;
  const squared = A * B !== 0n;
  if (!leading)
    return {
      kind: squared ? ("asymptote" as const) : ("linear" as const),
      threshold: null,
      operator: null,
      squared,
      extreme: "none" as const,
      bound: null,
    };
  const varying = squared ? -A * B * d * d : (B * m * C - A * D * d) * d;
  const threshold = fraction(
    4n * leading * E - sq(C * d + D * m),
    4n * varying,
  );
  const operator = varying > 0n ? (">" as const) : ("<" as const);
  // For an ellipse the longest parallel chord passes through its centre.
  // A hyperbola has a shortest parallel chord only when n=0 is a secant.
  const central = squared && (operator === "<" || threshold.num < 0n);
  const bound = central
    ? 2 * Math.sqrt(fraction(-E * (d * d + m * m), leading).value)
    : null;
  const extreme = central
    ? operator === "<"
      ? ("max" as const)
      : ("min" as const)
    : ("none" as const);
  return {
    kind: "quadratic" as const,
    threshold,
    operator,
    squared,
    extreme,
    bound,
  };
}

function intersections({ coefficients, m, n, d, vertical }: Section) {
  const { A, B, C } = coefficients;
  const noPair = {
    coefficients,
    sum: null,
    product: null,
    chord: null,
    chordSquared: null,
    mid: null,
  };
  const point = (r: number, u: number) => (vertical ? v(u, r) : v(r, u));
  const rational = (r: bigint, h: bigint) => {
    const a = fraction(r, h),
      b = fraction(m * r + n * h, d * h);
    return vertical ? { x: b, y: a } : { x: a, y: b };
  };
  if (!A) {
    // A line parallel to the axis, or parallel to an asymptote, can meet
    // the curve just once without tangency. The exact asymptote never meets it.
    if (!B)
      return {
        ...noPair,
        type: "constant" as const,
        degree: 0 as const,
        delta: null,
        points: [] as Vec[],
        exact: [],
      };
    const p = rational(-C, B);
    return {
      ...noPair,
      type: "linear" as const,
      degree: 1 as const,
      delta: null,
      points: [v(p.x.value, p.y.value)],
      exact: [p],
    };
  }
  const delta = B * B - 4n * A * C;
  const base = { ...noPair, degree: 2 as const, delta };
  if (delta < 0n)
    return { ...base, type: "empty" as const, points: [] as Vec[], exact: [] };
  const sum = fraction(-B, A),
    product = fraction(C, A);
  const h = 2n * A;
  if (!delta) {
    const p = rational(-B, h);
    return {
      ...base,
      type: "touch" as const,
      sum,
      product,
      points: [v(p.x.value, p.y.value)],
      exact: [p],
    };
  }
  // Compute each coordinate using its own surd. Back-substitution with a
  // rounded root would erase a tiny coordinate in a near-cancelling sum.
  const root = perfectRoot(delta);
  const exact =
    root === null ? null : [rational(-B - root, h), rational(-B + root, h)];
  const points = exact
    ? exact.map(({ x, y }) => v(x.value, y.value))
    : [-1n, 1n].map((s) =>
        point(
          surdValue(-B, s, delta, h),
          surdValue(n * h - m * B, s * m, delta, h * d),
        ),
      );
  const mid = point(
    Number(-B) / Number(h),
    Number(n * h - m * B) / Number(h * d),
  );
  const chordSquared = fraction(delta * (d * d + m * m), sq(A * d));
  return {
    ...base,
    type: "two" as const,
    sum,
    product,
    mid,
    chordSquared,
    chord: Math.sqrt(chordSquared.value),
    points,
    exact,
  };
}
export function sectionOf(q: ConicEquation, line: Line) {
  const sub = substitute(q, line);
  return { result: intersections(sub), family: parallelChords(sub) };
}
export type SectionResult = ReturnType<typeof intersections>;
