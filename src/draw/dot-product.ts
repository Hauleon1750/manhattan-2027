import { v, origin, type Vec } from "../math/vectors.ts";
import type { DotState } from "../math/dot-product.ts";
import { type VectorPlane, type VectorSketch } from "./vectors.ts";
import { line, rust, blue, green } from "./svg.ts";

const pair = (p: Vec) => p.x + "," + p.y;
const offset = (p: Vec, u: Vec, n: number) => v(p.x + u.x * n, p.y + u.y * n);
const toward = (p: Vec, q: Vec) => {
  const d = Math.hypot(p.x - q.x, p.y - q.y);
  return d ? v((q.x - p.x) / d, (q.y - p.y) / d) : origin;
};
function square(p: Vec, u: Vec, w: Vec, size: number, name: string) {
  const q = offset(p, u, size);
  return '<path class="' + name + '" d="M' + pair(q) + ' L' +
    pair(offset(q, w, size)) + ' L' + pair(offset(p, w, size)) +
    '" fill="none" stroke="' + rust + '" stroke-width="1.8"/>';
}

function guides(model: DotState, plane: VectorPlane) {
  const { projection, angle, source, target, onto, cross, perpendicular } = model;
  if (!projection || angle === null) return "";
  const { project, width, height, scale } = plane;
  const o = project(origin), p = project(source), h = project(projection.foot);
  const u = toward(o, project(target));
  const axis = onto === "a" ? blue : green;
  const half = Math.min(
    u.x ? (width / 2 - 4) / Math.abs(u.x) : Infinity,
    u.y ? (height / 2 - 4) / Math.abs(u.y) : Infinity,
  );
  const start = offset(o, u, -half), end = offset(o, u, half);
  let marks = '<g class="dot-axis" opacity=".6">' +
    line(start.x,start.y,end.x,end.y,axis,1.4,"5 4") + "</g>";
  const smaller = Math.min(model.lengthA, model.lengthB) * scale;
  if (perpendicular) {
    if (smaller > 4)
      marks += square(o,u,toward(o,p),Math.min(14,smaller * 0.45),"dot-right");
    return marks;
  }
  if (angle > 0 && smaller > 3) {
    const r = Math.min(31, smaller * 0.45);
    const aa = offset(o, toward(o,project(model.a)),r);
    const bb = offset(o, toward(o,project(model.b)),r);
    const arc = "M" + pair(aa) + " A" + r + " " + r + " 0 0 " +
      (cross < 0 ? 1 : 0) + " " + pair(bb);
    marks += '<path class="dot-angle" d="' + arc +
      '" stroke="' + rust + '" stroke-width="2" fill="none"/>';
  }
  if (cross !== 0) {
    const heightPx = Math.hypot(p.x - h.x, p.y - h.y);
    const basePx = projection.length * scale;
    marks += '<g class="dot-drop">' +
      line(p.x,p.y,h.x,h.y,rust,1.8,"4 3") + "</g>";
    // A foot too close to O must not look like a right angle at O.
    if (heightPx >= 9 && basePx >= 17)
      marks += square(h,toward(h,o),toward(h,p),
        Math.min(10,heightPx/3,basePx/3),"dot-foot-square");
  }
  return marks;
}

export function dotSketch(model: DotState): VectorSketch {
  const { a, b, projection, onto } = model;
  const scene: VectorSketch = {
    state: { a, b, c: projection?.foot ?? null, mode: "dot" },
    corners: [],
    arrows: [
      { id: "a", start: origin, end: a, tone: "a", tag: "a", dashed: false },
      { id: "b", start: origin, end: b, tone: "b", tag: "b", dashed: false },
    ],
    name: "横纵等比例的平面向量图，蓝色 a、绿色 b。" + (projection
      ? "棕色 OH 是" + (onto === "a" ? " b 在 a" : " a 在 b") + " 上的投影向量。"
      : "目标向量为零，投影无定义。"),
    guides: plane => guides(model, plane),
  };
  if (projection) scene.arrows.push({
    id: "projection", start: origin, end: projection.foot, tone: "c",
    tag: projection.length ? "H" : "", dashed: false,
  });
  return scene;
}
