import { v, type Vec } from "../math/vectors.ts";
import { coordinatePlane } from "./curve.ts";
import { labelPlacer } from "./derivative.ts";

export interface PlotMark {
  name: string;
  point: Vec;
  color: string;
}

// Use a single unit on both axes. Scale is determined only by objects
// selected for framing, so a distant intersection can be inspected separately.
export function analyticPlane(
  width: number,
  height: number,
  points: Vec[],
  compact = false,
) {
  const ax = Math.max(0, ...points.map((p) => Math.abs(p.x)));
  const ay = Math.max(0, ...points.map((p) => Math.abs(p.y)));
  const unit = Math.min(1, Math.max(ax, ay) / 3) || 1;
  const pad = compact ? 12 : 23;
  const scale = Math.min(
    (width / 2 - pad) / Math.max(ax, 4 * unit),
    (height / 2 - pad) / Math.max(ay, 3 * unit),
  );
  const project = (p: Vec) =>
    v(width / 2 + p.x * scale, height / 2 - p.y * scale);
  const unproject = (q: Vec) =>
    v((q.x - width / 2) / scale, (height / 2 - q.y) / scale);
  const ticks: [number, number, string][] = [];
  const { grid } = coordinatePlane(
    width,
    height,
    (width / 2 - 12) / scale,
    (height / 2 - 10) / scale,
    compact,
    12,
    -9,
    (x, y, t) => {
      if (!compact) {
        const label = typeof t === "number" ? String(+t.toPrecision(6)) : t;
        ticks.push([x, y, label.replaceAll("-", "−")]);
      }
      return "";
    },
  );
  return { width, height, compact, scale, project, unproject, grid, ticks };
}
export type AnalyticPlane = ReturnType<typeof analyticPlane>;
export function visible(f: AnalyticPlane, p: Vec, margin = 4) {
  const { x, y } = f.project(p);
  return (
    x >= margin &&
    x <= f.width - margin &&
    y >= margin &&
    y <= f.height - margin
  );
}

// Clip an infinite line given by a point and a normal to the actual SVG.
// Parametric clipping never needs the slope, including at vertical lines.
export function clipNormalLine(f: AnalyticPlane, through: Vec, normal: Vec) {
  if (!normal.x && !normal.y) return null;
  const start = f.project(through);
  const dx = normal.y,
    dy = normal.x;
  let lo = -Infinity,
    hi = Infinity;
  for (const [v, d, max] of [
    [start.x, dx, f.width],
    [start.y, dy, f.height],
  ]) {
    if (!d) {
      if (v < 0 || v > max) return null;
      continue;
    }
    const a = -v / d,
      b = (max - v) / d;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  if (lo > hi) return null;
  const point = (t: number) => v(start.x + t * dx, start.y + t * dy);
  return [point(lo), point(hi)] as const;
}

export type AvoidLabel = (x: number, y: number, half: number) => boolean;
export function plotLabels(
  f: AnalyticPlane,
  marks: PlotMark[],
  avoid: AvoidLabel = () => false,
) {
  if (f.compact) return "";
  const positions = marks.map((m) => f.project(m.point));
  const put = labelPlacer(
    f,
    positions.map((p) => [p.x, p.y]),
  );
  let labels = "";
  const ticks = [...f.ticks].reverse();
  for (const [x, y, s] of ticks)
    if (s === "x" || s === "y")
      labels += put(s, [[x, Math.max(20, y)]], "var(--axis)", 13);
  marks.forEach(({ name, color }, i) => {
    const { x, y } = positions[i];
    const choices: [number, number][] = [];
    const a = Math.atan2(y - f.height / 2, x - f.width / 2);
    for (const r of [22, 31, 40])
      for (const angle of [
        0,
        Math.PI / 3,
        -Math.PI / 3,
        Math.PI / 2,
        -Math.PI / 2,
        2.3,
        -2.3,
        Math.PI,
      ])
        choices.push([
          x + r * Math.cos(a + angle),
          y + r * Math.sin(a + angle) + 5,
        ]);
    // Some Chromium font stacks exceed 17px above a 15px Latin baseline.
    const safe = choices.filter(([, y]) => y >= 21 && y <= f.height - 10);
    const preferred = safe.filter(
      ([a, b]) => !avoid(a, b - 5, name.length * 5 + 3),
    );
    labels += put(name, [...preferred, ...safe], color, 15);
  });
  for (const [x, y, s] of ticks)
    if (s !== "x" && s !== "y") {
      const horizontal = y === f.height / 2 + 17;
      const half = s.length * 4.5 + 1;
      const choices: [number, number][] = horizontal
        ? [
            [x, y],
            [x, y - 24],
          ]
        : [
            [f.width / 2 - 7 - half, y],
            [f.width / 2 + 7 + half, y],
          ];
      const open = choices.filter(([a, b]) => !avoid(a, b - 5, half));
      labels += put(s, open, "var(--axis)", 12);
    }
  return '<g class="ticks">' + labels + "</g>";
}
