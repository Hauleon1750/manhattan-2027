import {
  families,
  samplePair,
  type Trend,
  type TrendPoint,
  type Sign,
} from "../math/extrema.ts";
import type { RangeResult } from "../math/extrema-range.ts";
import { coordinatePlane } from "./curve.ts";
import { labelPlacer } from "./derivative.ts";
import { svg, line, dot, label, blue, green, rust } from "./svg.ts";

export type ViewMode = "both" | "original" | "derivative";
type Row = 0 | 1;
const color = (sign: Sign) => (sign > 0 ? green : sign < 0 ? blue : rust);

// Use one horizontal map. Independent y scales keep the two curves readable
// without treating the sampling window as part of the mathematical domain.
export function plotState(
  width: number,
  height: number,
  m: Trend,
  p: TrendPoint,
  b: RangeResult,
  mode: ViewMode = "both",
  compact = false,
  locked?: number,
) {
  const indices: Row[] =
    mode === "both" ? [0, 1] : [mode === "original" ? 0 : 1];
  const gap = compact ? 6 : 12;
  const h = indices.length === 1 ? height : (height - gap) / 2;
  const cuts = m.cuts.filter((c) => Math.abs(c.x) <= 4);
  const extent =
    locked ??
    Math.max(
      2.05,
      Math.abs(p.x),
      Math.abs(b.l),
      Math.abs(b.r),
      ...cuts.map((c) => Math.abs(c.x)),
    ) * 1.04;
  const rows = indices.map((index, i) => {
    const guide =
      index === 0
        ? [
            ...b.candidates.map((c) => c.y),
            ...cuts.map((c) => c.y ?? 0),
            p.y ?? 0,
          ]
        : [
            p.d ?? 0,
            ...[-1, 0, 1].map((x) => samplePair(m.id, m.a, x)[1] ?? 0),
          ];
    const yMax = Math.max(1, ...guide.map(Math.abs)) * 1.22;
    const axis: [number, number, string][] = [];
    const plane = coordinatePlane(
      width,
      h,
      extent,
      yMax,
      compact,
      18,
      -10,
      (x, y, t) => {
        if (t !== "y" && y <= h - 6) axis.push([x, Math.max(y, 17), String(t)]);
        return "";
      },
    );
    return { ...plane, index, width, height: h, offset: i * (h + gap), axis };
  });
  const { X, sx } = rows[0];
  const inverse = (px: number) => (px - width / 2) / sx;
  return {
    width,
    height,
    extent,
    rows,
    X,
    sx,
    inverse,
    compact,
    domain: b.domain,
  };
}
type Plot = ReturnType<typeof plotState>;
type Panel = Plot["rows"][number];

// On each domain branch split once more at the turns of f′. Each resulting
// arc is monotone, so clipping by bisection cannot lose a narrow extremum.
function turnsOfDerivative(m: Trend) {
  if (m.id === "cubic") return [0];
  if (m.id === "quartic" && m.a > 0) {
    const r = Math.sqrt(m.a / 3);
    return [-r, r];
  }
  return m.id === "exp" ? [m.a - 2] : [];
}

export function trace(
  row: Pick<Panel, "X" | "Y" | "height" | "sy">,
  left: number,
  right: number,
  fn: (x: number) => number,
) {
  const { X, Y, height, sy } = row;
  const ymax = height / (2 * sy);
  const u = fn(left),
    v = fn(right);
  if (Math.min(u, v) > ymax || Math.max(u, v) < -ymax) return "";
  function clip(x: number, other: number, y: number) {
    if (Math.abs(y) <= ymax) return x;
    const direction = Math.sign(y);
    for (let i = 0; i < 70; i++) {
      const mid = (x + other) / 2;
      if (mid === x || mid === other) break;
      if (fn(mid) * direction > ymax) x = mid;
      else other = mid;
    }
    return other;
  }
  const a = clip(left, right, u),
    b = clip(right, left, v);
  if (!(a < b)) return "";
  const py = (x: number) => Y(fn(x));
  function arc(
    l: number,
    r: number,
    yl: number,
    yr: number,
    depth: number,
  ): string {
    const mid = (l + r) / 2,
      ym = py(mid);
    const err = Math.max(
      Math.abs(ym - (yl + yr) / 2),
      Math.abs(py((l + mid) / 2) - (3 * yl + yr) / 4),
      Math.abs(py((mid + r) / 2) - (yl + 3 * yr) / 4),
    );
    if (depth < 48 && err > 0.14)
      return arc(l, mid, yl, ym, depth + 1) + arc(mid, r, ym, yr, depth + 1);
    return " L" + X(r) + " " + yr;
  }
  return "M" + X(a) + " " + py(a) + arc(a, b, py(a), py(b), 0);
}

function curves(f: Plot, row: Panel, m: Trend) {
  const { id, a } = m;
  const derivative = row.index === 1;
  let paths = "";
  for (const { interval, sign } of m.cells) {
    const l = Math.max(interval.l, f.inverse(0)),
      r = Math.min(interval.r, f.inverse(f.width));
    if (l >= r) continue;
    // Use one-sided limits only for tracing the end of a branch. Open
    // circles are drawn separately and these limits never become candidates.
    function value(x: number) {
      if (id === "hole") return derivative ? 1 : x + a;
      if (id === "absolute" && derivative) return a === 0 ? 0 : r <= 0 ? -a : a;
      if (x === 0 && id === "log") return derivative ? Infinity : -Infinity;
      if (x === 0 && id === "reciprocal") {
        if (a === 0) return 0;
        return (derivative || r <= 0 ? -a : a) * Infinity;
      }
      return samplePair(id, a, x)[row.index]!;
    }
    const turns = derivative
      ? turnsOfDerivative(m).filter((x) => x > l && x < r)
      : [];
    const xs = [l, ...turns, r];
    let path = "";
    for (let j = 1; j < xs.length; j++) {
      const d = trace(row, xs[j - 1], xs[j], value);
      if (d)
        path +=
          '<path class="ex-path" data-row="' +
          row.index +
          '" data-sign="' +
          sign +
          '" d="' +
          d +
          '" stroke="' +
          color(sign) +
          '" stroke-linejoin="round" stroke-width="2.65"/>';
    }
    paths += path;
  }
  return paths;
}

function drawPanel(f: Plot, row: Panel, m: Trend, p: TrendPoint) {
  const { X, Y, index, width, height, axis } = row;
  const ordinate = index === 0 ? p.y : p.d;
  const guide = X(p.x);
  let s = "",
    markers = "";
  const occupied: [number, number][] = [];
  for (const i of f.domain) {
    s +=
      '<rect class="ex-selection" x="' +
      X(i.l) +
      '" y="0" width="' +
      (X(i.r) - X(i.l)) +
      '" height="' +
      height +
      '" fill="var(--gold)" fill-opacity="0.14" stroke="none"/>';
    if (!f.compact)
      for (const x of [i.l, i.r])
        s += line(X(x), 1, X(x), height - 1, "var(--accent)", 1, "2 5");
  }
  s += row.grid + curves(f, row, m);
  for (const c of m.cuts) {
    const x = X(c.x);
    if (x < 4 || x > width - 4) continue;
    const mark = (n: number, open: boolean) => {
      const y = Y(n);
      if (y < 5 || y > height - 5) return;
      occupied.push([x, y]);
      markers +=
        '<g class="' +
        (open ? "ex-open" : "ex-critical") +
        '" data-role="' +
        c.role +
        '">' +
        dot(x, y, rust, !open, f.compact ? 2.7 : 4.1) +
        "</g>";
    };
    if (c.kind === "gap") {
      if (m.id === "hole") mark(index === 0 ? 2 * m.a : 1, true);
      if (m.id === "reciprocal" && m.a === 0) mark(0, true);
    } else if (c.kind === "corner" && index === 1) {
      mark(-m.a, true);
      mark(m.a, true);
    } else mark(index === 0 ? c.y! : 0, false);
  }
  if (!f.compact) {
    s +=
      '<g class="ex-guide">' +
      line(guide, 1, guide, height - 1, rust, 1.45, "4 3") +
      "</g>";
    if (ordinate !== null) {
      const y = Y(ordinate);
      occupied.push([guide, y]);
      markers +=
        '<circle class="ex-probe" data-row="' +
        index +
        '" cx="' +
        guide +
        '" cy="' +
        y +
        '" r="6.4" stroke="' +
        rust +
        '" fill="var(--paper)" stroke-width="2.4"/>' +
        dot(guide, y, rust, true, 2.6);
    }
    const put = labelPlacer(row, occupied);
    s += put(
      index ? "f′" : "f",
      [
        [17, 18],
        [17, height - 9],
        [36, 18],
      ],
      "var(--ink)",
      15,
    );
    for (const [x, y, t] of axis)
      if (t === "x" || t === "0")
        s += put(t, [
          [x, y],
          [x, y + 23],
          [x, y - 23],
        ]);
    for (const [x, y, t] of axis)
      if (t !== "x" && t !== "0") s += put(t, [[x, y]]);
  }
  return (
    '<g class="ex-layer" data-layer="' +
    index +
    '" transform="translate(0 ' +
    row.offset +
    ')">' +
    s +
    markers +
    "</g>"
  );
}
export function trendPlot(f: Plot, m: Trend, p: TrendPoint) {
  const { width, height, rows } = f;
  let s = rows.map((row) => drawPanel(f, row, m, p)).join("");
  if (rows.length > 1)
    s += line(0, height / 2, width, height / 2, "var(--border)", 1);
  const view =
    rows.length === 2
      ? "上图原函数，下图导函数，共用横坐标"
      : rows[0].index
        ? "导函数"
        : "原函数";
  return svg(
    width,
    height,
    s,
    families[m.id].name +
      "预设，" +
      view +
      "。绿色表示递增，蓝色表示递减，棕色表示常值或标记，浅金色带为所选范围。",
  );
}
