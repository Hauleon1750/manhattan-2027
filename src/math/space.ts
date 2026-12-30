// A right-handed frame in world units. z points up, and the front view
// looks along +y. None of the geometry predicates read screen coordinates.
export type V3 = readonly [number, number, number];
export const add3 = (a: V3, b: V3): V3 => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
export const sub3 = (a: V3, b: V3): V3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const mul3 = (v: V3, s: number): V3 => [v[0] * s, v[1] * s, v[2] * s];
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm3 = (v: V3) => Math.hypot(v[0], v[1], v[2]);
export function unit3(v: V3): V3 {
  const n = norm3(v);
  if (!(n > 0) || !Number.isFinite(n))
    throw new RangeError("方向必须由非零有限向量确定。");
  return [v[0] / n, v[1] / n, v[2] / n];
}
export function mean3(points: readonly V3[]): V3 {
  if (points.length === 0) throw new RangeError("至少需要一个点。");
  return mul3(points.reduce(add3), 1 / points.length);
}
// Rodrigues rotation about oriented line AB. The unit direction makes
// the signed hinge angle independent of edge length.
export function turn3(p: V3, a: V3, b: V3, angle: number): V3 {
  const k = unit3(sub3(b, a)),
    v = sub3(p, a),
    c = Math.cos(angle);
  return add3(
    a,
    add3(
      mul3(v, c),
      add3(mul3(cross3(k, v), Math.sin(angle)), mul3(k, dot3(k, v) * (1 - c))),
    ),
  );
}

export interface Mesh3 {
  vertices: readonly V3[];
  center: V3;
  faces: { indices: number[]; normal: V3; center: V3 }[];
  edges: { a: number; b: number; faces: number[] }[];
}
// Convex closed hull with planar faces. The average vertex is interior,
// so a face's normal must point away from it regardless of input winding.
export function mesh3(
  vertices: readonly V3[],
  loops: readonly (readonly number[])[],
): Mesh3 {
  const center = mean3(vertices),
    pairs = new Map<string, Mesh3["edges"][number]>();
  const faces = loops.map((loop, face) => {
    if (
      loop.length < 3 ||
      new Set(loop).size !== loop.length ||
      loop.some((i) => !Number.isInteger(i) || i < 0 || i >= vertices.length)
    )
      throw new RangeError("每个面至少需要三个不同的有效顶点。");
    const indices = Array.from(loop);
    const points = indices.map((i) => vertices[i]),
      middle = mean3(points);
    let area: V3 = [0, 0, 0];
    for (let i = 0; i < loop.length; i++) {
      const j = (i + 1) % loop.length;
      area = add3(
        area,
        cross3(sub3(points[i], middle), sub3(points[j], middle)),
      );
      const a = Math.min(loop[i], loop[j]),
        b = Math.max(loop[i], loop[j]);
      const key = a + "-" + b;
      const edge = pairs.get(key) ?? { a, b, faces: [] };
      edge.faces.push(face);
      pairs.set(key, edge);
    }
    const outward = dot3(area, sub3(middle, center)) >= 0;
    if (!outward) indices.reverse();
    return {
      indices,
      normal: unit3(outward ? area : mul3(area, -1)),
      center: middle,
    };
  });
  return { vertices, faces, edges: Array.from(pairs.values()), center };
}

export type View3 = "home" | "front" | "side" | "top";
export interface Camera3 {
  yaw: number;
  pitch: number;
  zoom: number;
  perspective: boolean;
}
export function camera3(view: View3 = "home", perspective = false): Camera3 {
  return {
    yaw: view === "home" ? Math.PI / 5 : view === "side" ? Math.PI / 2 : 0,
    pitch: view === "home" ? Math.PI / 7 : view === "top" ? Math.PI / 2 : 0,
    zoom: 1,
    perspective,
  };
}
export interface Screen3 {
  x: number;
  y: number;
  depth: number;
}
export type Projector3 = ReturnType<typeof projector3>;

// Radius encloses the scene, including any auxiliary geometry. One scale
// is shared by both image axes. Positive depth is closer to the observer.
export function projector3(
  width: number,
  height: number,
  center: V3,
  radius: number,
  camera: Camera3,
  padding = 24,
) {
  const { yaw, pitch, zoom, perspective } = camera;
  if (
    ![width, height, radius, zoom].every((n) => Number.isFinite(n) && n > 0) ||
    ![yaw, pitch, padding, ...center].every(Number.isFinite) ||
    padding < 0
  )
    throw new RangeError("请检查图框尺寸、场景半径和观察参数。");
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch);
  const right: V3 = [cy, sy, 0],
    up: V3 = [-sy * sp, cy * sp, cp],
    sight: V3 = [sy * cp, -cy * cp, sp];
  const distance = 4 * radius,
    eye = add3(center, mul3(sight, distance));
  // The tangent cone subtended by the bounding sphere has
  // tan(alpha)=radius/sqrt(distance²-radius²).
  const scale =
    (Math.max(1, Math.min(width, height) - 2 * padding) / (2 * radius)) *
    zoom *
    (perspective ? Math.sqrt(15 / 16) : 1);
  function factor(depth: number) {
    return perspective ? (scale * distance) / (distance - depth) : scale;
  }
  function project(point: V3): Screen3 {
    const v = sub3(point, center),
      depth = dot3(sight, v);
    if (perspective && depth >= distance)
      throw new RangeError("请扩大场景，保证物体在视点前方。");
    const k = factor(depth);
    return {
      x: width / 2 + k * dot3(right, v),
      y: height / 2 - k * dot3(up, v),
      depth,
    };
  }
  function unproject(x: number, y: number, depth = 0): V3 {
    const k = factor(depth);
    return add3(
      add3(center, mul3(sight, depth)),
      add3(mul3(right, (x - width / 2) / k), mul3(up, (height / 2 - y) / k)),
    );
  }
  function ray(x: number, y: number) {
    const p = unproject(x, y);
    return perspective
      ? { origin: eye, direction: unit3(sub3(p, eye)) }
      : { origin: add3(p, mul3(sight, distance)), direction: mul3(sight, -1) };
  }
  function towardEye(point: V3) {
    return perspective ? sub3(eye, point) : sight;
  }
  return {
    width,
    height,
    center,
    radius,
    scale,
    right,
    up,
    sight,
    perspective,
    distance,
    eye,
    project,
    unproject,
    ray,
    towardEye,
  };
}
// For drawing only. Edge-on faces can have a tiny projected area from
// roundoff in the standard orthographic views, e.g. cos(π/2).
export function facing3(mesh: Mesh3, p: Projector3) {
  return mesh.faces.map((f) => {
    const view = p.towardEye(f.center);
    return dot3(f.normal, view) > 16 * Number.EPSILON * norm3(view);
  });
}
