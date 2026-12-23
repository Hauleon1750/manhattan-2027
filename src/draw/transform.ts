import {
  baseFormula,
  formulaTerms,
  transform,
  valueAt,
  type Transform,
} from "../math/transform.ts";
import { coordinatePlane } from "./curve.ts";
import { blue, green, dot, line, svg, rust } from "./svg.ts";

export function transformGraph(
  width: number,
  model: Transform,
  compact = false,
) {
  const height = compact ? 154 : Math.min(360, Math.max(184, width * 0.61));
  const { h, k, b, a, vertex, point } = model;
  // Fit both possible locations of the marked point. Changing a sign alone
  // should never zoom the axes or make an even curve appear to move.
  const xmax = Math.max(5, b ? 1.25 * (Math.abs(h) + 1 / Math.abs(b)) : 0);
  const ymax = Math.max(4, 1.25 * (Math.abs(k) + (b ? Math.abs(a) : 0)));
  const { grid, X, Y, sx, sy, quadraticPath, labels } = coordinatePlane(
    width,
    height,
    xmax,
    ymax,
    compact,
    xmax >= 100 ? 24 : 12,
  );
  function path(state: Transform) {
    const { family, h, k, b, a, vertex } = state;
    if (!vertex) return `M0 ${Y(k)} H${width}`;
    // Intersect both branches with the actual viewport. Evaluate the shifted
    // expression directly, without expanding it into large coefficients.
    const edge = (Math.sign(a) * height) / (2 * sy);
    const rise = (edge - k) / a;
    const radius = (family === "square" ? Math.sqrt(rise) : rise) / Math.abs(b);
    const left = Math.max(-width / (2 * sx), h - radius);
    const right = Math.min(width / (2 * sx), h + radius);
    const f = (x: number) => valueAt(state, x);
    return family === "square"
      ? quadraticPath(left, right, f)
      : `M${X(left)} ${Y(f(left))} L${X(h)} ${Y(k)} L${X(right)} ${Y(f(right))}`;
  }
  const base = transform(model.family, [0, 0, 1, 1]);
  let s = grid;
  if (vertex && h && !compact)
    s += line(X(h), 0, X(h), height, rust, 1.2, "3 5");
  // Render the dashed curve last: the solid stroke still shows through
  // the gaps even when both graphs coincide.
  s += `<path class="image-curve" d="${path(model)}" stroke="${green}" stroke-width="3.3"/>`;
  s += `<path class="base-curve" d="${path(base)}" stroke="${blue}" stroke-width="2.5" stroke-dasharray="7 5"/>`;
  s += '<g class="ticks">' + labels + "</g>";
  // A translated vertex may land exactly at (1,1). Paint both hollow
  // reference marks before the smaller solid marks of the transformed graph.
  s += dot(X(0), Y(0), blue, false, compact ? 4.4 : 5.7);
  const diamond = (x: number, y: number, r: number) =>
    `M${X(x)} ${Y(y) - r}l${r} ${r} -${r} ${r} -${r} -${r}Z`;
  if (!compact)
    s += `<path class="base-point" d="${diamond(1, 1, 7.5)}" stroke="${blue}" fill="var(--paper)" stroke-width="2"/>`;
  if (vertex)
    s +=
      '<g class="image-vertex">' +
      dot(X(h), Y(k), green, true, compact ? 2.2 : 3) +
      "</g>";
  if (!compact && point)
    s += `<path class="image-point" d="${diamond(...point, 5.2)}" fill="${green}" stroke="var(--paper)" stroke-width="1.1"/>`;
  return svg(
    width,
    height,
    s,
    `蓝色虚线为原函数 ${baseFormula(model.family)}，绿色实线为变换后的 ${formulaTerms(model).join("")}` +
      (model.coincident ? "，两图重合" : ""),
  );
}
