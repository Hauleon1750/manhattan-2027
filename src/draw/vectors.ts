import {
  v,
  origin,
  isZero,
  type Vec,
  type VectorState,
} from "../math/vectors.ts";
import { svg, line, label, dot, blue, green, rust } from "./svg.ts";

export type Law = "triangle" | "parallel";
export type Handle = "a" | "b";
const colors = { a: blue, b: green, c: rust };
type Arrow = {
  id: string;
  start: Vec;
  end: Vec;
  tone: keyof typeof colors;
  tag: string;
  dashed: boolean;
};
const size = (p: Vec) => Math.max(Math.abs(p.x), Math.abs(p.y));
const equal = (p: Vec, q: Vec) => p.x === q.x && p.y === q.y;
export function vectorScene(state: VectorState, law: Law) {
  const { a, b, c, mode, first, second } = state;
  const arrows: Arrow[] = [];
  function add(
    id: string,
    start: Vec,
    end: Vec,
    tone: Arrow["tone"],
    tag = "",
    dashed = true,
  ) {
    arrows.push({ id, start, end, tone, tag, dashed });
  }
  const combine = mode === "combine" || mode === "decompose";
  // An almost singular basis can give terms many orders of magnitude larger
  // than the target. Preserve the true input vectors & target in that case.
  const limited = !!(
    mode === "decompose" &&
    first &&
    second &&
    Math.max(size(first), size(second)) >
      12 * Math.max(size(a), size(b), size(state.target))
  );
  const build =
    mode === "add" || (mode === "subtract" && law === "parallel") || combine;
  let corners: Vec[] = [];
  if (build && first && second && c && !limited) {
    const p = first,
      q = second;
    if (!equal(p, a) && !isZero(p)) add("first", origin, p, "a", "λa");
    if (!equal(q, b) && !isZero(q))
      add("second", origin, q, "b", combine ? "μb" : "−b");
    if (!isZero(p) && !isZero(q)) {
      add("shift-b", p, c, "b");
      if (law === "parallel") {
        add("shift-a", q, c, "a");
        if (!state.rel.collinear) corners = [origin, p, c, q];
      }
    }
  }
  if (mode === "translate" && !isZero(b))
    add("connector", a, state.destination, "b");
  add("a", origin, a, "a", "a", false);
  add("b", origin, b, "b", mode === "translate" ? "b·P" : "b", false);
  if (c) {
    if (mode === "subtract" && law === "triangle")
      add("c", b, a, "c", "c", false);
    else if (mode === "translate")
      add("c", b, state.destination, "c", "c·Q", false);
    else add("c", origin, c, "c", "c", false);
  }
  return { state, law, arrows, corners, limited };
}
// Projection experiments share the same arrowheads, labels, handles and
// uniform axes. Optional guides are drawn between the grid and arrows.
export interface VectorSketch {
  state: { a: Vec; b: Vec; c: Vec | null; mode: string };
  arrows: Arrow[];
  corners: Vec[];
  law?: Law;
  name?: string;
  axisNames?: [string, string];
  avoidArrowLabels?: boolean;
  guides?: (plane: VectorPlane) => string;
}

export function vectorPlane(
  width: number,
  height: number,
  scene: Pick<VectorSketch, "arrows">,
) {
  const points = scene.arrows.flatMap((a) => [a.start, a.end]);
  // Zoom both axes together when the entire construction is very small.
  // An all-zero drawing retains the normal coordinate window for dragging.
  const extent = Math.max(...points.map(size));
  const unit = Math.min(1, extent / 2) || 1;
  const scale = Math.min(
    (width / 2 - 24) / Math.max(4 * unit, ...points.map((p) => Math.abs(p.x))),
    (height / 2 - 22) / Math.max(3 * unit, ...points.map((p) => Math.abs(p.y))),
  );
  const project = (p: Vec) =>
    v(width / 2 + p.x * scale, height / 2 - p.y * scale);
  const unproject = (p: Vec) =>
    v((p.x - width / 2) / scale, (height / 2 - p.y) / scale);
  return { width, height, scale, project, unproject };
}
export type VectorPlane = ReturnType<typeof vectorPlane>;
const xy = (p: Vec) => p.x + "," + p.y;
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

export function vectorGraph(
  scene: VectorSketch,
  plane: VectorPlane,
  focus: Handle,
  components: boolean,
  compact = false,
) {
  const { width: w, height: h, scale, project } = plane;
  const o = project(origin),
    { state, arrows, corners } = scene;
  const step = 10 ** Math.floor(Math.log10(22 / scale));
  const gap = step * [1, 2, 5, 10].find((i) => step * i * scale >= 22)!;
  const axis = "var(--axis)",
    grid = "var(--grid)";
  let lines = "",
    inks = "",
    texts = "";
  const taken: { p: Vec; half: number }[] = [];
  function reserve(p: Vec, half = 7) {
    taken.push({ p, half });
  }
  function free(p: Vec, half: number) {
    return (
      p.x >= half + 2 &&
      p.x <= w - half - 2 &&
      p.y >= 10 &&
      p.y <= h - 10 &&
      !taken.some(
        (t) =>
          Math.abs(t.p.x - p.x) < t.half + half + 2 &&
          Math.abs(t.p.y - p.y) < 16,
      )
    );
  }
  function write(
    p: Vec,
    text: string,
    col: string,
    font: number,
    half: number,
  ) {
    reserve(p, half);
    texts += label(p.x, p.y + font * 0.33, text, col, font);
  }
  const gridTicks: { p: Vec; n: number }[] = [];
  for (const horizontal of [true, false]) {
    const extent = horizontal ? w : h;
    const count = Math.floor((extent / 2 - 4) / (gap * scale));
    for (let i = -count; i <= count; i++) {
      if (!i) continue;
      const n = +(i * gap).toPrecision(7),
        q = project(horizontal ? v(n, 0) : v(0, n));
      if (!compact)
        lines += horizontal
          ? line(q.x, 4, q.x, h - 4, grid, 0.85)
          : line(4, q.y, w - 4, q.y, grid, 0.85);
      if (!compact && (gap * scale >= 36 || i % 2 === 0 || count === 1))
        gridTicks.push({
          p: horizontal
            ? v(q.x, o.y + 14)
            : v(o.x - 11 - 3 * (String(n).length - 1), q.y),
          n,
        });
    }
  }
  lines +=
    line(3, o.y, w - 4, o.y, axis, 1.15) + line(o.x, h - 3, o.x, 4, axis, 1.15);
  lines +=
    '<path d="M' +
    (w - 10) +
    " " +
    (o.y - 3.5) +
    "l6 3.5 -6 3.5 M" +
    (o.x - 3.5) +
    ' 10l3.5 -6 3.5 6" stroke="' +
    axis +
    '" stroke-width="1.5"/>';
  if (!compact) {
    const [horizontal, vertical] = scene.axisNames ?? ["x", "y"];
    const halfX = horizontal.length === 1 ? 6 : 14;
    const halfY = vertical.length === 1 ? 6 : 14;
    write(v(w - halfX - 4, o.y - 13), horizontal, axis, 14, halfX);
    write(v(o.x + halfY + 6, 11), vertical, axis, 14, halfY);
    reserve(o);
  }
  if (corners.length)
    lines +=
      '<polygon class="vector-parallelogram" points="' +
      corners.map((p) => xy(project(p))).join(" ") +
      '" fill="' +
      rust +
      '" fill-opacity=".075" stroke="none"/>';
  if (components && !compact) {
    const p = project(state[focus]);
    lines +=
      '<path class="component-lines" d="M' +
      xy(v(o.x, p.y)) +
      " L" +
      xy(p) +
      " L" +
      xy(v(p.x, o.y)) +
      '" stroke="' +
      colors[focus] +
      '" stroke-dasharray="3 4" stroke-width="1.4" opacity=".78"/>';
  }
  if (scene.guides) lines += scene.guides(plane);
  // The tip, not the base of the arrowhead, is the exact projected endpoint.
  for (const { id, start, end, tone, dashed } of arrows) {
    const p = project(start),
      q = project(end),
      length = dist(p, q),
      col = colors[tone];
    reserve(q);
    let body = "";
    if (equal(start, end)) {
      if (!dashed)
        body =
          '<circle class="zero-vector" cx="' +
          q.x +
          '" cy="' +
          q.y +
          '" r="' +
          { a: 6, b: 9, c: 12 }[tone] +
          '" stroke="' +
          col +
          '" stroke-width="1.8"/>';
    } else if (length < 1) {
      body = dot(q.x, q.y, col, true, 1);
    } else {
      const dx = (q.x - p.x) / length,
        dy = (q.y - p.y) / length;
      const head = Math.min(length * 0.44, compact ? 8 : dashed ? 8 : 11);
      const base = v(q.x - head * dx, q.y - head * dy);
      const side = (sign: number) =>
        xy(
          v(base.x + sign * head * 0.46 * dy, base.y - sign * head * 0.46 * dx),
        );
      body = line(
        p.x,
        p.y,
        base.x + dx * head * 0.16,
        base.y + dy * head * 0.16,
        col,
        dashed ? 1.95 : tone === "c" ? 3 : 3.6,
        dashed ? "5 3" : "",
      );
      body +=
        '<polygon class="arrow-head" points="' +
        xy(q) +
        " " +
        side(1) +
        " " +
        side(-1) +
        '" stroke="none" fill="' +
        col +
        '"/>';
    }
    inks += '<g class="vector-arrow" data-vector="' + id + '">' + body + "</g>";
  }
  if (!compact) {
    const ordered: Handle[] = focus === "a" ? ["b", "a"] : ["a", "b"];
    for (const key of ordered) {
      const p = project(state[key]);
      inks +=
        '<g class="vector-handle" data-handle="' +
        key +
        '"><circle cx="' +
        p.x +
        '" cy="' +
        p.y +
        '" r="' +
        (focus === key ? 10 : 7) +
        '" stroke="' +
        colors[key] +
        '" fill="' +
        colors[key] +
        '" fill-opacity=".12" stroke-width="' +
        (focus === key ? 1.9 : 1.3) +
        '"/></g>';
    }
    // For dense constructions, prefer labels outside all arrow shafts.
    const shafts = scene.avoidArrowLabels
      ? arrows.map(({ start, end }) => {
          const p = project(start),
            q = project(end);
          const dx = q.x - p.x,
            dy = q.y - p.y;
          return { p, dx, dy, length2: dx * dx + dy * dy };
        })
      : [];
    const onArrow = (q: Vec, half: number) =>
      shafts.some(({ p, dx, dy, length2 }) => {
        const x = q.x - p.x,
          y = q.y - p.y;
        const t = length2
          ? Math.max(0, Math.min(1, (x * dx + y * dy) / length2))
          : 0;
        return Math.abs(x - t * dx) < half + 3 && Math.abs(y - t * dy) < 10;
      });
    function tag(text: string, end: Vec, angle: number, col: string) {
      let fallback: Vec | undefined;
      const half = text.length > 1 ? 13 : 7;
      for (const r of [17, 26, 34])
        for (const angleOffset of [
          0,
          0.8,
          -0.8,
          1.57,
          -1.57,
          2.36,
          -2.36,
          Math.PI,
        ]) {
          const p = v(
            end.x + Math.cos(angle + angleOffset) * r,
            end.y + Math.sin(angle + angleOffset) * r,
          );
          if (free(p, half)) {
            if (onArrow(p, half)) {
              fallback ??= p;
              continue;
            }
            write(p, text, col, 16, half);
            return;
          }
        }
      if (fallback) write(fallback, text, col, 16, half);
    }
    for (const a of [...arrows].reverse()) {
      if (!a.tag) continue;
      const p = project(a.start),
        q = project(a.end);
      const subtract =
        a.id === "c" &&
        state.mode === "subtract" &&
        scene.law === "triangle" &&
        dist(p, q) > 42;
      tag(
        a.tag,
        subtract ? v((p.x + q.x) / 2, (p.y + q.y) / 2) : q,
        Math.atan2(q.y - p.y, q.x - p.x) + (subtract ? Math.PI / 2 : 0),
        colors[a.tone],
      );
    }
    tag("O", o, Math.PI * 0.75, axis);
    texts = '<g class="vector-labels">' + texts + "</g>";
    for (const { p, n } of gridTicks) {
      const half = 3.5 * String(n).length;
      if (free(p, half) && !onArrow(p, half))
        write(p, String(n).replaceAll("-", "−"), axis, 12, half);
    }
  }
  const name =
    scene.name ??
    (state.c
      ? "平面向量图，蓝色 a、绿色 b、棕色 c，横纵轴等比例"
      : "平面向量图，零向量无法单位化");
  return svg(w, h, lines + inks + '<g class="ticks">' + texts + "</g>", name);
}
