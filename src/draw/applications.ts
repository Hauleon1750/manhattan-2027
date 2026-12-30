import { evaluateBase, slopeOf, type Analysis } from "../math/applications.ts";
import { coordinatePlane } from "./curve.ts";
import { labelPlacer } from "./derivative.ts";
import { trace } from "./extrema.ts";
import { blue, green, rust, dot, line, svg } from "./svg.ts";
export type Display = "base" | "shifted";

export function applicationFrame(
  width: number,
  height: number,
  m: Analysis,
  view: Display,
  compact = false,
) {
  const gap = compact ? 5 : 10;
  const h = Math.max(compact ? 44 : 60, Math.round((height - gap) * 0.34));
  const rightOnly = m.id === "log" || m.id === "hole";
  // Keep the domains aligned in the two charts while giving (0,+∞) most
  // of the available width. The two plots intentionally use different y units.
  const physicalWidth = rightOnly ? width * 1.7 : width,
    offset = width - physicalWidth;
  const extent = Math.max(
    m.id === "log" || m.id === "exp" ? 3.2 : 2.12,
    ...m.roots.map((t) => Math.abs(t.x) * 1.08),
  );
  function row(size: number, ymax: number) {
    const labels: [number, number, string][] = [];
    const plane = coordinatePlane(
      physicalWidth,
      size,
      extent,
      ymax,
      compact,
      15,
      -10,
      (x, y, t) => {
        if (t !== "y") labels.push([x + offset, y, String(t)]);
        return "";
      },
    );
    const X = (x: number) => plane.X(x) + offset;
    const grid =
      '<g transform="translate(' + offset + ' 0)">' + plane.grid + "</g>";
    return { ...plane, grid, X, width, height: size, labels };
  }
  const upper = row(
    height - h - gap,
    view === "base"
      ? Math.max(m.id === "cubic" ? 2.9 : 2.5, Math.abs(m.a) + 0.8)
      : Math.abs(m.a) + 2.8,
  );
  const lower = row(h, m.id === "cubic" ? 5 : m.id === "hole" ? 1.7 : 2.25);
  const parameterAt = (py: number) => (py - upper.height / 2) / upper.sy;
  const left = -upper.X(0) / upper.sx,
    right = (width - upper.X(0)) / upper.sx;
  return {
    width,
    height,
    upper,
    lower,
    view,
    compact,
    left,
    right,
    gap,
    parameterAt,
  };
}

type Frame = ReturnType<typeof applicationFrame>;
// On g(x) = x − 1 the root is (x, x) away from the open endpoint,
// in either view. Only the presentation depends on their distance in pixels.
function nearGap(f: Frame, m: Analysis) {
  return (
    m.id === "hole" &&
    m.roots[0]?.kind === "cross" &&
    m.roots[0].x * Math.hypot(f.upper.sx, f.upper.sy) < 11
  );
}
function layer(f: Frame, m: Analysis, derivative: boolean) {
  const row = derivative ? f.lower : f.upper;
  const { width, height, X, Y, grid } = row;
  const shift = f.view === "base" ? 0 : m.a;
  const lineY = Y(f.view === "base" ? -m.a : 0);
  const cluster = !derivative && nearGap(f, m);
  const name = derivative ? "f′" : f.view === "base" ? "g" : "f";
  let curves = "",
    marks = "";
  const avoid: [number, number][] = [];
  for (const p of m.pieces) {
    const lo = Math.max(f.left, p.start.x),
      hi = Math.min(f.right, p.end.x);
    const color = p.increasing ? green : blue;
    const value = (x: number) => {
      if (x === 0 && m.id === "reciprocal")
        return derivative || hi === 0 ? -Infinity : Infinity;
      if (x === 0 && m.id === "log") return derivative ? Infinity : -Infinity;
      if (x === 0 && m.id === "hole") return derivative ? 1 : -1 + shift;
      return derivative ? slopeOf(m.id, x)! : evaluateBase(m.id, x)! + shift;
    };
    const split =
      derivative && m.id === "cubic" && lo < 0 && hi > 0
        ? [lo, 0, hi]
        : [lo, hi];
    for (let i = 1; i < split.length; i++) {
      const d = trace(row, split[i - 1], split[i], value);
      if (d)
        curves +=
          '<path data-ap-arc="' +
          (derivative ? "slope" : "base") +
          '" stroke="' +
          color +
          '" stroke-width="' +
          (derivative ? 2 : 2.6) +
          '" d="' +
          d +
          '"/>';
    }
    if (!derivative || m.id === "hole") {
      for (const point of [p.start, p.end]) {
        if (
          !Number.isFinite(point.y) ||
          point.mark === "min" ||
          point.mark === "max"
        )
          continue;
        const x = X(point.x),
          y = Y(value(point.x)),
          open = point.mark === "open";
        avoid.push([x, y]);
        marks +=
          '<g data-ap-limit="' +
          open +
          '">' +
          dot(
            x,
            y,
            color,
            !open,
            open && cluster ? 8.5 : f.compact ? 2.5 : 3.5,
          ) +
          "</g>";
      }
    }
  }
  for (const t of m.turns) {
    const x = X(t.x),
      y = Y(derivative ? 0 : t.y + shift);
    avoid.push([x, y]);
    marks +=
      line(x, 0, x, height, "var(--accent)", 1, "2 4") +
      dot(x, y, "var(--accent)", true, f.compact ? 2.5 : 3.6);
  }
  if (!derivative) {
    curves += line(0, lineY, width, lineY, rust, 2, "7 4");
    for (const r of m.roots) {
      const x = X(r.x),
        s = f.compact ? 4.2 : 5.5;
      avoid.push([x, lineY]);
      const shape =
        r.kind === "endpoint"
          ? '<path d="M0 -' +
            s +
            " L" +
            s +
            " 0 L0 " +
            s +
            " L-" +
            s +
            ' 0 Z" stroke="' +
            rust +
            '" stroke-width="2" fill="' +
            rust +
            '"/>'
          : r.kind === "tangent"
            ? dot(0, 0, rust, false, s + 1.5) + dot(0, 0, rust, true, 1.8)
            : dot(0, 0, rust, true, cluster ? 2.5 : s - 1.5);
      marks +=
        '<g data-ap-root="' +
        r.kind +
        '" transform="translate(' +
        x +
        " " +
        lineY +
        ')">' +
        shape +
        "</g>";
    }
  }
  const place = labelPlacer(row, avoid);
  let labels = place(
    name,
    [
      [13, 18],
      [13, height - 9],
      [width - 16, 18],
    ],
    "var(--accent)",
    14,
  );
  if (!derivative) {
    if (cluster)
      labels += place(
        "0 不取，右侧 1 根",
        [[X(0) + 79, Math.min(height - 8, lineY + 24)]],
        rust,
        12,
      );
    // A point's radius is measured on screen. Never merge distinct roots or
    // change their mathematical type just because the markers overlap.
    for (let i = 1; i < m.roots.length; i++) {
      const left = X(m.roots[i - 1].x),
        right = X(m.roots[i].x);
      if (right - left >= (f.compact ? 9 : 12)) continue;
      const center = (left + right) / 2;
      labels += place(
        "2点",
        [
          [center, lineY - 18],
          [center, lineY + 28],
          [center + 29, lineY + 5],
          [center - 29, lineY + 5],
        ],
        rust,
        12,
      );
    }
  }
  if (!f.compact) {
    if (!derivative)
      labels += place(
        f.view === "base" ? "−a" : "0",
        [
          [width - 19, lineY - 7],
          [width - 19, lineY + 18],
          [20, lineY - 7],
          [20, lineY + 18],
        ],
        rust,
      );
    for (const [x, y, t] of row.labels)
      labels += place(
        t,
        y === Y(0) + 17
          ? [
              [x, y],
              [x, y - 25],
            ]
          : [[x, y]],
        "currentColor",
        12,
      );
  }
  return grid + curves + marks + '<g class="ticks">' + labels + "</g>";
}
export function applicationPlot(f: Frame, m: Analysis) {
  const y = f.upper.height + f.gap;
  const content =
    '<g class="ap-upper">' +
    layer(f, m, false) +
    "</g>" +
    line(0, y - f.gap / 2, f.width, y - f.gap / 2, "var(--border)") +
    '<g class="ap-lower" transform="translate(0 ' +
    y +
    ')">' +
    layer(f, m, true) +
    "</g>";
  return svg(
    f.width,
    f.height,
    content,
    (f.view === "base" ? "上图为 g 与水平线 y = −a" : "上图为 f 与横轴") +
      "，共 " +
      m.roots.length +
      " 个交点。" +
      (nearGap(f, m) ? "x = 0 不取，交点在缺口右侧。" : "") +
      "下图为导函数，横坐标对齐。",
  );
}
