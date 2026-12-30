import {
  add3,
  mean3,
  mul3,
  norm3,
  projector3,
  sub3,
  type Camera3,
  type V3,
} from "../math/space.ts";
import {
  names,
  track,
  vertexName,
  type Section,
  type Relations,
} from "../math/sections.ts";
import {
  drawMesh3,
  labels3,
  path3,
  px3,
  segment3,
  type Label3,
} from "./space.ts";
import { dot, line, svg, label, blue, green, rust } from "./svg.ts";

export type SectionView = "solid" | "flat" | "relations";
export function flatMapOf(
  width: number,
  height: number,
  s: Section,
  zoom: number,
) {
  const radius = Math.max(
    0,
    ...s.points.map((p) => norm3(sub3(p.xyz, s.center))),
  );
  const scale =
    (zoom * Math.max(1, Math.min(width, height) - 58)) / (2 * (radius || 1));
  const position = (p: V3) => {
    const [u, v] = s.project(p);
    return { x: width / 2 + scale * u, y: height / 2 - scale * v };
  };
  return { position, scale };
}
export function sectionFrame(
  width: number,
  height: number,
  s: Section,
  camera: Camera3,
  view: SectionView,
) {
  const { mesh, center } = s;
  const hub =
    s.points.length === 0 ? mean3([mesh.center, center]) : mesh.center;
  const radius = Math.max(
    ...[...mesh.vertices, center].map((p) => norm3(sub3(p, hub))),
  );
  const projector = projector3(width, height, hub, 1.12 * radius, camera, 22);
  const flat = flatMapOf(width, height, s, camera.zoom);
  return { width, height, projector, view, flat, radius };
}
type Frame = ReturnType<typeof sectionFrame>;

const fill = (
  d: string,
  color: string,
  opacity: number,
  stroke: number,
  dash = "none",
) =>
  '<path d="' +
  d +
  '" stroke="' +
  color +
  '" fill="' +
  color +
  '" fill-opacity="' +
  opacity +
  '" stroke-width="' +
  stroke +
  '" stroke-linejoin="round" stroke-dasharray="' +
  dash +
  '"/>';
function patch(s: Section, r: number) {
  if (s.area > 0)
    return s.points.map((p) =>
      add3(s.center, mul3(sub3(p.xyz, s.center), 1.14)),
    );
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) =>
    add3(
      s.center,
      add3(mul3(s.plane.i, r * x * 0.53), mul3(s.plane.j, r * y * 0.53)),
    ),
  );
}
export const intersectionName = (s: Section, i: number) => {
  const pt = s.points[i];
  return pt.vertex === undefined ? "IJKLMN"[i] : pt.from;
};
export function sectionDiagram(
  f: Frame,
  s: Section,
  rel: Relations,
  labels: boolean,
  guides: boolean,
) {
  const { width, height, view, projector: p } = f,
    flat = view === "flat",
    relation = view === "relations";
  const { mesh, points } = s;
  const position = flat ? f.flat.position : p.project;
  const tags: Label3[] = [];
  const face = points.map((pt) => pt.xyz);
  const path = (vertices: readonly V3[], closed = false) =>
    flat
      ? vertices
          .map((v, k) => {
            const { x, y } = position(v);
            return (k ? "L" : "M") + px3(x) + " " + px3(y);
          })
          .join("") + (closed ? "Z" : "")
      : path3(p, vertices, closed);
  let body = "";
  if (!flat) {
    body += drawMesh3(mesh, p, { opacity: 0.38, hidden: true });
    body +=
      '<g data-sc-plane="true">' +
      fill(path(patch(s, f.radius), true), green, 0.075, 1.3, "4 4") +
      "</g>";
    if (labels)
      mesh.vertices.forEach((point, i) =>
        tags.push({ point, text: vertexName(i) }),
      );
  }
  if (points.length >= 3) {
    body +=
      '<g data-sc-section="true">' +
      fill(path(face, true), green, flat ? 0.17 : 0.28, 2.5) +
      "</g>";
    if (guides && !relation) {
      for (let i = 2; i < face.length - 1; i++) {
        body +=
          '<path d="' +
          path([face[0], face[i]]) +
          '" stroke="' +
          green +
          '" stroke-width="1.2" stroke-dasharray="5 4"/>';
      }
    }
  } else if (points.length === 2)
    body +=
      '<path d="' + path(face) + '" stroke="' + green + '" stroke-width="4"/>';
  if (flat && !face.length)
    body += label(width / 2, height / 2, "没有公共点", rust, 15);
  if (!relation) {
    points.forEach((q, i) => {
      const { x, y } = position(q.xyz);
      body +=
        '<g data-sc-cross="' +
        i +
        '">' +
        dot(px3(x), px3(y), green, true, 3.5) +
        "</g>";
      const name = intersectionName(s, i);
      if (labels && (flat || q.vertex === undefined))
        tags.push({ point: q.xyz, text: name, color: green });
    });
    if (!flat) {
      const anchor = p.project(s.center);
      const x = Math.max(
        15,
        Math.min(
          width - 15,
          anchor.x +
            (points.length === 1 ? (anchor.x < width / 2 ? 30 : -30) : 0),
        ),
      );
      const y = Math.max(15, Math.min(height - 15, anchor.y));
      if (x !== anchor.x || y !== anchor.y)
        body += line(x, y, anchor.x, anchor.y, rust, 1.1, "3 3");
      body +=
        '<g data-sc-grip="true" transform="translate(' +
        px3(x) +
        " " +
        px3(y) +
        ')">' +
        '<circle r="10.5" fill="var(--paper)" stroke="' +
        rust +
        '" stroke-width="1.7"/>' +
        '<path d="M-4 -2L0 -6L4 -2M-4 2L0 6L4 2M0 -6V6" stroke="' +
        rust +
        '" stroke-width="1.6"/><circle r="22" stroke="none" fill="transparent"/></g>';
    }
  } else {
    const [a, b] = track(mesh),
      start = mesh.vertices[a],
      end = mesh.vertices[b];
    body +=
      '<g data-sc-base="true">' +
      fill(
        path([rel.e, rel.f, rel.g], true),
        "var(--accent)",
        0.15,
        1.6,
        "4 3",
      ) +
      "</g>";
    body +=
      segment3(p, rel.a, rel.b, blue, 3.9) +
      segment3(p, rel.c, rel.d, rust, 2.8, "7 2");
    if (guides) body += segment3(p, start, end, "var(--accent)", 1.8, "3 4");
    body += segment3(p, start, rel.p, "var(--accent)", 2.4);
    const q = p.project(rel.p);
    body +=
      '<g data-sc-marker="true">' +
      dot(px3(q.x), px3(q.y), rust, true, 4.5) +
      "</g>";
    if (labels) tags.push({ point: rel.p, text: "P", color: rust });
    if (
      rel.hit &&
      rel.fraction !== undefined &&
      rel.fraction >= 0 &&
      rel.fraction <= 1 &&
      guides
    ) {
      const hit = p.project(rel.hit);
      body += dot(hit.x, hit.y, green, false, 4.8);
      if (labels) tags.push({ point: rel.hit, text: "T", color: green });
    }
  }
  if (labels)
    body += labels3(
      flat
        ? { ...p, project: (v: V3) => ({ ...f.flat.position(v), depth: 0 }) }
        : p,
      tags,
    );
  const caption = relation
    ? "动点 P 沿 " +
      names(track(mesh)) +
      " 移动，直线 " +
      rel.m +
      " 与 " +
      rel.l +
      "，参考平面 " +
      rel.beta
    : (flat ? "截面正视图" : "立体与截平面") +
      "，共有 " +
      points.length +
      " 个不同交点或顶点";
  return svg(width, height, body, caption);
}
