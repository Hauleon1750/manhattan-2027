import {
  add3,
  dot3,
  mean3,
  mul3,
  norm3,
  projector3,
  sub3,
  type Camera3,
  type Projector3,
  type V3,
} from "../math/space.ts";
import {
  boxMesh,
  solidsData,
  type Companion,
  type Solid,
  type SphereRelation,
} from "../math/solids.ts";
import { developSolid, type Net3 } from "../math/solids-net.ts";
import {
  drawMesh3,
  labels3,
  path3,
  segment3,
  silhouette3,
  type Label3,
} from "./space.ts";
import { blue, dot, green, rust, svg } from "./svg.ts";

export interface SolidLayers {
  opacity?: number;
  labels?: boolean;
  auxiliary?: boolean;
  hidden?: boolean;
  net?: number;
  pair?: Companion | null;
  relation?: SphereRelation | null;
}

const origin: V3 = [0, 0, 0],
  X: V3 = [1, 0, 0],
  Y: V3 = [0, 1, 0],
  Z: V3 = [0, 0, 1];
function limits(net: Net3) {
  const points = [...net.base, ...net.top, ...net.sides.flat()];
  const low = [Infinity, Infinity, Infinity],
    high = low.map((x) => -x);
  for (const v of points)
    for (let i = 0; i < 3; i++) {
      low[i] = Math.min(low[i], v[i]);
      high[i] = Math.max(high[i], v[i]);
    }
  const center: V3 = [
    (low[0] + high[0]) / 2,
    (low[1] + high[1]) / 2,
    (low[2] + high[2]) / 2,
  ];
  let radius = 0;
  for (const v of points) radius = Math.max(radius, norm3(sub3(v, center)));
  return { center, radius };
}
function path(d: string, color: string, width: number, dash = "") {
  return (
    '<path d="' +
    d +
    '" stroke="' +
    color +
    '" stroke-width="' +
    width +
    '"' +
    (dash ? ' stroke-dasharray="' + dash + '" opacity=".65"' : "") +
    "/>"
  );
}

// Solve the exact tangent condition on a great circle. Arcs are then
// tessellated independently so that dashes stop at the limb.
function greatCircle(
  p: Projector3,
  c: V3,
  r: number,
  u: V3,
  v: V3,
  hidden: boolean,
) {
  const e = p.towardEye(c),
    a = dot3(u, e),
    b = dot3(v, e);
  const amp = Math.hypot(a, b);
  if (!p.perspective && amp < 1e-14) return "";
  const half = p.perspective
    ? amp <= r
      ? 0
      : Math.acos(r / amp)
    : Math.PI / 2;
  const phase = Math.atan2(b, a);
  function arc(start: number, end: number) {
    const n = Math.max(1, Math.ceil((96 * (end - start)) / (2 * Math.PI)));
    return path3(
      p,
      Array.from({ length: n + 1 }, (_, i) => {
        const t = start + (i * (end - start)) / n;
        return add3(
          c,
          add3(mul3(u, r * Math.cos(t)), mul3(v, r * Math.sin(t))),
        );
      }),
    );
  }
  return (
    (hidden
      ? path(arc(phase + half, phase + 2 * Math.PI - half), green, 1.1, "4 4")
      : "") + (half ? path(arc(phase - half, phase + half), green, 1.28) : "")
  );
}
function ball(
  p: Projector3,
  c: V3,
  r: number,
  opacity: number,
  hidden: boolean,
  auxiliary: boolean,
) {
  const d = path3(p, silhouette3(p, c, r), true);
  return (
    '<g data-sp="ball"><defs><radialGradient id="sp-sphere" cx=".34" cy=".29" r=".75"><stop stop-color="var(--paper)" stop-opacity=".48"/><stop offset=".57" stop-color="' +
    green +
    '" stop-opacity=".23"/><stop offset="1" stop-color="' +
    green +
    '" stop-opacity=".75"/></radialGradient></defs>' +
    '<path d="' +
    d +
    '" fill="url(#sp-sphere)" fill-opacity="' +
    opacity +
    '" stroke="' +
    green +
    '" stroke-width="1.9"/>' +
    greatCircle(p, c, r, X, Y, hidden) +
    (auxiliary
      ? greatCircle(p, c, r, X, Z, hidden) + greatCircle(p, c, r, Y, Z, hidden)
      : "") +
    "</g>"
  );
}
function vertexLabels(s: Solid, net?: Net3): Label3[] {
  if (!s.mesh) return [];
  const verts = s.mesh.vertices;
  const base = net?.base ?? verts.slice(0, s.count);
  const top = net?.top ?? verts.slice(s.count);
  if (s.rounded) {
    const points: Label3[] = [
      { point: mean3(base), text: "O" },
      { point: base[0], text: "A" },
    ];
    if (s.r > 0)
      points.push(
        { point: mean3(top), text: "O₁" },
        { point: top[0], text: "B" },
      );
    else
      points.push({
        point: net ? net.sides[s.count / 2][2] : top[0],
        text: "P",
      });
    return points;
  }
  const list = base.map((point, i) => ({ point, text: "ABCD"[i] }));
  if (s.r > 0)
    top.forEach((point, i) => list.push({ point, text: "ABCD"[i] + "₁" }));
  else list.push({ point: net ? net.sides[0][2] : top[0], text: "P" });
  return list;
}

function guides(p: Projector3, s: Solid, marks: Label3[]) {
  const a: V3 = [0, 0, -s.h / 2],
    b: V3 = [0, 0, s.h / 2];
  if (!s.mesh) return "";
  const { vertices: v } = s.mesh;
  const edge = (a: V3, b: V3, label: string, dashed = false, color = rust) => {
    marks.push({ point: mean3([a, b]), text: label, color, dimension: true });
    return segment3(p, a, b, color, dashed ? 1.7 : 2.55, dashed ? "5 3" : "");
  };
  let result = "";
  if (s.rounded) {
    result += edge(a, v[0], "R");
    if (s.r !== 0)
      result += edge(b, v[s.count], s.R === s.r ? "R" : "r", false, green);
  } else {
    result += edge(v[0], v[1], "a");
    if (s.id === "box") result += edge(v[1], v[2], "b", false, green);
  }
  if (s.id === "box" || s.id === "cube" || s.id === "prism") {
    result += edge(
      v[1],
      v[s.count + 1],
      s.id === "cube" ? "a" : "h",
      false,
      green,
    );
    result += segment3(p, v[0], v[s.count + 2], rust, 1.5, "5 4");
  } else {
    if (!s.rounded) marks.push({ point: a, text: "O" });
    result += edge(a, b, "h", true);
    if (s.r !== s.R) {
      const m = s.rounded ? v[0] : mean3([v[0], v[1]]);
      const upper = s.rounded ? v[s.count] : b;
      result += edge(m, upper, "ℓ", false, green);
      if (!s.rounded) result += segment3(p, a, m, rust, 1.5, "4 3");
      if (s.id === "frustum") {
        const foot: V3 = [0, -s.r, -s.h / 2];
        result += segment3(p, foot, upper, rust, 1.4, "4 3");
      }
    }
  }
  return '<g data-sp="guides">' + result + "</g>";
}
function drawNet(
  p: Projector3,
  s: Solid,
  net: Net3,
  opacity: number,
  auxiliary: boolean,
) {
  const { base, top, sides } = net;
  const fill = (d: string, color: string, alpha: number) =>
    '<path d="' +
    d +
    '" fill="' +
    color +
    '" fill-opacity="' +
    alpha * opacity +
    '" stroke="none"/>';
  const cap = (points: V3[]) => {
    if (!points.length) return "";
    const d = path3(p, points, true);
    return fill(d, "var(--gold)", 0.65) + path(d, blue, 1.65);
  };
  let result = cap(base);
  if (!s.rounded) {
    const ordered = sides
      .slice()
      .sort((a, b) => p.project(mean3(a)).depth - p.project(mean3(b)).depth);
    for (const face of ordered) {
      const d = path3(p, face, true);
      result += fill(d, blue, 0.31) + path(d, blue, 1.55);
    }
    result += cap(top);
    if (auxiliary) {
      const hinges =
        path3(p, base, true) + (top.length ? path3(p, top.slice(0, 2)) : "");
      result +=
        path(hinges, "var(--paper)", 2.7) + path(hinges, rust, 1.85, "5 3");
    }
  } else {
    const lower = [sides[0][0], ...sides.map((f) => f[1])];
    const upper =
      s.r === 0 ? [sides[0][2]] : [sides[0][3], ...sides.map((f) => f[2])];
    // Use consistent winding so a folded strip can't cancel itself.
    let front = "",
      rear = "";
    for (const face of sides) {
      const [a, b, c] = face.slice(0, 3).map(p.project);
      const d = path3(p, face, true);
      if ((b.x - a.x) * (c.y - a.y) > (b.y - a.y) * (c.x - a.x)) front += d;
      else rear += d;
    }
    result +=
      fill(rear, green, 0.22) +
      fill(front, blue, 0.35) +
      path(path3(p, [...lower, ...upper.slice().reverse()], true), blue, 1.65) +
      cap(top);
    if (auxiliary) {
      const mid = sides.length / 2;
      result += segment3(
        p,
        lower[mid],
        s.r === 0 ? upper[0] : upper[mid],
        rust,
        1.8,
        "5 3",
      );
    }
  }
  return '<g data-sp="net" stroke-linejoin="round">' + result + "</g>";
}

export function plotSolid(
  width: number,
  height: number,
  s: Solid,
  camera: Camera3,
  layers: SolidLayers = {},
) {
  const {
    opacity = 0.62,
    hidden = true,
    labels = true,
    auxiliary = true,
    relation,
  } = layers;
  const net = layers.net ? developSolid(s, layers.net) : null;
  const pair = net ? null : layers.pair;
  const bounds = net
    ? limits(net)
    : pair?.cubeEdge
      ? {
          center: origin,
          radius: Math.max(s.radius, (pair.cubeEdge * Math.sqrt(3)) / 2),
        }
      : pair && relation === "outer"
        ? pair
        : { center: origin, radius: s.radius };
  // An exact fit would make *every* cube or sphere fill the same pixels,
  // hiding all changes of its only dimension. Reserve a decreasing margin
  // while keeping very small positive solids legible.
  const d = s.dimensions[0];
  const fit =
    s.dimensions.length === 1
      ? 0.5 + (0.5 * d) / (d + solidsData[s.id].defaults[0] / 5)
      : 1;
  const p = projector3(
    width,
    height,
    bounds.center,
    bounds.radius / fit,
    camera,
    24,
  );
  const marks = vertexLabels(s, net ?? undefined);
  let drawing = "";
  if (net) drawing += drawNet(p, s, net, opacity, auxiliary);
  else {
    const sphere = s.id === "sphere" ? { center: origin, radius: s.R } : pair;
    const extra = pair?.cubeEdge
      ? boxMesh(pair.cubeEdge, pair.cubeEdge, pair.cubeEdge)
      : null;
    const mesh = s.mesh ?? extra;
    if (extra)
      extra.vertices.forEach((point, i) =>
        marks.push({ point, text: "ABCD"[i % 4] + (i >= 4 ? "₁" : "") }),
      );
    if (mesh)
      drawing += drawMesh3(mesh, p, {
        opacity,
        hidden,
        smooth: !!s.mesh && s.rounded,
      });
    if (sphere) {
      const { center: c, radius: r } = sphere;
      const anchor: V3 =
        mesh && relation === "outer"
          ? mesh.vertices[0]
          : mesh && relation === "inner"
            ? sub3(c, mul3(Z, r))
            : mul3(X, r);
      drawing += ball(p, c, r, opacity, hidden, auxiliary);
      const centerPoint = p.project(c);
      drawing += dot(centerPoint.x, centerPoint.y, green, true, 2.4);
      marks.push({
        point: c,
        text: s.id === "sphere" ? "O" : "S",
        color: green,
      });
      if (auxiliary) {
        drawing += segment3(p, c, anchor, green, 2.2, "5 3");
        marks.push({
          point: mean3([c, anchor]),
          dimension: true,
          text: s.id === "sphere" ? "R" : "ρ",
          color: green,
        });
      }
    }
    if (auxiliary) drawing += guides(p, s, marks);
  }
  if (labels) drawing += labels3(p, marks);
  const name =
    solidsData[s.id].name +
    (net ? "展开过程" : "空间图") +
    (camera.perspective ? "，透视投影" : "，正交投影");
  return svg(width, height, drawing, name);
}
