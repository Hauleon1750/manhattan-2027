import {
  add3,
  sub3,
  dot3,
  mul3,
  cross3,
  norm3,
  unit3,
  mean3,
  mesh3,
  type V3,
  type Mesh3,
} from "./space.ts";
import { boxMesh } from "./solids.ts";

// Integer world coordinates keep all incidence and orientation predicates
// exact on the six-decimal input grid. Screen coordinates are never used here.
const floor: V3[] = [
  [-1, -1, -1],
  [1, -1, -1],
  [0, 1, -1],
];
const prism = mesh3(
  [...floor, ...floor.map(([x, y]): V3 => [x, y, 1])],
  [
    [0, 1, 2],
    [3, 4, 5],
    [0, 1, 4, 3],
    [1, 2, 5, 4],
    [2, 0, 3, 5],
  ],
);
const cone = (base: V3[]) =>
  mesh3(
    [...base, [0, 0, 1]],
    [
      base.map((_, i) => i),
      ...base.map((_, i) => [i, (i + 1) % base.length, base.length]),
    ],
  );
const cube = boxMesh(2, 2, 2);
export const bodies = {
  cube: { name: "正方体", mesh: cube },
  box: { name: "长方体", mesh: boxMesh(4, 2, 2) },
  prism: { name: "三棱柱", mesh: prism },
  pyramid: { name: "四棱锥", mesh: cone(cube.vertices.slice(0, 4)) },
  tetra: { name: "三棱锥", mesh: cone(floor) },
};
export type Body = keyof typeof bodies;
export const bodyKeys = Object.keys(bodies) as Body[];
export const axes = ["z", "x", "y"] as const;
export type Axis = (typeof axes)[number];
export const sectionPreset = {
  三角形: [2, 1, 1],
  四边形: [0, 0, 0],
  五边形: [0.75, 0.75, 0.75],
  六边形: [0, 1, 1],
  过顶点: [3, 1, 1],
  沿棱: [2, 1, 0],
  重合面: [1, 0, 0],
  无交点: [3.5, 1, 1],
} as const;
const scale = 1e6;
const fixed = (v: number) => Math.round(v * scale);
const decimal = (v: number, lo: number, hi: number) =>
  v >= lo && v <= hi && fixed(v) / scale === v;
export function sectionValid(v: number, index: number) {
  if (index === 3) return decimal(v, 0, 1);
  const bound = index === 0 ? 10 : 4;
  return decimal(v, -bound, bound);
}
export const maxCutAngle = (Math.atan(4) * 180) / Math.PI;
export function slopeFromAngle(theta: number) {
  if (!Number.isFinite(theta) || Math.abs(theta) > maxCutAngle)
    throw new RangeError("倾角的正切值须在 −4 到 4 之间。");
  return fixed(Math.tan((theta * Math.PI) / 180)) / scale || 0;
}
export function cutPlane(h: number, u: number, v: number, axis: Axis = "z") {
  if (!axes.includes(axis) || ![h, u, v].every(sectionValid))
    throw new RangeError("截平面参数超出范围。");
  const n: V3 =
    axis === "z"
      ? [-fixed(u), -fixed(v), scale]
      : axis === "x"
        ? [scale, -fixed(u), -fixed(v)]
        : [-fixed(v), scale, -fixed(u)];
  const constant = fixed(h);
  const normal = unit3(n);
  const origin = mul3(normal, constant / norm3(n));
  const angle =
    (Math.atan2(Math.hypot(n[0], n[1]), Math.abs(n[2])) * 180) / Math.PI;
  // The local axes form an orthonormal basis in the cutting plane.
  const i = unit3(
    cross3(Math.abs(normal[2]) < 0.85 ? [0, 0, 1] : [0, 1, 0], normal),
  );
  const j = cross3(normal, i);
  return { h, u, v, axis, n, constant, normal, origin, angle, i, j };
}
export type Cut = ReturnType<typeof cutPlane>;
export const vertexName = (j: number) => String.fromCharCode(65 + j);
export const names = (idx: readonly number[]) => idx.map(vertexName).join("");
interface Hit {
  xyz: V3;
  from: string;
  vertex?: number;
  fraction?: number;
}
type SectionType = "empty" | "point" | "segment" | "face" | "polygon";
export function sliceSolid(mesh: Mesh3, plane: Cut) {
  const { vertices, edges, faces } = mesh;
  const { n, constant } = plane;
  const distances = vertices.map((p) => dot3(p, n) - constant);
  if (!distances.every(Number.isSafeInteger))
    throw new RangeError("截面仅使用可在当前网格上精确判定的顶点。");
  const points: Hit[] = [];
  // A vertex shared by several edges appears only once. Add interior
  // intersections only for endpoints strictly on opposite sides.
  distances.forEach((d, k) => {
    if (d === 0)
      points.push({ xyz: vertices[k], from: vertexName(k), vertex: k });
  });
  const wholeEdges: string[] = [];
  for (const { a, b } of edges) {
    const l = distances[a],
      r = distances[b],
      from = names([a, b]);
    if (l === 0 && r === 0) wholeEdges.push(from);
    if (l === 0 || r === 0 || Math.sign(l) === Math.sign(r)) continue;
    const fraction = l / (l - r);
    const xyz = add3(
      vertices[a],
      mul3(sub3(vertices[b], vertices[a]), fraction),
    );
    points.push({ xyz, from, fraction });
  }
  const shared = faces.find((f) =>
    f.indices.every((index) => distances[index] === 0),
  );
  const center = points.length ? mean3(points.map((t) => t.xyz)) : plane.origin;
  const project = (point: V3) => {
    const local = sub3(point, center);
    return [dot3(plane.i, local), dot3(plane.j, local)] as const;
  };
  if (points.length >= 3) {
    const angle = (p: Hit) => {
      const [x, y] = project(p.xyz);
      return Math.atan2(y, x);
    };
    points.sort((a, b) => angle(a) - angle(b));
  }
  let area = 0,
    perimeter = 0;
  if (points.length >= 3) {
    for (const [index, p] of points.entries()) {
      const q = points[(index + 1) % points.length];
      area += norm3(cross3(sub3(p.xyz, center), sub3(q.xyz, center))) / 2;
      perimeter += norm3(sub3(p.xyz, q.xyz));
    }
  }
  const type: SectionType =
    points.length === 0
      ? "empty"
      : points.length === 1
        ? "point"
        : points.length === 2
          ? "segment"
          : shared
            ? "face"
            : "polygon";
  const length =
    type === "segment" ? norm3(sub3(points[0].xyz, points[1].xyz)) : 0;
  return {
    plane,
    mesh,
    type,
    points,
    wholeEdges,
    face: shared ? names(shared.indices) : "",
    center,
    area,
    perimeter,
    length,
    distances,
    project,
  };
}
export type Section = ReturnType<typeof sliceSolid>;
const zero = (u: V3) => u.every((x) => x === 0);
function indices(mesh: Mesh3, label: string, size: number) {
  const ids = Array.from(label, (s) => s.charCodeAt(0) - 65);
  if (
    ids.length !== size ||
    new Set(ids).size !== size ||
    ids.some((i) => !mesh.vertices[i])
  )
    throw new RangeError("请用不同的有效顶点确定直线或平面。");
  return ids;
}
export function track(mesh: Mesh3) {
  return [
    0,
    mesh.vertices.length === 8 ? 6 : mesh.vertices.length - 1,
  ] as const;
}
function exactMarker(mesh: Mesh3, t: number) {
  if (!sectionValid(t, 3))
    throw new RangeError("轨迹参数限 0 到 1，最多六位小数。");
  const [a, b] = track(mesh);
  return add3(
    mul3(mesh.vertices[a], scale - fixed(t)),
    mul3(mesh.vertices[b], fixed(t)),
  );
}
export function markerPosition(mesh: Mesh3, t: number): V3 {
  return mul3(exactMarker(mesh, t), 1 / scale);
}

// Products are exact integers. Here |coordinate|≤2, |plane coefficient|≤4e6,
// |scaled point|≤2e6, and every scalar triple product stays below 2^53.
export function relationModel(
  mesh: Mesh3,
  plane: Cut,
  m: string,
  l: string,
  beta: string,
  t: number,
) {
  const [a, b] = indices(mesh, m, 2).map((i) => mesh.vertices[i]);
  const [c, d] = indices(mesh, l, 2).map((i) => mesh.vertices[i]);
  const [e, f, g] = indices(mesh, beta, 3).map((i) => mesh.vertices[i]);
  const u = sub3(b, a),
    v = sub3(d, c),
    normal = cross3(sub3(f, e), sub3(g, e));
  if (zero(u) || zero(v) || zero(normal))
    throw new RangeError("重合点不能确定直线，三点共线不能确定平面。");
  const cross = cross3(u, v),
    delta = sub3(c, a);
  const lines = zero(cross)
    ? zero(cross3(delta, u))
      ? "same"
      : "parallel"
    : dot3(cross, delta) === 0
      ? "intersect"
      : "skew";
  const orthogonal = dot3(u, v) === 0;
  const { n, constant } = plane;
  const on = (p: V3) => dot3(p, n) === constant;
  const linePlane =
    dot3(u, n) === 0
      ? on(a)
        ? "contained"
        : "parallel"
      : zero(cross3(u, n))
        ? "perpendicular"
        : "intersect";
  const planes = zero(cross3(n, normal))
    ? on(e)
      ? "same"
      : "parallel"
    : dot3(n, normal) === 0
      ? "perpendicular"
      : "intersect";
  const scaled = exactMarker(mesh, t);
  const p = mul3(scaled, 1 / scale);
  const onLine = zero(cross3(sub3(scaled, mul3(a, scale)), u));
  const onPlane = dot3(scaled, n) === constant * scale;
  // A line can meet the plane outside its highlighted segment.
  const rate = dot3(u, n),
    fraction = rate === 0 ? undefined : (constant - dot3(n, a)) / rate;
  const hit = fraction === undefined ? undefined : add3(a, mul3(u, fraction));
  return {
    lines,
    orthogonal,
    linePlane,
    planes,
    p,
    onLine,
    onPlane,
    u,
    v,
    normal,
    a,
    b,
    c,
    d,
    e,
    f,
    g,
    m,
    l,
    beta,
    t,
    hit,
    fraction,
  } as const;
}
export type Relations = ReturnType<typeof relationModel>;
