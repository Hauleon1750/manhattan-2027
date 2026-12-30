import { orient, onGrid } from "../math/conics.ts";
import {
  orientParabola,
  type ParabolaState,
  type SectionShape,
} from "../math/parabola.ts";
import { v, type Vec } from "../math/vectors.ts";
import {
  clipNormalLine,
  plotLabels,
  visible,
  type AnalyticPlane,
  type PlotMark,
} from "./analytic.ts";
import { conicOutline } from "./conics.ts";
import { blue, green, rust, line, dot, svg } from "./svg.ts";

export const defaultSectionLayers = { guides: true, mid: true, wide: false };
export type SectionHandle = "P" | "G" | "K";
interface Handle {
  name: SectionHandle;
  label: string;
  point: Vec;
  color: string;
}
export function sectionScene(
  state: ParabolaState,
  layers = defaultSectionLayers,
) {
  const { shape: s, probe, anchor, result } = state;
  const bounds: Vec[] = [];
  if (s.kind === "parabola") {
    bounds.push(orient(s.axis, 1.85 * s.p, 2.1 * s.p));
    if (probe) bounds.push(probe.p, probe.focus, probe.foot);
  } else {
    const factor = s.kind === "ellipse" ? 1.08 : 1.85;
    bounds.push(orient(s.axis, Math.max(s.c ?? 0, s.a * factor), s.b * factor));
  }
  if (anchor) bounds.push(anchor);
  const radius = (q: Vec) => Math.max(Math.abs(q.x), Math.abs(q.y));
  const near = 2.05 * Math.max(...bounds.map(radius));
  let limited = false;
  for (const point of result?.points ?? []) {
    if (layers.wide || radius(point) <= near) bounds.push(point);
    else limited = true;
  }
  return { state, layers, bounds, limited };
}
type Scene = ReturnType<typeof sectionScene>;
const names = { focus: "F", fixed: "T", free: "N", midpoint: "M" };

export function sectionHandles(
  state: ParabolaState,
  f: AnalyticPlane,
  target?: Vec,
): Handle[] {
  if (!state.anchor || !state.line) return [];
  const { anchor, line, probe } = state;
  const mode = state.input.mode;
  const handles: Handle[] = [
    {
      name: "G",
      point: anchor,
      label: names[mode],
      color: mode === "focus" || mode === "midpoint" ? green : rust,
    },
  ];
  if (probe)
    handles.push({ name: "P", point: probe.p, label: "P", color: blue });
  if (state.automatic) return handles;
  const anchorPx = f.project(anchor);
  const k = line.slope?.value;
  const length = k === undefined ? 1 : Math.hypot(1, k);
  const ux = k === undefined ? 0 : 1 / length,
    uy = k === undefined ? -1 : -k / length;
  const pointAt = (d: number) =>
    f.unproject(v(anchorPx.x + d * ux, anchorPx.y + d * uy));
  // The direction handle lives on the actual line. Place it within reach,
  // away from the other handles, even when the chord is thousands of units long.
  const wanted = target ? f.project(target) : null;
  const radius = Math.min(83, 0.32 * Math.min(f.width, f.height));
  const choice = [1, -1, 1.35, -1.35, 0.7, -0.7, 0.45, -0.45, 0.25, -0.25].map(
    (scale) => pointAt(radius * scale),
  );
  const occupied = [...handles.map((h) => h.point), ...state.result.points].map(
    f.project,
  );
  const rank = (p: Vec) => {
    const q = f.project(p);
    const d = (r: Vec) => Math.hypot(q.x - r.x, q.y - r.y);
    return wanted ? -d(wanted) : Math.min(34, ...occupied.map(d));
  };
  const hit = choice
    .filter((q) => visible(f, q, 9))
    .sort((a, b) => rank(b) - rank(a))[0];
  if (hit) handles.push({ name: "K", point: hit, label: "K", color: rust });
  return handles;
}
export function draggedLine(anchor: Vec, target: Vec, scale: number) {
  const dx = target.x - anchor.x,
    dy = target.y - anchor.y;
  if (Math.abs(dx) * scale < 1.6) return { vertical: true, k: 0 };
  return {
    vertical: false,
    k:
      Math.abs(dy) * scale < 1.6
        ? 0
        : onGrid(Math.max(-100, Math.min(100, dy / dx))),
  };
}
// N is a y-intercept for a sloped line and an x-intercept for a vertical
// line. Use the intercept at pointer-down as the pivot for the whole drag.
export function draggedIntercept(pivot: Vec, target: Vec, scale: number) {
  const next = draggedLine(pivot, target, scale);
  if (next.vertical) return { ...next, n: pivot.x };
  if (pivot.x === 0) return { ...next, n: pivot.y };

  // The gesture started on x = h, so n = −kh. Restrict k first, rather
  // than clipping n and translating the line. Work on the six-place input
  // grid. The constrained integer product is at most 10^14 (< 2^53).
  const h = Math.round(pivot.x * 1e6);
  const limit = Math.floor(1e14 / Math.abs(h));
  const ticks = Math.max(-limit, Math.min(limit, Math.round(next.k * 1e6)));
  const n = Math.round((-ticks * h) / 1e6) / 1e6 || 0;
  return { vertical: false, k: ticks / 1e6 || 0, n };
}
const xy = (p: Vec) => p.x + " " + p.y;
function parabolaPath(
  s: Extract<SectionShape, { kind: "parabola" }>,
  f: AnalyticPlane,
) {
  const { x: u, y: w } = orient(
    s.axis,
    f.width / (2 * f.scale),
    f.height / (2 * f.scale),
  );
  const end = Math.min(w, Math.sqrt(2 * s.p * u));
  const outer = (end * end) / (2 * s.p);
  const q = (u: number, w: number) =>
    xy(f.project(orientParabola(s.opening, u, w)));
  // A quadratic Bézier through the vertex has its control point reflected
  // across the vertex from the chord midpoint. No sampling is required.
  return (
    '<path data-pa-curve="parabola" d="M' +
    q(outer, -end) +
    " Q" +
    q(-outer, 0) +
    " " +
    q(outer, end) +
    '" stroke="' +
    blue +
    '" stroke-width="2.5"/>'
  );
}
const ink = "var(--axis)";
const stroke = (a: Vec, b: Vec, c: string, size: number, dash = "") =>
  line(a.x, a.y, b.x, b.y, c, size, dash);

export function sectionGraph(
  { state, layers }: Scene,
  f: AnalyticPlane,
  handles: Handle[],
  active: SectionHandle,
) {
  const { shape: s, probe, anchor, line: l, result } = state;
  const local = (u: number, w: number) => orient(s.axis, u, w);
  if (!s.usable || !l || !anchor || !result) {
    const pair =
      s.kind === "parabola" ? clipNormalLine(f, v(0, 0), local(0, 1)) : null;
    const limit = pair
      ? '<g data-pa-limit="">' +
        stroke(pair[0], pair[1], rust, 2, "5 4") +
        "</g>"
      : "";
    return svg(
      f.width,
      f.height,
      f.grid + limit + plotLabels(f, []),
      "当前参数不能确定标准曲线",
    );
  }
  let guides = "",
    marks = "",
    hits = "";
  const labels: PlotMark[] = [];
  const addLabel = (name: string, point: Vec, color: string) => {
    if (!labels.some((m) => m.name === name))
      labels.push({ name, point, color });
  };
  const marker = (id: string, point: Vec, c: string, r = 3.5, solid = true) => {
    if (!visible(f, point, r + 2)) return;
    const { x, y } = f.project(point);
    marks += '<g data-pa-point="' + id + '">' + dot(x, y, c, solid, r) + "</g>";
    addLabel(id, point, c);
  };
  const guide = (
    id: string,
    p: Vec,
    q: Vec,
    c: string,
    size: number,
    dash = "",
  ) => {
    guides +=
      '<g data-pa-guide="' + id + '">' + stroke(p, q, c, size, dash) + "</g>";
  };
  const infinite = (id: string, p: Vec, n: Vec, c: string, dash = "5 4") => {
    const pair = clipNormalLine(f, p, n);
    if (pair) guide(id, pair[0], pair[1], c, id === "line" ? 2.05 : 1.4, dash);
  };
  const normal = v(Number(l.a), Number(l.b));
  const curve = s.kind === "parabola" ? parabolaPath(s, f) : conicOutline(s, f);
  const [A, B] = result.points;
  const M = result.mid;
  if (A) marker("A", A, rust, 4.2);
  if (B) marker("B", B, rust, 4.2);
  if (probe) {
    const { p, focus, foot } = probe;
    marker("P", p, blue, 4.4);
    marker("F", focus, green);
    if (layers.guides) {
      marker("H", foot, green, 2.8);
      infinite("directrix", foot, local(1, 0), green);
      guide("PH", f.project(p), f.project(foot), green, 1.8, "4 3");
      guide("PF", f.project(p), f.project(focus), green, 1.9);
    }
  } else if (s.kind !== "parabola" && layers.guides) {
    if (s.c === 0) marker("O", v(0, 0), green);
    else {
      marker("F₁", s.foci[0], green, 2.9);
      marker("F₂", s.foci[1], green, 2.9);
    }
    if (s.kind === "hyperbola")
      for (const t of [-1, 1])
        infinite("asymptote", v(0, 0), local(s.b, t * s.a), ink);
  }
  infinite("line", anchor, normal, rust, "");
  if (A && B && visible(f, A) && visible(f, B)) {
    guide("chord", f.project(A), f.project(B), rust, 3.4);
  }
  if (M && layers.mid && visible(f, M)) {
    marker("M", M, green, 3.4, false);
    const m = f.project(M);
    guide("midX", m, f.project(v(M.x, 0)), ink, 1.2, "3 4");
    guide("midY", m, f.project(v(0, M.y)), ink, 1.2, "3 4");
  }
  const sorted = [...handles].sort(
    (a, b) => Number(a.name === active) - Number(b.name === active),
  );
  if (!f.compact)
    for (const { name, label, point, color } of sorted) {
      if (!visible(f, point, 6)) continue;
      const { x, y } = f.project(point);
      addLabel(label, point, color);
      const activeRing = name === active ? dot(x, y, color, false, 7.1) : "";
      marks +=
        '<g data-pa-handle="' +
        name +
        '">' +
        activeRing +
        dot(x, y, color, name !== "K", 4) +
        "</g>";
      hits +=
        '<circle class="pa-hit" cx="' +
        x +
        '" cy="' +
        y +
        '" r="24" fill="transparent" stroke="none"/>';
    }
  const at = f.project(anchor),
    norm = Math.hypot(normal.x, normal.y);
  const captions = plotLabels(f, labels, (x, y, half) => {
    if (
      Math.abs(normal.x * (x - at.x) - normal.y * (y - at.y)) <=
      norm * Math.hypot(half, 10)
    )
      return true;
    const point = local(x - f.width / 2, f.height / 2 - y);
    const size = local(half + 2, 10);
    const minV = Math.max(0, Math.abs(point.y) - size.y),
      maxV = Math.abs(point.y) + size.y;
    if (s.kind === "parabola") {
      const scale = s.p * f.scale,
        u = point.x * s.sign;
      return (
        (layers.guides && Math.abs(u + scale / 2) <= size.x) ||
        (u + size.x >= (minV * minV) / (2 * scale) &&
          u - size.x <= (maxV * maxV) / (2 * scale))
      );
    }
    const minU = Math.max(0, Math.abs(point.x) - size.x),
      maxU = Math.abs(point.x) + size.x;
    const a = s.a * f.scale,
      b = s.b * f.scale;
    return s.kind === "ellipse"
      ? Math.hypot(minU / a, minV / b) <= 1 &&
          Math.hypot(maxU / a, maxV / b) >= 1
      : minU / a <= Math.hypot(1, maxV / b) &&
          maxU / a >= Math.hypot(1, minV / b);
  });
  return svg(
    f.width,
    f.height,
    f.grid + curve + guides + marks + captions + hits,
    "直线与圆锥曲线的公共点、焦点与弦",
  );
}
