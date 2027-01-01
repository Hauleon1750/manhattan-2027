import { solve, fmt, type Solution } from "./curve.ts";
import { appendCell, formatInterval, type Interval } from "./sets.ts";
import {
  quadraticReadings,
  rootName,
  type QuadraticReadings,
} from "./quadratic-exact.ts";

export const relations = [">", "≥", "<", "≤"] as const;
export type Relation = (typeof relations)[number];
export type InequalitySolution = Solution & {
  intervals: Interval[];
  signs: number[];
  inclusive: boolean;
  positive: boolean;
  exact: QuadraticReadings;
  contains: (x: number) => boolean;
};

export function matchesSign(
  sign: number,
  positive: boolean,
  inclusive: boolean,
) {
  return sign === 0 ? inclusive : sign === (positive ? 1 : -1);
}

export function solveInequality(
  a: number,
  b: number,
  c: number,
  relation: Relation,
): InequalitySolution {
  const solution = solve(a, b, c);
  const exact = quadraticReadings(solution, [a, b, c]);
  const roots = solution.roots === "all" ? [] : solution.roots;
  const positive = relation === ">" || relation === "≥";
  const inclusive = relation === "≥" || relation === "≤";
  // Determine signs analytically. Sampling around a double or tiny root
  // can incorrectly turn a nonzero value into zero through cancellation.
  const right = Math.sign(a || b || c);
  let signs = [right];
  if (roots.length === 2) signs = [right, -right, right];
  else if (roots.length === 1) signs = [a === 0 ? -right : right, right];

  const cuts = [-Infinity, ...roots, Infinity];
  const intervals: Interval[] = [];
  signs.forEach((sign, i) => {
    if (matchesSign(sign, positive, inclusive))
      appendCell(intervals, cuts[i], cuts[i + 1], false);
    if (inclusive && i < roots.length)
      appendCell(intervals, roots[i], roots[i], true);
  });
  // Intervals locate the cells on the plot. A finite decimal probe can have
  // the very same binary64 coordinate as an irrational endpoint.
  function contains(x: number) {
    const sign = exact.signAt(x);
    return sign !== null && matchesSign(sign, positive, inclusive);
  }
  return {
    ...solution,
    signs,
    intervals,
    inclusive,
    positive,
    exact,
    contains,
  };
}

export function solutionText(
  intervals: Interval[],
  solution?: InequalitySolution,
  mode: "exact" | "short" | "indexed" = "exact",
) {
  function endpoint(x: number) {
    if (!solution || solution.roots === "all") return fmt(x);
    const i = solution.roots.indexOf(x);
    if (i < 0) return fmt(x);
    if (mode === "indexed") return rootName(solution.roots.length, i);
    return solution.exact.roots[i][mode];
  }
  return (
    intervals
      .map((interval) => formatInterval(interval, endpoint))
      .join(" ∪ ") || "∅"
  );
}
