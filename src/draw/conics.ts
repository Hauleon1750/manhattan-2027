import {
  curvePoint,
  orient,
  sweepBounds,
  traceLimit,
  type Branch,
  type ConicMotion,
  type ConicState,
  type UsableShape,
} from "../math/conics.ts";
import { v, type Vec } from "../math/vectors.ts";
import {
  clipNormalLine,
  plotLabels,
  visible,
  type AnalyticPlane,
  type PlotMark,
} from "./analytic.ts";
import { blue, dot, green, line, rust, svg } from "./svg.ts";

export const defaultLayers = {
  axes: true,
  triangle: true,
  guides: true,
  wide: false,
};
export interface ConicSequence {
  kind: ConicMotion;
  initial: ConicState;
  progress: number;
}

export function conicScene(
  state: ConicState,
  layers = defaultLayers,
  motion?: ConicSequence,
) {
  const { shape: s } = state;
  const ellipse = s.kind === "ellipse";
  const horizon =
    motion?.kind === "trace"
      ? traceLimit
      : Math.max(1.55, Math.abs(state.parameter));
  const sweep =
    motion?.kind === "eccentricity" ? sweepBounds(motion.initial.shape) : null;
  const b = sweep ? Math.max(sweep.from, sweep.to) : s.b;
  // Lock the camera for a complete animation, including the circle at e=0.
  // A very distant directrix can be included on request outside the sweep.
  const directrix =
    !sweep && s.directrix && (layers.wide || s.directrix <= 1.6 * s.a)
      ? s.directrix
      : 0;
  const focus = sweep
    ? ellipse
      ? s.a
      : Math.hypot(s.a, b)
    : (s.c ?? Math.max(s.a, b));
  const u = Math.max(
    directrix,
    focus,
    ellipse ? 1.08 * s.a : Math.hypot(1, horizon) * s.a,
  );
  const w = ellipse ? b * 1.08 : horizon * b;
  return { state, layers, motion, bounds: [orient(s.axis, u, w)] };
}
type Scene = ReturnType<typeof conicScene>;

const xy = ({ x, y }: Vec) => x + " " + y;
function radii(s: UsableShape, f: AnalyticPlane) {
  return orient(s.axis, s.a * f.scale, s.b * f.scale);
}

// Exact branch parameterisation. Linear interpolation of u(t) has error
// ≤ max |u″| Δt²/8, and w(t) is linear. Bisect on each side of t=0
// separately so flat segments at large |t| need very few samples.
function hyperbolaPath(
  s: UsableShape,
  f: AnalyticPlane,
  side: Branch,
  start: number,
  end: number,
) {
  const project = (t: number) => f.project(curvePoint(s, t, side));
  let path = "M" + xy(project(start));
  function append(l: number, r: number) {
    if (l >= r) return;
    const m = (l + r) / 2;
    const bound =
      (s.a * f.scale * (r - l) ** 2) /
      (8 * Math.hypot(1, Math.min(Math.abs(l), Math.abs(r))) ** 3);
    if (bound > 0.12 && l < m && m < r) {
      append(l, m);
      append(m, r);
    } else path += " L" + xy(project(r));
  }
  if (start < 0 && end > 0) {
    append(start, 0);
    append(0, end);
  } else append(start, end);
  return path;
}

// Shared with the line–conic intersection board. Two separate paths
// preclude a spurious segment between the hyperbola's two vertices.
export function conicOutline(
  s: UsableShape,
  f: AnalyticPlane,
  color = blue,
  opacity = 1,
) {
  const style =
    ' fill="none" stroke="' +
    color +
    '" opacity="' +
    opacity +
    '" stroke-width="2.5" stroke-linejoin="round"/>';
  if (s.kind === "ellipse") {
    const { x, y } = radii(s, f);
    return (
      '<ellipse data-cn-curve="ellipse" cx="' +
      f.width / 2 +
      '" cy="' +
      f.height / 2 +
      '" rx="' +
      x +
      '" ry="' +
      y +
      '"' +
      style
    );
  }
  const { x: u, y: w } = orient(
    s.axis,
    f.width / (2 * f.scale),
    f.height / (2 * f.scale),
  );
  if (u < s.a) return "";
  const limit = Math.min(w / s.b, Math.sqrt((u - s.a) * (u + s.a)) / s.a);
  return ([-1, 1] as const)
    .map(
      (side) =>
        '<path data-cn-branch="' +
        side +
        '" d="' +
        hyperbolaPath(s, f, side, -limit, limit) +
        '"' +
        style,
    )
    .join("");
}

function tracePath(
  s: UsableShape,
  state: ConicState,
  motion: ConicSequence,
  f: AnalyticPlane,
) {
  const trace = (name: "ellipse" | Branch, d: string) =>
    '<path data-cn-trace="' +
    name +
    '" d="' +
    d +
    '" stroke="' +
    blue +
    '" stroke-linejoin="round" stroke-width="2.8"/>';
  if (s.kind === "ellipse") {
    const { x, y } = radii(s, f);
    const point = (t: number) => xy(f.project(curvePoint(s, t, 1)));
    let d = "M" + point(0);
    for (let t = 0; t < state.parameter; t += 90) {
      d +=
        " A" +
        x +
        " " +
        y +
        " 0 0 " +
        (s.axis === "x" ? 0 : 1) +
        " " +
        point(Math.min(t + 90, state.parameter));
    }
    return trace("ellipse", d);
  }
  const branchPath = (side: Branch, end: number) =>
    trace(side, hyperbolaPath(s, f, side, -traceLimit, end));
  return (
    (motion.progress > 0.5
      ? branchPath(motion.initial.branch, traceLimit)
      : "") + branchPath(state.branch, state.parameter)
  );
}

const stroke = (a: Vec, b: Vec, c: string, w: number, dash = "") =>
  line(a.x, a.y, b.x, b.y, c, w, dash);
const ink = "var(--axis)";
const O = v(0, 0);
function limitingLocus(s: ConicState["shape"], f: AnalyticPlane) {
  const project = (u: number, w: number) => f.project(orient(s.axis, u, w));
  const vertex = (u: number) => {
    const p = project(u, 0);
    return dot(p.x, p.y, rust, true, 3.5);
  };
  const uMax = (s.axis === "x" ? f.width : f.height) / (2 * f.scale);
  const wMax = (s.axis === "x" ? f.height : f.width) / (2 * f.scale);
  const segment = (u: number, v: number) =>
    stroke(project(u, 0), project(v, 0), rust, 3, "6 3");
  const ends = vertex(-s.a) + vertex(s.a);
  const locus =
    s.status === "segment"
      ? segment(-s.a, s.a) + ends
      : s.status === "rays"
        ? segment(-uMax, -s.a) + segment(s.a, uMax) + ends
        : s.status === "bisector"
          ? stroke(project(0, -wMax), project(0, wMax), rust, 3, "6 3")
          : s.status === "origin"
            ? vertex(0)
            : "";
  return locus
    ? '<g data-cn-degenerate="' + s.status + '">' + locus + "</g>"
    : "";
}

export function conicGraph({ state, layers, motion }: Scene, f: AnalyticPlane) {
  const { shape: s, point: p } = state;
  const label =
    (s.kind === "ellipse" ? "椭圆" : "双曲线") + "的焦点、动点与辅助线";
  if (!s.usable || !p) {
    // On the perpendicular bisector the two foci are reference points,
    // not additional solutions of the distance condition.
    const refs: PlotMark[] =
      s.status === "bisector"
        ? [
            { name: "F₁", point: orient(s.axis, -s.b, 0), color: green },
            { name: "F₂", point: orient(s.axis, s.b, 0), color: green },
          ]
        : [];
    const anchors = refs
      .map(({ point, color }) => {
        const q = f.project(point);
        return dot(q.x, q.y, color, false, 3);
      })
      .join("");
    return svg(
      f.width,
      f.height,
      f.grid + limitingLocus(s, f) + anchors + plotLabels(f, refs),
      "当前参数无法构成标准曲线",
    );
  }
  const local = (u: number, w: number) => orient(s.axis, u, w);
  const marks: PlotMark[] = [];
  let guides = "",
    geometry = "",
    markers = "";
  const mark = (id: string, name: string, point: Vec, c: string, r: number) => {
    if (!visible(f, point, r + 2)) return;
    const { x, y } = f.project(point);
    marks.push({ name, point, color: c });
    markers =
      '<g data-cn-point="' +
      id +
      '">' +
      dot(x, y, c, true, r) +
      "</g>" +
      markers;
  };
  const guide = (key: string, a: Vec, b: Vec, c: string, dash: string) => {
    guides +=
      '<g data-cn-guide="' + key + '">' + stroke(a, b, c, 1.3, dash) + "</g>";
  };
  const infinite = (key: string, through: Vec, normal: Vec, c: string) => {
    const pair = clipNormalLine(f, through, normal);
    if (pair) guide(key, pair[0], pair[1], c, "5 4");
  };
  if (layers.axes) {
    for (const [a, b] of [s.vertices, s.secondary]) {
      guide("axis", f.project(a), f.project(b), ink, "");
      for (const end of [a, b]) {
        const q = f.project(end);
        guides += dot(q.x, q.y, ink, false, 2.2);
      }
    }
    if (s.kind === "hyperbola") {
      const { x, y } = radii(s, f);
      guides +=
        '<rect x="' +
        (f.width / 2 - x) +
        '" y="' +
        (f.height / 2 - y) +
        '" width="' +
        2 * x +
        '" height="' +
        2 * y +
        '" stroke="' +
        ink +
        '" stroke-dasharray="2 4"/>';
    }
  }
  const P = f.project(p.p);
  mark("P", "P", p.p, blue, 4.7);
  if (s.c === 0) mark("O", "O", O, green, 3);
  else {
    mark("F1", "F₁", s.foci[0], green, 3.3);
    mark("F2", "F₂", s.foci[1], rust, 3.3);
  }
  if (layers.guides) {
    if (s.kind === "hyperbola")
      for (const sign of [-1, 1])
        infinite("asymptote", O, local(s.b, sign * s.a), ink);
    if (s.directrix !== null && p.foot) {
      for (const sign of [-1, 1])
        infinite("directrix", local(sign * s.directrix, 0), local(1, 0), green);
      const H = f.project(p.foot);
      const edge = v(
        Math.max(0, Math.min(f.width, H.x)),
        Math.max(0, Math.min(f.height, H.y)),
      );
      guides += stroke(P, edge, green, 1.5, "3 4");
      mark("H", "H", p.foot, green, 2.6);
    }
  }
  if (layers.triangle) {
    const [A, B] = s.foci.map(f.project);
    if (p.triangle)
      geometry +=
        '<polygon data-cn-triangle="" points="' +
        [A, P, B].map(xy).join(" ") +
        '" stroke="none" fill="' +
        blue +
        '" fill-opacity=".09"/>' +
        stroke(A, B, ink, 1.5, "4 3");
    geometry += stroke(P, A, green, 2);
    if (s.c) geometry += stroke(P, B, rust, 2);
  }
  const tracing = motion?.kind === "trace";
  geometry += conicOutline(s, f, blue, tracing ? 0.25 : 1);
  if (tracing) geometry += tracePath(s, state, motion, f);
  const labels = plotLabels(f, marks, (x, y, half) => {
    const q = orient(s.axis, x - f.width / 2, y - f.height / 2);
    const size = orient(s.axis, half + 2, 10);
    const A = s.a * f.scale,
      B = s.b * f.scale;
    const minU = Math.max(0, Math.abs(q.x) - size.x),
      maxU = Math.abs(q.x) + size.x;
    const minW = Math.max(0, Math.abs(q.y) - size.y),
      maxW = Math.abs(q.y) + size.y;
    if (
      layers.guides &&
      s.directrix !== null &&
      minU <= s.directrix * f.scale &&
      s.directrix * f.scale <= maxU
    )
      return true;
    if (s.kind === "ellipse")
      return (
        Math.hypot(minU / A, minW / B) <= 1 &&
        Math.hypot(maxU / A, maxW / B) >= 1
      );
    if (layers.guides && minU / A <= maxW / B && maxU / A >= minW / B)
      return true;
    return (
      minU <= A * Math.hypot(1, maxW / B) && maxU >= A * Math.hypot(1, minW / B)
    );
  });
  const handle =
    '<circle class="cn-hit" cx="' +
    P.x +
    '" cy="' +
    P.y +
    '" r="24" fill="transparent" stroke="none"/>';
  return svg(
    f.width,
    f.height,
    f.grid + guides + geometry + markers + labels + handle,
    label,
  );
}
