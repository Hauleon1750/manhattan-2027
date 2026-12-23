import type { ExpLog } from "../math/exp-log.ts";
import { coordinatePlane } from "./curve.ts";
import { blue, dot, green, label, line, rust, svg } from "./svg.ts";

export type View = "both" | "exp" | "log";
type Point = [number, number];

// Sample once in a square covering both viewports. Reflect the same points
// instead of stepping along the almost vertical part of the logarithm.
function sample(model: ExpLog, limit: number, scale: number) {
  const { a, increasing, exponential, logarithm } = model;
  const edge = logarithm(limit);
  const left = increasing ? -limit : Math.max(-limit, edge);
  const right = increasing ? Math.min(limit, edge) : limit;
  const points: Point[] = [[left, exponential(left)]];
  const curvature = Math.log(a) ** 2;
  function append(x: number, y: number) {
    const [u, v] = points[points.length - 1];
    // Linear interpolation error is bounded by max |f''| times dx² / 8.
    if ((scale * curvature * Math.max(v, y) * (x - u) ** 2) / 8 > 0.18) {
      const mid = (u + x) / 2;
      append(mid, exponential(mid));
      append(x, y);
    } else points.push([x, y]);
  }
  append(0, 1);
  if (right > 1) append(1, a);
  append(right, exponential(right));
  return points;
}

export function expLogGraph(
  width: number,
  model: ExpLog,
  view: View,
  compact = false,
) {
  const height = compact ? 154 : Math.min(414, Math.max(220, width * 0.73));
  const scale = (height / 2 - 10) / 4;
  const { X, Y, grid, labels } = coordinatePlane(
    width,
    height,
    (width / 2 - 12) / scale,
    4,
    compact,
    12,
    9, // Keep the origin label off the diagonal.
  );
  const points = sample(model, width / (2 * scale), scale);
  function path(inverse: boolean) {
    return (
      "M" +
      points
        .map(([t, f]) => (inverse ? X(f) + " " + Y(t) : X(t) + " " + Y(f)))
        .join("L")
    );
  }
  const { a } = model;
  const both = view === "both";
  const showExp = view !== "log",
    showLog = view !== "exp";
  let s = grid;
  if (both) {
    const d = height / 2;
    s +=
      '<g class="mirror-line">' +
      line(width / 2 - d, height, width / 2 + d, 0, rust, 1.6, "6 4") +
      "</g>";
    if (!compact) {
      s += line(X(0), Y(1), X(1), Y(0), rust, 1.4, "2 3");
      if (a <= 4)
        s +=
          '<g class="moving-pair">' +
          line(X(1), Y(a), X(a), Y(1), rust, 1.4, "2 3") +
          "</g>";
    }
  } else {
    s +=
      '<g class="asymptote">' +
      (showExp
        ? line(0, Y(0), width, Y(0), rust, 2, "6 4")
        : line(X(0), 0, X(0), height, rust, 2, "6 4")) +
      "</g>";
  }
  if (showLog)
    s += `<path class="log-curve" d="${path(true)}" stroke="${green}" stroke-width="2.8"/>`;
  if (showExp)
    s += `<path class="exp-curve" d="${path(false)}" stroke="${blue}" stroke-width="2.8" stroke-dasharray="7 4"/>`;
  s +=
    '<g class="ticks">' +
    labels +
    (both && !compact ? label(X(-4) + 34, Y(-4) - 1, "y = x", rust) : "") +
    "</g>";
  // Keep a fixed scale for comparisons. Both diamonds fit for a ≤ 4.
  if (!compact && a <= 4) {
    const diamond = (x: number, y: number, r: number, col: string) =>
      `<path d="M${X(x)} ${Y(y) - r}l${r} ${r} -${r} ${r} -${r} -${r}Z" stroke="${col}" fill="${col === blue ? "var(--paper)" : col}" stroke-width="2"/>`;
    if (showExp) s += diamond(1, a, 7, blue);
    if (showLog) s += diamond(a, 1, 4.5, green);
  }
  if (showExp) s += dot(X(0), Y(1), blue, false, compact ? 3.5 : 4.5);
  if (showLog) s += dot(X(1), Y(0), green, true, compact ? 2.5 : 3.5);
  const description = both
    ? "蓝色虚线为指数函数，绿色实线为对数函数，两者互为反函数，关于直线 y = x 对称"
    : showExp
      ? "指数函数过 (0, 1)，渐近线 y = 0"
      : "对数函数过 (1, 0)，渐近线 x = 0";
  return svg(width, height, s, "底数为 " + a + "，" + description);
}
