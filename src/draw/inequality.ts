import { rootName } from "../math/quadratic-exact.ts";
import {
  matchesSign,
  solutionText,
  type InequalitySolution,
} from "../math/inequality.ts";
import { intervalRow } from "./sets.ts";
import { green, label, line, svg } from "./svg.ts";

// A sign chart shows order, not distance. Give each open cell equal space
// even when the two roots are almost coincident on the function plot.
export function signLine(w: number, solution: InequalitySolution) {
  const { signs, intervals, positive, inclusive } = solution;
  const roots = solution.roots === "all" ? [] : solution.roots;
  const boundaries = [-Infinity, ...roots, Infinity];
  const cell = (w - 32) / signs.length;
  const x = (n: number) => 16 + boundaries.indexOf(n) * cell;
  const y = 30;
  let s = line(10, y, w - 10, y, "var(--axis)", 1.5);
  s += intervalRow(intervals, x, y, green, roots);
  s +=
    label(16, 54, "−∞", "var(--muted)") +
    label(w - 16, 54, "+∞", "var(--muted)");
  signs.forEach((sign, i) => {
    const selected = matchesSign(sign, positive, inclusive);
    s += label(
      16 + cell * (i + 0.5),
      17,
      sign > 0 ? "+" : sign < 0 ? "−" : "0",
      selected ? green : "var(--muted)",
      17,
    );
  });
  roots.forEach((root, i) => {
    const value = solution.exact.roots[i].exact;
    const name = rootName(roots.length, i);
    s += label(x(root), 54, value.length * 10 < cell - 8 ? value : name);
  });
  return svg(
    w,
    60,
    s,
    "解集数轴，按零点分段，解集为 " + solutionText(intervals, solution),
  );
}
