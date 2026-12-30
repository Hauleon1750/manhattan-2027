import { combine, contains } from "./sets.ts";
import { pointAt, type Trend, type TrendPoint } from "./extrema.ts";
import { scale, ticks, validParameter } from "./derivative.ts";

export type Candidate = Pick<TrendPoint, "x" | "cut" | "exact" | "decimal"> & {
  source: "left" | "right" | "single" | "inside";
  y: number;
};
export type Bound = {
  status: "value" | "all" | "empty" | "unbounded" | "missing";
  points: Candidate[];
};

const S = BigInt(scale);
const t = (x: number) => BigInt(ticks(x));
const sign = (n: bigint) => (n > 0n ? 1 : n < 0n ? -1 : 0);

// Compare p/q with exp(n/d) using rational lower and upper bounds, where
// p,q,d > 0 and n > 0. Starting at term k the remaining series is bounded
// by a geometric tail: term_k * n / ((k+1)d - n) once the ratio is < 1.
// This distinguishes endpoints on either side of a turn even when their
// displayed values and double-precision values agree.
function compareExp(p: bigint, q: bigint, n: bigint, d: bigint) {
  let sum = 1n,
    den = 1n,
    term = 1n;
  for (let k = 1n; ; k++) {
    const diff = p * den - q * sum;
    if (diff <= 0n) return -1;
    const step = k * d;
    if (step > n && diff * (step - n) >= q * term * n) return 1;
    term *= n;
    sum = sum * step + term;
    den *= step;
  }
}

// Signed squares are strictly increasing as a function of the ordinate.
// For a non-rational cubic turning value ±2a√a this gives exactly ±4a³.
function signedSquare(c: Candidate, a: number) {
  if (c.exact) {
    const { num, den } = c.exact;
    return [num * (num < 0n ? -num : num), den * den];
  }
  return [(c.x < 0 ? 4n : -4n) * t(a) ** 3n, S ** 3n];
}

function compare(m: Trend, p: Candidate, q: Candidate): number {
  if (p.x === q.x) return 0;
  if (p.x < q.x) return -compare(m, q, p);
  if (p.exact && q.exact)
    return sign(p.exact.num * q.exact.den - q.exact.num * p.exact.den);
  if (m.id === "cubic") {
    const [pn, pd] = signedSquare(p, m.a),
      [qn, qd] = signedSquare(q, m.a);
    return sign(pn * qd - qn * pd);
  }
  // The sole critical point of the exponential is a global minimum,
  // and that of the logarithm (if present) is a global maximum.
  if (p.cut) return p.cut.role === "peak" ? 1 : -1;
  if (q.cut) return q.cut.role === "peak" ? -1 : 1;
  const x = t(q.x),
    y = t(p.x),
    a = t(m.a);
  if (m.id === "log") {
    // ln(y/x) ? a(y−x)
    if (a <= 0n) return 1;
    return compareExp(y, x, a * (y - x), S * S);
  }
  // (y−a)e^y − (x−a)e^x has the sign of (a−x)/(a−y) − e^(y−x)
  // when y < a. For x < y and y ≥ a the difference is strictly positive.
  return y >= a ? 1 : compareExp(a - x, a - y, y - x, S);
}

export function analyzeRange(m: Trend, u: number, v: number) {
  if (!validParameter(u) || !validParameter(v))
    throw new RangeError("端点限 ±4，最多六位小数。");
  const l = Math.min(u, v),
    r = Math.max(u, v);
  const domain = m.domain.flatMap((i) =>
    combine(i, { l, r, lc: true, rc: true }, 0),
  );
  const candidates: Candidate[] = [];
  function add(x: number, source: Candidate["source"]) {
    if (!domain.some((i) => contains(i, x))) return;
    const { y, cut, exact, decimal } = pointAt(m, x);
    if (y !== null) candidates.push({ x, source, cut, y, exact, decimal });
  }
  add(l, l === r ? "single" : "left");
  for (const c of m.cuts)
    if (c.x > l && c.x < r && c.kind !== "gap") add(c.x, "inside");
  if (r > l) add(r, "right");
  function extreme(max: boolean): Bound {
    if (!domain.length) return { status: "empty", points: [] };
    if (m.roots === "all") return { status: "all", points: candidates };
    // Explicit one-sided limits at excluded endpoints. A finite excluded
    // limit is distinct from an infinite bound and from an empty domain.
    if (m.id === "log" && l <= 0 && !max)
      return { status: "unbounded", points: [] };
    if (m.id === "reciprocal" && l <= 0 && r >= 0) {
      const positiveSide = max === m.a > 0;
      if (positiveSide ? r > 0 : l < 0)
        return { status: "unbounded", points: [] };
    }
    if (m.id === "hole" && (max ? r : l) === m.a)
      return { status: "missing", points: [] };
    const points: Candidate[] = [];
    for (const c of candidates) {
      const order = points.length
        ? compare(m, c, points[0]) * (max ? 1 : -1)
        : 1;
      if (order > 0) points.length = 0;
      if (order >= 0) points.push(c);
    }
    return { status: "value", points };
  }
  return {
    l,
    r,
    swapped: u > v,
    domain,
    candidates,
    min: extreme(false),
    max: extreme(true),
  };
}
export type RangeResult = ReturnType<typeof analyzeRange>;
