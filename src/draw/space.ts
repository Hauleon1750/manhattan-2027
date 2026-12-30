import {
  add3,
  cross3,
  dot3,
  facing3,
  mul3,
  norm3,
  sub3,
  unit3,
  type Mesh3,
  type Projector3,
  type Screen3,
  type V3,
} from "../math/space.ts";
import { blue, green, line } from "./svg.ts";

export const px3 = (n: number) => Math.round(n * 1000) / 1000;
const xy = (s: Screen3) => px3(s.x) + " " + px3(s.y);
const trace = (points: Screen3[], close: boolean) =>
  points.length ? "M" + points.map(xy).join("L") + (close ? "Z" : "") : "";
export function path3(p: Projector3, points: readonly V3[], close = false) {
  return trace(points.map(p.project), close);
}
export function segment3(
  p: Projector3,
  a: V3,
  b: V3,
  color = blue,
  width = 1.6,
  dash = "",
) {
  const v = p.project(a),
    w = p.project(b);
  return line(px3(v.x), px3(v.y), px3(w.x), px3(w.y), color, width, dash);
}
export interface MeshOptions3 {
  hidden?: boolean;
  opacity?: number;
  color?: string;
  // For a surface of revolution only draw rims and silhouette generators.
  smooth?: boolean;
}

// Concatenate rim segments before stroking them. Restarting the dash
// pattern on every 1–3 px chord would make rear arcs appear solid.
function strokes(edges: Mesh3["edges"], points: Screen3[]) {
  let d = "",
    last = -1;
  for (const e of edges) {
    let { a, b } = e;
    if (b === last) [a, b] = [b, a];
    if (a !== last) d += "M" + xy(points[a]);
    d += "L" + xy(points[b]);
    last = b;
  }
  return d;
}
const light = unit3([-0.45, -0.6, 1]);
export function drawMesh3(
  mesh: Mesh3,
  p: Projector3,
  options: MeshOptions3 = {},
) {
  const {
    hidden = true,
    opacity = 0.62,
    color = blue,
    smooth = false,
  } = options;
  const facing = facing3(mesh, p),
    points = mesh.vertices.map(p.project);
  const visible: Mesh3["edges"] = [],
    rear: Mesh3["edges"] = [];
  // Each edge used by exactly one visible lateral facet lies on the
  // projected boundary. Orient those edges consistently so the hole of
  // an annulus gets the opposite winding without drawing internal seams.
  const rim = new Map<number, number>();
  for (const edge of mesh.edges) {
    const show = edge.faces.some((i) => facing[i]);
    if (
      smooth &&
      mesh.vertices[edge.a][2] !== mesh.vertices[edge.b][2] &&
      (!show || edge.faces.every((i) => facing[i]))
    )
      continue;
    if (smooth && show) {
      const lateral = edge.faces.filter(
        (i) => facing[i] && mesh.faces[i].indices.length <= 4,
      );
      if (lateral.length === 1) {
        const { a, b } = edge;
        const face = mesh.faces[lateral[0]].indices;
        if (face[(face.indexOf(a) + 1) % face.length] === b) rim.set(a, b);
        else rim.set(b, a);
      }
    }
    (show ? visible : rear).push(edge);
  }
  let fill = "",
    curved = "";
  while (rim.size) {
    let index = rim.keys().next().value!;
    const cycle: Screen3[] = [];
    while (rim.has(index)) {
      cycle.push(points[index]);
      const next = rim.get(index)!;
      rim.delete(index);
      index = next;
    }
    curved += trace(cycle, true);
  }
  for (const [i, f] of mesh.faces.entries()) {
    if (!facing[i] || (smooth && f.indices.length <= 4)) continue;
    const d = trace(
      f.indices.map((j) => points[j]),
      true,
    );
    const cap = Math.abs(f.normal[2]) > 0.999999999;
    const tint = cap
      ? "var(--gold)"
      : Math.abs(f.normal[1]) >= Math.abs(f.normal[0])
        ? color
        : green;
    const a = cap ? 0.52 : 0.29 - 0.12 * dot3(light, f.normal);
    fill +=
      '<path d="' +
      d +
      '" fill="var(--paper)"/><path d="' +
      d +
      '" fill="' +
      tint +
      '" fill-opacity="' +
      px3(a) +
      '"/>';
  }
  if (curved) {
    // Side faces share a silhouette. Use one path to avoid background
    // cracks between adjacent antialiased triangles.
    fill +=
      '<defs><linearGradient id="sp-side"><stop stop-color="' +
      color +
      '" stop-opacity=".44"/><stop offset=".34" stop-color="' +
      color +
      '" stop-opacity=".08"/><stop offset="1" stop-color="' +
      green +
      '" stop-opacity=".52"/></linearGradient></defs>' +
      '<path d="' +
      curved +
      '" fill="var(--paper)"/><path d="' +
      curved +
      '" fill="url(#sp-side)"/>';
  }
  const edges = (list: Mesh3["edges"], back: boolean) => {
    if (!list.length) return "";
    return (
      '<path data-sp="' +
      (back ? "hidden" : "visible") +
      '" data-count="' +
      list.length +
      '" d="' +
      strokes(list, points) +
      '" stroke="' +
      color +
      '" ' +
      (back
        ? 'stroke-width="1.35" opacity=".66" stroke-dasharray="5 4"'
        : 'stroke-width="2"') +
      "/>"
    );
  };
  return (
    '<g data-sp="mesh" stroke-linejoin="round" stroke-linecap="round"><g stroke="none" opacity="' +
    opacity +
    '">' +
    fill +
    "</g>" +
    (hidden ? edges(rear, true) : "") +
    edges(visible, false) +
    "</g>"
  );
}

// In perspective the visible outline comes from a small circle on the
// sphere, not its equator. Each tangent point T satisfies OT·ET = 0.
export function silhouette3(
  p: Projector3,
  center: V3,
  radius: number,
  samples = 96,
) {
  const toward = p.towardEye(center),
    nz = unit3(toward);
  const offset = p.perspective ? radius ** 2 / norm3(toward) : 0;
  const r = Math.sqrt(Math.max(0, (radius - offset) * (radius + offset)));
  const c = add3(center, mul3(nz, offset));
  const x = unit3(cross3(Math.abs(nz[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0], nz));
  const y = cross3(nz, x);
  return Array.from({ length: samples }, (_, i) => {
    const t = (2 * Math.PI * i) / samples;
    return add3(c, add3(mul3(x, r * Math.cos(t)), mul3(y, r * Math.sin(t))));
  });
}

export interface Label3 {
  point: V3;
  text: string;
  color?: string;
  dimension?: boolean;
}
const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
interface Tag3 {
  x: number;
  y: number;
  text: string;
  color: string;
  dimension?: boolean;
}
export function labels3(p: Projector3, labels: readonly Label3[]) {
  const tags: Tag3[] = [];
  for (const tag of labels) {
    const { x, y } = p.project(tag.point);
    if (x < 0 || x > p.width || y < 0 || y > p.height) continue;
    const same =
      !tag.dimension &&
      tags.find((k) => !k.dimension && Math.hypot(x - k.x, y - k.y) < 3);
    if (same) same.text += "·" + tag.text;
    else
      tags.push({
        x,
        y,
        text: tag.text,
        color: tag.color ?? "var(--ink)",
        dimension: tag.dimension,
      });
  }
  let text = "",
    leaders = "";
  const placed: { x: number; y: number; w: number }[] = [];
  for (const tag of tags) {
    const { x, y } = tag;
    const w =
      3 +
      Array.from(tag.text).reduce(
        (a, c) => a + (/[\u4e00-\u9fff]/.test(c) ? 7.5 : c === "·" ? 3 : 5),
        0,
      );
    const out = Math.atan2(y - p.height / 2, x - p.width / 2);
    let best = { x, y, score: Infinity };
    for (const dist of [14, 24, 36, 51, 68]) {
      for (const shift of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) {
        const a = out + (shift * Math.PI) / 6;
        const X = Math.max(
          w + 2,
          Math.min(p.width - w - 2, x + (dist + w - 6) * Math.cos(a)),
        );
        const Y = Math.max(15, Math.min(p.height - 15, y + dist * Math.sin(a)));
        const collisions = placed.filter(
          (q) => Math.abs(q.x - X) < q.w + w && Math.abs(q.y - Y) < 24,
        ).length;
        const covered = tags.filter(
          (q) => Math.abs(q.x - X) < w + 3 && Math.abs(q.y - Y) < 12,
        ).length;
        const score =
          collisions * 1000 + covered * 100 + dist + Math.abs(shift) * 2;
        if (score < best.score) best = { x: X, y: Y, score };
      }
      if (best.score < dist + 10) break;
    }
    placed.push({ ...best, w });
    if (Math.hypot(x - best.x, y - best.y) > 20)
      leaders += line(
        px3(x),
        px3(y),
        px3(best.x),
        px3(best.y),
        "var(--axis)",
        0.85,
      );
    text +=
      '<text x="' +
      px3(best.x) +
      '" y="' +
      px3(best.y + 4.5) +
      '" fill="' +
      tag.color +
      '">' +
      escape(tag.text) +
      "</text>";
  }
  return (
    '<g data-sp="labels">' +
    leaders +
    '<g stroke="var(--paper)" stroke-width="3.2" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" font-family="var(--serif)" font-size="14" font-style="italic" font-weight="600">' +
    text +
    "</g></g>"
  );
}
