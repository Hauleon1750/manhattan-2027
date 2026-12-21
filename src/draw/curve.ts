import type { Solution } from "../math/curve.ts";
import { line, dot, label, svg, blue, rust } from "./svg.ts";
function step(extent: number, ticks: number) {
  const unit = 10 ** Math.floor(Math.log10(extent / ticks));
  return [1, 2, 5, 10].find((n) => n * unit >= extent / ticks)! * unit;
}
export function graph(
  width: number,
  a: number,
  b: number,
  c: number,
  solution: Solution,
  compact = false,
  local = false,
) {
  const { vertex, roots } = solution;
  const zeros = roots === "all" ? [] : roots;
  const height = compact ? 154 : Math.min(355, Math.max(232, width * 0.62));
  const xmax = local
    ? 5
    : Math.max(
        5,
        ...zeros.map((n) => Math.abs(n) * 1.25),
        Math.abs(vertex?.[0] ?? 0) * 1.3,
      );
  const ymax = local
    ? 6
    : Math.max(6, Math.abs(c) * 1.3, Math.abs(vertex?.[1] ?? 0) * 1.35);
  const sx = (width / 2 - 12) / xmax,
    sy = (height / 2 - 10) / ymax;
  const X = (x: number) => width / 2 + sx * x,
    Y = (y: number) => height / 2 - sy * y;
  let s = "",
    labels = "";
  const dx = step(xmax, compact ? 5 : Math.max(2, Math.floor(width / 86))),
    dy = step(ymax, compact ? 3 : Math.floor(height / 60));
  function tick(n: number) {
    return Math.abs(n) >= 10000 ? n.toExponential(0).replace("+", "") : n;
  }
  for (let i = -Math.floor(xmax / dx); i <= xmax / dx; i++) {
    const x = X(i * dx);
    if (!compact) s += line(x, 0, x, height, "var(--grid)");
    if (i && (!compact || Math.abs(i) <= 3))
      labels += label(x, Y(0) + 17, tick(i * dx));
  }
  for (let i = -Math.floor(ymax / dy); i <= ymax / dy; i++) {
    const y = Y(i * dy);
    if (!compact) s += line(0, y, width, y, "var(--grid)");
    if (i && !compact)
      labels += label(
        X(0) - (Math.abs(i * dy) > 99 ? 24 : 14),
        y + 4,
        tick(i * dy),
      );
  }
  s +=
    line(3, Y(0), width - 5, Y(0)) +
    line(X(0), height - 3, X(0), 4) +
    label(X(0) - 9, Y(0) + 16, "0") +
    label(width - 8, Y(0) - 8, "x") +
    label(X(0) + 12, 14, "y");
  s += `<path d="M${width - 11} ${Y(0) - 4}l6 4-6 4M${X(0) - 4} 10l4-6 4 6"/>`;
  if (vertex)
    s += line(X(vertex[0]), 0, X(vertex[0]), height, rust, 1.25, "4 4");
  // Clip the domain before mapping to pixels. Quadratic Bézier is exact.
  const f = (x: number) => (a * x + b) * x + c;
  let l = -width / (2 * sx),
    r = -l;
  if (vertex) {
    const radius = Math.sqrt(
      Math.max(0, ((Math.sign(a) * height) / (2 * sy) - vertex[1]) / a),
    );
    l = Math.max(l, vertex[0] - radius);
    r = Math.min(r, vertex[0] + radius);
  }
  if (l < r) {
    const mid = (l + r) / 2,
      control = 2 * f(mid) - (f(l) + f(r)) / 2;
    s += `<path d="M${X(l)} ${Y(f(l))} Q${X(mid)} ${Y(control)} ${X(r)} ${Y(f(r))}" stroke="${blue}" stroke-width="2.7"/>`;
  }
  if (vertex) s += dot(X(vertex[0]), Y(vertex[1]), blue, true, compact ? 3 : 4);
  for (const z of zeros) s += dot(X(z), Y(0), rust, true, compact ? 3.5 : 4.3);
  return svg(
    width,
    height,
    s + '<g class="ticks">' + labels + "</g>",
    "函数图像，虚线为二次函数对称轴，棕色圆点表示实零点",
  );
}
