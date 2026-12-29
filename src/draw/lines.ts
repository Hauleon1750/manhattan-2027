import { v, type Vec } from "../math/vectors.ts";
import type { LinesState } from "../math/lines.ts";
import type { Circle, Line } from "../math/analytic.ts";
import {
  clipNormalLine,
  plotLabels,
  visible,
  type AnalyticPlane,
  type AvoidLabel,
  type PlotMark,
} from "./analytic.ts";
import { blue, green, rust, dot, line, svg } from "./svg.ts";

export type LineHandle = "A" | "B" | "M" | "N" | "C" | "D" | "R" | "S";
export type Directions = { R: number; S: number };
export const defaultDirections: Directions = {
  R: Math.PI / 4,
  S: -Math.PI / 4,
};
type Handle = PlotMark & { name: LineHandle };
type Ring = { name: "C" | "D"; shape: Circle; color: string };

export function lineScene(
  state: LinesState,
  showAll = false,
  angles = defaultDirections,
) {
  const { a, b, m, n, c, d, mode, result } = state;
  const handles: Handle[] = [],
    rings: Ring[] = [],
    bounds: Vec[] = [];
  function add(name: LineHandle, point: Vec, color: string) {
    handles.push({ name, point, color });
    bounds.push(point);
  }
  function ring(name: Ring["name"], shape: Circle, color: string) {
    const { center: p, radius: r } = shape;
    add(name, p, color);
    if (r === null) return;
    const id = name === "C" ? "R" : "S";
    add(
      id,
      v(p.x + r * Math.cos(angles[id]), p.y + r * Math.sin(angles[id])),
      color,
    );
    if (r) {
      rings.push({ name, shape, color });
      bounds.push(v(Math.abs(p.x) + r, Math.abs(p.y) + r));
    }
  }
  if (mode !== "circles") add("A", a, blue);
  if (mode === "lines" || mode === "lineCircle") add("B", b, blue);
  if (mode === "lines") {
    add("M", m, green);
    add("N", n, green);
  } else {
    ring("C", c, green);
    if (mode === "circles") ring("D", d, blue);
  }
  const size = (p: Vec) => Math.max(Math.abs(p.x), Math.abs(p.y));
  const limited =
    mode === "lines" &&
    !showAll &&
    result.points.some((p) => size(p) > 3 * Math.max(...bounds.map(size)));
  if (!limited) bounds.push(...result.points);
  if (state.mode === "lines" && state.projection)
    bounds.push(state.projection.foot);
  if (state.mode === "lineCircle" && state.result.foot)
    bounds.push(state.result.foot);
  if (showAll)
    bounds.push(
      v(
        Math.max(10, ...bounds.map((p) => Math.abs(p.x))) * 1.1,
        Math.max(10, ...bounds.map((p) => Math.abs(p.y))) * 1.1,
      ),
    );
  return { state, handles, rings, bounds, limited };
}
export type LineScene = ReturnType<typeof lineScene>;

export function linesGraph(
  scene: LineScene,
  f: AnalyticPlane,
  focus: LineHandle,
  guides = true,
) {
  const { width, height, compact, project } = f;
  const { state, handles, rings } = scene;
  const { mode, c, d, a, m, k, l, result } = state;
  const marks: PlotMark[] = [];
  const avoid: AvoidLabel[] = [];
  let base = f.grid,
    assist = "",
    ink = "",
    spots = "";
  const group = (key: string, name: string, content: string) =>
    "<g data-" + key + '="' + name + '">' + content + "</g>";
  function segment(
    name: string,
    u: Vec,
    w: Vec,
    color = rust,
    dash = "4 4",
    weight = 1.6,
  ) {
    const p = project(u),
      q = project(w);
    assist += group(
      "guide",
      name,
      line(p.x, p.y, q.x, q.y, color, weight, dash),
    );
  }
  function infinite(
    name: string,
    p: Vec,
    normal: Vec,
    color: string,
    dash = "",
    weight = 2.4,
  ) {
    const ends = clipNormalLine(f, p, normal);
    if (!ends) return;
    const [u, w] = ends;
    // Keep the whole label box clear of the infinite line.
    avoid.push(
      (x, y, h) =>
        Math.abs((x - u.x) * normal.x - (y - u.y) * normal.y) <
        (h + 2) * Math.abs(normal.x) + 11 * Math.abs(normal.y),
    );
    ink += group("line", name, line(u.x, u.y, w.x, w.y, color, weight, dash));
  }
  function fromLine(
    name: string,
    p: Vec,
    l: Line | null,
    color: string,
    dash = "",
  ) {
    if (l) infinite(name, p, v(Number(l.a), Number(l.b)), color, dash);
  }
  function mark(name: string, point: Vec, solid = true, r = 4) {
    if (!visible(f, point)) return;
    const p = project(point);
    spots += group("point", name, dot(p.x, p.y, rust, solid, compact ? 3 : r));
    marks.push({ name, point, color: rust });
  }
  function right(vertex: Vec, left: Vec, right: Vec) {
    const o = project(vertex);
    const unit = (p: Vec) => {
      const q = project(p),
        dx = q.x - o.x,
        dy = q.y - o.y,
        size = Math.hypot(dx, dy);
      return size > 17 ? v((7 * dx) / size, (7 * dy) / size) : null;
    };
    const u = unit(left),
      w = unit(right);
    if (!u || !w || !visible(f, vertex, 11)) return;
    assist += group(
      "guide",
      "right",
      '<path d="M' +
        (o.x + u.x) +
        " " +
        (o.y + u.y) +
        " l" +
        w.x +
        " " +
        w.y +
        " " +
        -u.x +
        " " +
        -u.y +
        '" stroke="' +
        rust +
        '" stroke-width="1.5"/>',
    );
  }
  function projectTo(name: string, p: Vec, foot: Vec, base: Vec, end: Vec) {
    segment(name, p, foot);
    const length = (q: Vec) => Math.hypot(q.x - foot.x, q.y - foot.y);
    right(foot, p, length(base) > length(end) ? base : end);
    if (
      !result.points.some(
        (t) => Math.hypot(t.x - foot.x, t.y - foot.y) * f.scale < 7,
      )
    )
      mark("H", foot, false, 3.2);
  }
  for (const { name, shape, color } of rings) {
    const o = project(shape.center);
    const r = shape.radius! * f.scale;
    avoid.push((x, y, h) => {
      const dx = Math.abs(o.x - x),
        dy = Math.abs(o.y - y);
      return (
        Math.hypot(Math.max(0, dx - h - 2), Math.max(0, dy - 11)) <= r &&
        Math.hypot(dx + h + 2, dy + 11) >= r
      );
    });
    base += group(
      "circle",
      name,
      '<circle cx="' +
        o.x +
        '" cy="' +
        o.y +
        '" r="' +
        shape.radius! * f.scale +
        '" stroke="' +
        color +
        '" stroke-width="2.4" fill="' +
        color +
        '" fill-opacity=".045"' +
        (mode === "circles" && name === "D" ? ' stroke-dasharray="8 3"' : "") +
        "/>",
    );
  }
  if (mode === "lines" || mode === "lineCircle") fromLine("AB", a, l, blue);
  if (state.mode === "lines") {
    fromLine("MN", m, k, green, "8 3");
    if (guides && l?.angle && visible(f, a, 21)) {
      // The positive horizontal ray at A is the same for either order
      // of the endpoints. In screen coordinates y increases downwards.
      const p = project(a),
        angle = (l.angle * Math.PI) / 180,
        r = 16;
      const end = v(p.x + r * Math.cos(angle), p.y - r * Math.sin(angle));
      const arc =
        "M" +
        (p.x + r) +
        " " +
        p.y +
        " A" +
        r +
        " " +
        r +
        " 0 0 0 " +
        end.x +
        " " +
        end.y;
      assist += group(
        "guide",
        "inclination",
        '<path d="' +
          arc +
          '" stroke="' +
          blue +
          '" stroke-width="2"/>' +
          line(p.x, p.y, p.x + 20, p.y, blue, 1.4, "3 2"),
      );
      avoid.push(
        (x, y, h) =>
          Math.hypot(
            Math.max(0, Math.abs(x - p.x) - h),
            Math.max(0, Math.abs(y - p.y) - 10),
          ) <
          r + 2,
      );
    }
    if (guides && state.projection)
      projectTo("distance", m, state.projection.foot, a, state.b);
  }
  if (state.mode === "lineCircle" && guides && state.result.foot)
    projectTo("distance", c.center, state.result.foot, a, state.b);
  if (state.mode === "circles") {
    const { axis, points, foot } = state.result;
    if (guides && c.radius !== null && d.radius !== null)
      segment("centers", c.center, d.center);
    if (axis && points.length === 1) fromLine("common", points[0], axis, rust);
    if (guides && points.length === 2 && foot) {
      mark("H", foot, false, 3.2);
      right(foot, c.center, points[0]);
    }
  }
  if (state.mode === "tangent") {
    const { points, lines } = state.result;
    if (guides && c.radius !== null) segment("distance", a, c.center);
    lines.forEach(({ normal }, i) => {
      infinite("T" + (i + 1), a, normal, blue, i ? "7 3" : "");
      if (guides) {
        segment("normal", c.center, points[i], rust, "", 1.8);
        right(points[i], c.center, a);
      }
    });
  } else if (guides && result.points.length === 2) {
    const [p, q] = result.points;
    segment("chord", p, q, rust, "", 3.4);
    segment("normal", c.center, p);
    if (mode === "circles") segment("normal", d.center, p);
  }
  const ordered = handles
    .slice()
    .sort((x, y) => Number(y.name === focus) - Number(x.name === focus));
  for (const handle of ordered.slice().reverse()) {
    const { point, name, color } = handle;
    const p = project(point);
    if ((name === "R" || name === "S") && guides)
      segment(
        "radius",
        name === "R" ? c.center : d.center,
        point,
        color,
        "3 4",
        1.3,
      );
    if (!compact) {
      const active = focus === name;
      const r = active ? 10 : 6.6;
      spots += group(
        "handle",
        name,
        '<circle cx="' +
          p.x +
          '" cy="' +
          p.y +
          '" r="' +
          r +
          '" stroke="' +
          color +
          '" fill="' +
          color +
          '" fill-opacity="' +
          (active ? ".17" : ".09") +
          '" stroke-width="' +
          (active ? 2 : 1.6) +
          '"/>' +
          dot(p.x, p.y, color, name !== "R" && name !== "S", 2.8),
      );
    }
  }
  marks.unshift(...ordered);
  result.points.forEach((p, i) => mark(i ? "Y" : "X", p, true, 4.3));
  // Only the handle hit areas claim a drag. Swiping the blank graph still scrolls.
  if (!compact)
    for (const { point } of handles) {
      const p = project(point);
      spots +=
        '<circle class="lc-hit" cx="' +
        p.x +
        '" cy="' +
        p.y +
        '" r="24" fill="transparent" stroke="none"/>';
    }
  const title = {
    lines: "两条直线与交点",
    lineCircle: "直线与圆及垂足",
    circles: "两圆与公共点",
    tangent: "过给定点的圆的切线",
  }[mode];
  return svg(
    width,
    height,
    base +
      assist +
      ink +
      spots +
      plotLabels(f, marks, (x, y, h) => avoid.some((test) => test(x, y, h))),
    title + "，横纵轴等比例",
  );
}
