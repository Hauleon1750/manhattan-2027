import {
  circleAt,
  intersectCircles,
  intersectLineCircle,
  intersectLines,
  lineThrough,
  projectPoint,
  tangentLines,
} from "./analytic.ts";
import { v } from "./vectors.ts";

export const lineModes = ["lineCircle", "lines", "circles", "tangent"] as const;
export type LineMode = (typeof lineModes)[number];
export interface LinesInput {
  ab: readonly number[];
  mn: readonly number[];
  c: readonly number[];
  d: readonly number[];
}
// The third coordinate of each circle is the right side of its standard
// equation. Negative values are useful for the no-real-circle case.
export const initialLines: LinesInput = {
  ab: [-5, -5, 7, 4],
  mn: [-3, 4, 3, -4],
  c: [0, 0, 16],
  d: [3, -2, 9],
};

export function solveLines(mode: LineMode, values: LinesInput) {
  const { ab, mn, c, d } = values;
  if (ab.length !== 4 || mn.length !== 4 || c.length !== 3 || d.length !== 3)
    throw new RangeError("每条直线需要两点，每个圆需要圆心和半径平方。");
  const a = v(ab[0], ab[1]),
    b = v(ab[2], ab[3]),
    m = v(mn[0], mn[1]),
    n = v(mn[2], mn[3]);
  const l = lineThrough(a, b),
    k = lineThrough(m, n);
  const first = circleAt(v(c[0], c[1]), c[2]),
    second = circleAt(v(d[0], d[1]), d[2]);
  const state = { a, b, m, n, l, k, c: first, d: second };
  switch (mode) {
    case "lines":
      return {
        ...state,
        mode,
        result: intersectLines(l, k),
        projection: l ? projectPoint(l, m) : null,
      };
    case "circles":
      return { ...state, mode, result: intersectCircles(first, second) };
    case "tangent":
      return { ...state, mode, result: tangentLines(a, first) };
    case "lineCircle":
      return { ...state, mode, result: intersectLineCircle(l, first) };
  }
}
export type LinesState = ReturnType<typeof solveLines>;
