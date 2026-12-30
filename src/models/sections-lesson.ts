import {
  track,
  names,
  type Section,
  type Relations,
} from "../math/sections.ts";
import { intersectionName } from "../draw/sections.ts";
import { superscript } from "../math/sequences.ts";
import type { V3 } from "../math/space.ts";

const minus = (s: string) => s.replaceAll("-", "−");
const number = (n: number) => minus(String(n));
function rounded(v: number, precision: number) {
  if (!v) return "0";
  const s = Number(v.toPrecision(precision));
  if (Math.abs(s) >= 0.0001) return number(s);
  const [mantissa, exponent] = s.toExponential().split("e");
  return minus(mantissa) + "×10" + superscript(Number(exponent));
}
// Coordinates and areas are display approximations, not predicate inputs.
export const readMeasure = (v: number) =>
  v === 0 ? "0" : "≈ " + rounded(v, 7);
// The smallest nonzero displacement along one of these mesh edges is at
// least 1 / 16,000,000. Nine decimal places distinguish adjacent vertices
// even when an intersection is very close to a corner of the solid.
const decimal = (n: number, digits: number) =>
  minus(
    n
      .toFixed(digits)
      .replace(/\.?0+$/, "")
      .replace(/^-0$/, "0"),
  );
const coord = (p: V3) => "(" + p.map((x) => decimal(x, 9)).join(", ") + ")";
export const angleLabel = (angle: number) =>
  ([0, 45, 90].includes(Math.abs(angle)) ? "" : "≈") + decimal(angle, 6) + "°";
const shape = [
  "无交点",
  "单点",
  "线段",
  "三角形",
  "四边形",
  "五边形",
  "六边形",
];
const lineWords = {
  same: "重合",
  parallel: "平行",
  skew: "异面",
  intersect: "相交",
};
const planeWords = {
  same: "重合",
  parallel: "平行",
  perpendicular: "垂直",
  intersect: "斜交",
  contained: "直线在面内",
};
function equation(s: Section) {
  const { axis, h, u, v } = s.plane;
  let text = number(h);
  const pair = axis === "z" ? "xy" : axis === "x" ? "yz" : "zx";
  [u, v].forEach((k, i) => {
    if (k === 0) return;
    const term = (Math.abs(k) === 1 ? "" : number(Math.abs(k))) + pair[i];
    text =
      text === "0"
        ? (k > 0 ? "" : "−") + term
        : text + (k > 0 ? " + " : " − ") + term;
  });
  return axis + " = " + text;
}
export function sectionLesson(s: Section, r: Relations) {
  const { points, mesh, wholeEdges, plane, type, distances } = s;
  const name = type === "face" ? "面重合" : shape[points.length];
  const on = distances.filter((v) => v === 0).length;
  const above = distances.filter((v) => v > 0).length;
  const crossed = points.length - on;
  const pairs = points.map((p, i) =>
    p.vertex === undefined ? intersectionName(s, i) + " 在 " + p.from : p.from,
  );
  const vertices = mesh.vertices.map((p, i) => names([i]) + coord(p));
  const breakdown =
    points.length >= 3
      ? "在同一面内连接相邻交点，分成 " +
        (points.length - 2) +
        " 个三角形。逐个用底乘高除以 2，再把面积相加。"
      : type === "empty"
        ? "没有交点，不围成平面区域。"
        : type === "segment"
          ? "只有两个不同端点，公共部分是线段，面积为 0。"
          : "只有一个公共点，面积为 0。";
  const coplanar =
    type === "face"
      ? "与 " + s.face + " 面重合。"
      : wholeEdges.length
        ? "平面包含 " + wholeEdges.join("、") + " 整棱。"
        : "没有整条棱落在平面上。";
  const { lines, orthogonal, linePlane, planes } = r;
  const lr =
    r.m + " 与 " + r.l + " " + lineWords[lines] + (orthogonal ? "且垂直" : "");
  const pText =
    "P " +
    (r.onLine ? "在 " : "不在 ") +
    r.m +
    " 上，" +
    (r.onPlane ? "在" : "不在") +
    " α 内";
  const hit =
    r.fraction === undefined
      ? linePlane === "contained"
        ? "整条直线都属于 α。"
        : "直线与 α 无公共点。"
      : r.fraction >= 0 && r.fraction <= 1
        ? "交点 T 在线段上。"
        : "交点在线段的延长线上。";
  const explanation =
    lines === "skew"
      ? "两线方向不平行，也没有公共点，不能放在同一平面内。"
      : lines === "same"
        ? "两线方向平行，且共享一点，所以两线重合。"
        : lines === "intersect"
          ? "两线方向不平行，且在同一平面内，所以相交。"
          : "两线方向平行，又不重合，所以是两条平行线。";
  const why =
    linePlane === "contained"
      ? "所选直线的两个点都满足平面方程。"
      : linePlane === "parallel"
        ? "沿直线移动时，平面方程的两边之差恒为同一个非零数。"
        : linePlane === "perpendicular"
          ? "所选直线与平面的法向量同向或反向，所以垂直于平面。"
          : "把直线上的点代入平面方程，能解出唯一交点，但直线方向不垂直于平面。";
  const beta =
    planes === "same"
      ? "参考面的三个不共线点全在 α 内。"
      : planes === "parallel"
        ? "两面法向量平行，参考面内有点不在 α 内，故两面平行。"
        : planes === "perpendicular"
          ? "两个法向量互相垂直，故两平面垂直。"
          : "法向量不平行也不垂直，两平面相交但不垂直。";
  return {
    name,
    equation: equation(s),
    area: readMeasure(s.area),
    length:
      type === "segment"
        ? readMeasure(s.length)
        : points.length >= 3
          ? readMeasure(s.perimeter)
          : "—",
    lengthName: type === "segment" ? "线段长" : "周长",
    angle: angleLabel(plane.angle),
    axes:
      plane.axis === "z"
        ? "z = h + ux + vy"
        : plane.axis === "x"
          ? "x = h + uy + vz"
          : "y = h + uz + vx",
    points: pairs.join("，") || "无交点",
    coords: vertices.join("　"),
    bounds:
      "把各顶点代入左边减右边，正值 " +
      above +
      " 个，负值 " +
      (distances.length - above - on) +
      " 个，零值 " +
      on +
      " 个。端点异号的 " +
      crossed +
      " 条棱各有一个内交点。",
    breakdown,
    coplanar,
    lines: lr,
    linePlane: r.m + " 与 α " + planeWords[linePlane],
    planes: "α 与 " + r.beta + " 面" + planeWords[planes],
    p: pText,
    trajectory: "P ∈ " + names(track(mesh)) + "，坐标 ≈ " + coord(r.p),
    lineReason: explanation + (orthogonal ? "两方向所成角为 90°。" : ""),
    planeReason: why + hit,
    betaReason: beta,
    positions: points.map((pt, i) => ({
      name: intersectionName(s, i),
      from: pt.from,
      value: coord(pt.xyz),
    })),
  };
}
