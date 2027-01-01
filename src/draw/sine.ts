import { formulaTerms, radianText, type Sine } from "../math/sine.ts";
import { numberText } from "../math/transform.ts";
import { blue, dot, green, label, line, rust, svg } from "./svg.ts";
import { wavePath } from "./wave.ts";

export const initialView = { base: true, image: true, selected: 0 };
const turn = 2 * Math.PI;

export function sinePlane(
  width: number,
  m: Sine,
  view = initialView,
  compact = false,
  frameHeight?: number,
) {
  // The tick rows and the numbered extrema need 82 logical pixels between
  // them. Keep at least 70 more for the curve on short landscape screens.
  const height = compact
    ? 154
    : Math.max(152, frameHeight ?? Math.min(356, Math.max(185, width * 0.63)));
  const left = compact ? 4 : 34,
    right = width - (compact ? 4 : 12);
  // Keep a full text row between the numbered peaks/troughs and axis labels.
  const top = compact ? 13 : 34,
    bottom = height - (compact ? 13 : 48);
  const points = view.image ? m.points : [];
  // Keep zero in view while there is room. Pan only when a marked point
  // would leave the frame, and keep the five points at least 1/9 width apart.
  let span = 1.25 * turn,
    center = 0;
  if (points.length && m.period) {
    span = Math.max(1.55 * m.period, Math.min(turn, 2.2 * m.period));
    const a = points[0].x,
      b = points[4].x;
    center = Math.max(
      Math.max(a, b) - 0.41 * span,
      Math.min(0, Math.min(a, b) + 0.41 * span),
    );
  }
  const start = center - span / 2;
  const X = (x: number) => left + ((x - start) * (right - left)) / span;
  const lo = view.image ? m.minimum : -1,
    hi = view.image ? m.maximum : 1;
  const low = view.base ? Math.min(-1, lo) : lo,
    high = view.base ? Math.max(1, hi) : hi;
  const scale = (bottom - top) / (high - low || 2);
  const Y = (y: number) => (top + bottom) / 2 - (y - (low + high) / 2) * scale;
  // Do not sample millions of reference periods as a false low-frequency wave.
  const dense = view.base && ((right - left) * turn) / span < 12;
  return {
    height,
    left,
    right,
    top,
    bottom,
    points,
    start,
    span,
    X,
    Y,
    scale,
    low,
    high,
    dense,
  };
}

export function sineGraph(
  width: number,
  m: Sine,
  view = initialView,
  compact = false,
  frameHeight?: number,
) {
  const {
    height,
    left,
    right,
    top,
    bottom,
    points,
    start,
    span,
    X,
    Y,
    scale,
    low,
    high,
    dense,
  } = sinePlane(width, m, view, compact, frameHeight);
  const grid = "var(--grid)",
    muted = "var(--muted)";
  let s = "",
    ticks = "";
  const xs = points.length
    ? points.map((p) => p.x)
    : [-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI];
  const spacing = Math.abs(X(xs[1]) - X(xs[0]));
  if (X(0) >= left && X(0) <= right)
    s += line(X(0), top - 8, X(0), bottom + 10, "var(--axis)", 1.25);
  for (const [i, x] of xs.entries()) {
    const axis = points.length && i % 2 === 1;
    s += line(
      X(x),
      top - 8,
      X(x),
      bottom + 10,
      axis ? rust : grid,
      1.1,
      axis ? "4 5" : "",
    );
    const text = radianText(x);
    ticks += label(
      X(x),
      height - 5,
      text.length * 7 + 2 < spacing ? text : "x" + "₁₂₃₄₅"[i],
      muted,
      12,
    );
  }
  if (Y(0) >= top - 8 && Y(0) <= bottom + 10)
    s += line(left, Y(0), right, Y(0), "var(--axis)", 1.3);
  const ys = new Set([high, low]);
  if (view.image) ys.add(points.length ? m.k : m.minimum);
  const marked: number[] = [];
  for (const y of ys) {
    if (y)
      s += line(
        left,
        Y(y),
        right,
        Y(y),
        points.length && m.k === y ? "var(--axis)" : grid,
        1,
        m.k === y ? "3 4" : "",
      );
    if (marked.some((v) => Math.abs(Y(y) - v) < 16)) continue;
    marked.push(Y(y));
    const text = numberText(y);
    const index = points.findIndex((p) => p.y === y);
    const short = index < 0 ? "常值" : "y" + "₁₂₃₄₅"[index];
    ticks += label(15, Y(y) + 4, text.length <= 4 ? text : short, muted, 12);
  }
  if (dense) {
    s += `<rect class="base-band" x="${left}" width="${right - left}" y="${Y(1)}" height="${2 * scale}" fill="${blue}" opacity=".16" stroke="none"/>`;
  }
  if (view.image) {
    const d = m.period
      ? wavePath(
          left,
          right,
          Y(m.k),
          scale * m.a,
          m.omega * start + m.phi,
          m.omega * span,
        )
      : `M${left} ${Y(m.minimum)} H${right}`;
    s += `<path class="image-curve" d="${d}" stroke="${green}" stroke-width="3"/>`;
  }
  if (view.base && !dense) {
    const d = wavePath(left, right, Y(0), scale, start, span);
    s += `<path class="base-curve" d="${d}" stroke="${blue}" stroke-width="2.3" stroke-dasharray="6 4"/>`;
  }
  for (const [i, p] of points.entries()) {
    const x = X(p.x),
      y = Y(p.y),
      active = !compact && i === view.selected;
    s += `<g class="sine-point${active ? " selected" : ""}">`;
    if (active) s += dot(x, y, rust, false, 7.3);
    s += dot(x, y, active ? rust : green, true, compact ? 2.4 : 3.3) + "</g>";
    ticks += label(
      x,
      y + (p.y < m.k ? 22 : -13),
      i + 1,
      active ? rust : green,
      13,
    );
  }
  if (!compact) {
    ticks +=
      label(width - 6, height - 5, "x", muted, 13) +
      label(15, 17, "y", muted, 13);
    s += '<g class="ticks">' + ticks + "</g>";
  }
  const desc = [
    view.base && (dense ? "蓝色带表示过密的原函数" : "蓝色虚线为 y = sin x"),
    view.image && "绿色实线为" + formulaTerms(m).join(""),
    points.length && !compact && "圆环标出第" + (view.selected + 1) + "点",
  ]
    .filter(Boolean)
    .join("，");
  return svg(width, height, s, desc || "两条曲线均已隐藏");
}
