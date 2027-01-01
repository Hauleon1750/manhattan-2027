import { functionValue, validParameter, ticks, scale } from "./derivative.ts";
import { combine, type Interval } from "./sets.ts";
import {
  decimalNumber,
  expOrdinate,
  logOrdinate,
  logPeak,
} from "./extrema-decimal.ts";
import { fraction, type Fraction } from "./vectors.ts";

// a, observation x and the two unordered bounds u,v.
export const families = {
  quadratic: { name: "二次", initial: [1, 0, -1, 3] },
  cubic: { name: "三次", initial: [1, 0.5, -2, 2] },
  quartic: { name: "四次", initial: [1, 0.5, -1.5, 1.5] },
  absolute: { name: "绝对值", initial: [1, 0, -2, 1] },
  exp: { name: "指数", initial: [1, 0.5, -2, 1] },
  log: { name: "对数", initial: [1, 2, 0.5, 3] },
  reciprocal: { name: "反比例", initial: [1, 1, -2, 2] },
  hole: { name: "约分式", initial: [1, 1, -1, 2] },
} as const;
export type Family = keyof typeof families;
export type Sign = -1 | 0 | 1;
export type Cell = { interval: Interval; sign: Sign };
type CutKind = "stationary" | "gap" | "corner";
interface CutSpec {
  x: number;
  kind: CutKind;
  order: number;
}
export interface Cut extends CutSpec {
  left: Sign | null;
  right: Sign;
  role: "valley" | "peak" | "flat" | "gap";
  y: number | null;
  exact: Fraction | null;
  decimal?: bigint;
}
export interface Trend {
  id: Family;
  a: number;
  domain: Interval[];
  cuts: Cut[];
  roots: number[] | "all";
  cells: Cell[];
  trends: Cell[];
}

const integer = (x: number) => BigInt(ticks(x));
const S = BigInt(scale);
const signed = (v: number) => (Math.sign(v) || 0) as Sign;
const open = (l: number, r: number): Interval => ({
  l,
  r,
  lc: false,
  rc: false,
});
const gap = (x: number): CutSpec => ({ kind: "gap", x, order: 0 });
const zero = (x: number, order = 1): CutSpec => ({
  kind: "stationary",
  x,
  order,
});

// Arbitrary graph abscissas. The domain check precedes any simplification.
export function samplePair(
  id: Family,
  a: number,
  x: number,
): [number | null, number | null] {
  switch (id) {
    case "quadratic":
      return [x * (a * x - 2), 2 * (a * x - 1)];
    case "cubic":
      return [x * (x * x - 3 * a), 3 * (x * x - a)];
    case "quartic":
      return [x * x * (x * x - 2 * a), 4 * x * (x * x - a)];
    case "absolute":
      return [
        1 + a * Math.abs(x),
        a === 0 ? 0 : x === 0 ? null : a * Math.sign(x),
      ];
    case "exp": {
      const e = functionValue("exp", x)!;
      return [(x - a) * e, (x + 1 - a) * e];
    }
    case "log": {
      const y = functionValue("log", x);
      return y === null ? [null, null] : [y - a * x, 1 / x - a];
    }
    case "reciprocal": {
      const r = functionValue("reciprocal", x);
      return r === null ? [null, null] : [a * r, -a * r * r];
    }
    case "hole":
      return x === a ? [null, null] : [x + a, 1];
  }
}

// Exact decimal operands are evaluated before any rounding for display.
function exactPair(
  id: Family,
  a: number,
  x: number,
): [Fraction | null, Fraction | null] {
  const A = integer(a),
    X = integer(x);
  switch (id) {
    case "quadratic":
      return [
        fraction(X * (A * X - 2n * S * S), S ** 3n),
        fraction(2n * (A * X - S * S), S * S),
      ];
    case "cubic":
      return [
        fraction(X * (X * X - 3n * A * S), S ** 3n),
        fraction(3n * (X * X - A * S), S * S),
      ];
    case "quartic":
      return [
        fraction(X * X * (X * X - 2n * A * S), S ** 4n),
        fraction(4n * X * (X * X - A * S), S ** 3n),
      ];
    case "absolute":
      return [
        fraction(S * S + A * (X < 0n ? -X : X), S * S),
        X === 0n && A !== 0n ? null : fraction(X < 0n ? -A : A, S),
      ];
    case "reciprocal":
      return X === 0n
        ? [null, null]
        : [fraction(A, X), fraction(-A * S, X * X)];
    case "hole":
      return X === A ? [null, null] : [fraction(X + A, S), fraction(1n, 1n)];
    case "exp":
      return X === 0n
        ? [fraction(-A, S), fraction(S - A, S)]
        : [X === A ? fraction(0n, 1n) : null, null];
    case "log":
      return X <= 0n
        ? [null, null]
        : [X === S ? fraction(-A, S) : null, fraction(S * S - A * X, S * X)];
  }
}

function cutValue(
  id: Family,
  a: number,
  c: CutSpec,
): [number | null, Fraction | null, bigint?] {
  if (c.kind === "gap") return [null, null];
  const x = c.x,
    A = integer(a);
  let exact: Fraction | null = null;
  if (id === "quadratic") exact = fraction(-S, A);
  else if (id === "quartic") exact = fraction(x === 0 ? 0n : -A * A, S * S);
  else if (validParameter(x)) exact = exactPair(id, a, x)[0];
  if (exact) return [exact.value, exact];
  // Substitute the root relation before evaluating a non-decimal root.
  if (id === "cubic") return [-2 * a * x, null];
  if (id === "log") {
    const decimal = logPeak(A);
    return [decimalNumber(decimal), null, decimal];
  }
  return [-Math.exp(x), null, expOrdinate(A, A - S)];
}

function root(a: number) {
  const r = Math.sqrt(ticks(a) * scale);
  return Number.isInteger(r) ? r / scale : Math.sqrt(a);
}

// Each entry is the sign on an open cell, read from the factored derivative.
// null excludes a cell outside the domain. No probe or plot sample is used.
function chart(id: Family, a: number): [CutSpec[], (Sign | null)[]] {
  const s = signed(a),
    opposite = signed(-a);
  switch (id) {
    case "quadratic":
      return a === 0 ? [[], [-1]] : [[zero(scale / ticks(a))], [opposite, s]];
    case "cubic": {
      if (a < 0) return [[], [1]];
      if (a === 0) return [[zero(0, 2)], [1, 1]];
      const r = root(a);
      return [
        [zero(-r), zero(r)],
        [1, -1, 1],
      ];
    }
    case "quartic": {
      if (a <= 0) return [[zero(0, a === 0 ? 3 : 1)], [-1, 1]];
      const r = root(a);
      return [
        [zero(-r), zero(0), zero(r)],
        [-1, 1, -1, 1],
      ];
    }
    case "absolute":
      return a === 0
        ? [[], [0]]
        : [[{ kind: "corner", x: 0, order: 0 }], [opposite, s]];
    case "exp":
      return [[zero((ticks(a) - scale) / scale)], [-1, 1]];
    case "log":
      return a > 0
        ? [
            [gap(0), zero(scale / ticks(a))],
            [null, 1, -1],
          ]
        : [[gap(0)], [null, 1]];
    case "reciprocal":
      return [[gap(0)], [opposite, opposite]];
    case "hole":
      return [[gap(a)], [1, 1]];
  }
}

export function analyzeTrend(id: Family, a: number): Trend {
  if (!Object.hasOwn(families, id) || !validParameter(a))
    throw new RangeError("请选择函数，参数 a 限 ±4，最多六位小数。");
  const [spec, signs] = chart(id, a);
  const cuts = spec.map((c, i): Cut => {
    const left = signs[i],
      right = signs[i + 1]!;
    const role =
      c.kind === "gap"
        ? "gap"
        : left === right
          ? "flat"
          : right > 0
            ? "valley"
            : "peak";
    const [y, exact, decimal] = cutValue(id, a, c);
    return { ...c, left, right, role, y, exact, decimal };
  });
  const domain = [open(id === "log" ? 0 : -Infinity, Infinity)];
  if (id === "hole" || id === "reciprocal") {
    const x = cuts[0].x;
    domain.splice(
      0,
      1,
      ...combine(domain[0], { l: x, r: x, lc: true, rc: true }, 2),
    );
  }
  const cells: Cell[] = [],
    trends: Cell[] = [];
  signs.forEach((sign, i) => {
    if (sign === null) return;
    const before = cuts[i - 1],
      after = cuts[i];
    const interval = open(before?.x ?? -Infinity, after?.x ?? Infinity);
    cells.push({ interval, sign });
    const rc = !!after && after.kind !== "gap";
    if (before?.role === "flat") {
      // A single stationary point does not break strict monotonicity.
      const last = trends[trends.length - 1].interval;
      last.r = interval.r;
      last.rc = rc;
    } else
      trends.push({
        sign,
        interval: { ...interval, lc: !!before && before.kind !== "gap", rc },
      });
  });
  const roots = cells.every((c) => c.sign === 0)
    ? "all"
    : cuts.filter((c) => c.kind === "stationary").map((c) => c.x);
  return { id, a, domain, cuts, cells, trends, roots };
}

export function pointAt(m: Trend, x: number) {
  const { id, a } = m;
  const cut = m.cuts.find((c) => c.x === x);
  if (cut)
    return {
      x,
      cut,
      y: cut.y,
      d: cut.kind === "stationary" ? 0 : null,
      exact: cut.exact,
      decimal: cut.decimal,
      slope: cut.kind === "stationary" ? fraction(0n, 1n) : null,
    };
  if (!validParameter(x)) throw new RangeError("观察点限 ±4，最多六位小数。");
  const [exact, slope] = exactPair(id, a, x);
  // Only transcendental readings need extra decimal digits. The graph still
  // uses samplePair at arbitrary abscissas, without BigInt series evaluation.
  let decimal: bigint | undefined;
  if (!exact && id === "exp") decimal = expOrdinate(integer(a), integer(x));
  if (!exact && id === "log" && x > 0)
    decimal = logOrdinate(integer(a), integer(x));
  const y =
    decimal === undefined ? (exact?.value ?? null) : decimalNumber(decimal);
  // x+1−a is an exact difference on the input grid, even next to a turn.
  const d =
    slope?.value ??
    (id === "exp"
      ? ((ticks(x) + scale - ticks(a)) / scale) * Math.exp(x)
      : null);
  return { x, cut, y, d, exact, slope, decimal };
}
export type TrendPoint = ReturnType<typeof pointAt>;
