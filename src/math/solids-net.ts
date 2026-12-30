import { add3, mul3, turn3, type V3 } from "./space.ts";
import { type Solid, ringCount, radiusDifference } from "./solids.ts";

export interface Net3 {
  base: V3[];
  sides: V3[][];
  top: V3[];
}
function requireNet(s: Solid, t: number) {
  if (!s.mesh || !Number.isFinite(t) || t < 0 || t > 1)
    throw new RangeError(
      "球面不能无损展开，其他模型的展开进度须在 0 到 1 之间。",
    );
  return s.mesh;
}
function polyhedralNet(s: Solid, t: number): Net3 {
  const mesh = requireNet(s, t),
    n = s.count;
  const base = mesh.vertices.slice(0, n);
  const angle = t * (s.r === 0 ? Math.atan2(s.h, -s.apothem) : Math.PI / 2);
  const sides = base.map((a, i) => {
    const j = (i + 1) % n,
      b = base[j];
    const rotate = (k: number) => turn3(mesh.vertices[k], a, b, angle);
    return s.r === 0 ? [a, b, rotate(n)] : [a, b, rotate(n + j), rotate(n + i)];
  });
  // The upper base is hinged to the first moving side. Compose its
  // local rotation with the side's rotation about the lower base edge.
  const lid = mesh.vertices.slice(n);
  const top =
    s.r === 0
      ? []
      : lid.map((p) =>
          turn3(turn3(p, lid[0], lid[1], angle), base[0], base[1], angle),
        );
  return { base, sides, top };
}

// Material coordinates: theta in [-π,π], v from 0 on the lower rim to
// 1 at the upper rim. The ring angle shrinks by u as its radius grows
// by 1/u. At the fixed generator, g is the unit tangent up the side and
// b the direction to the ring center, with g·b = q/u. Differentiating
// gives ds² = slant² dv² + (R-(R-r)v)² dtheta² at EVERY animation frame.
// Use half angles for 1-cos(phi) to avoid cancellation near a cylinder.
function material(s: Solid, t: number) {
  const { R, r, h, slant } = s,
    D = radiusDifference(R, r),
    q = D / slant;
  const u = q + (1 - q) * (1 - t) ** 2;
  const beta0 = Math.atan2(D, h);
  const beta = beta0 * (1 - t) - (t * Math.PI) / 2;
  const alpha =
    q === 0
      ? 0
      : Math.atan2(q, (1 - t) * (h / slant) * Math.sqrt((u + q) / (1 + q)));
  const gamma = alpha - beta;
  const gy = Math.sin(beta),
    gz = Math.cos(beta),
    by = Math.cos(gamma),
    bz = Math.sin(gamma);
  return (theta: number, v: number): V3 => {
    const phi = theta * u,
      radial = R * (1 - v) + r * v;
    const x = radial * (u === 0 ? theta : Math.sin(phi) / u);
    const bend = u === 0 ? 0 : (2 * radial * Math.sin(phi / 2) ** 2) / u;
    return [
      x,
      -R + v * slant * gy + bend * by,
      t === 1 ? -h / 2 : -h / 2 + v * slant * gz + bend * bz,
    ];
  };
}
export function surfacePoint(
  s: Solid,
  t: number,
  theta: number,
  v: number,
): V3 {
  requireNet(s, t);
  if (!s.rounded) throw new RangeError("曲面坐标仅适用于圆柱、圆锥、圆台。");
  return material(s, t)(theta, v);
}

export function developSolid(s: Solid, t: number): Net3 {
  requireNet(s, t);
  if (!s.rounded) return polyhedralNet(s, t);
  const { R, r } = s,
    sample = material(s, t);
  const base: V3[] = [],
    top: V3[] = [],
    sides: V3[][] = [];
  const upper = sample(0, 1);
  const axis: V3 = [0, Math.cos(Math.PI * t), Math.sin(Math.PI * t)];
  let a = sample(-Math.PI, 0),
    b = sample(-Math.PI, 1);
  for (let i = 0; i < ringCount; i++) {
    const angle = (i * 2 * Math.PI) / ringCount;
    base.push([R * Math.sin(angle), -R * Math.cos(angle), -s.h / 2]);
    if (r > 0)
      top.push(
        add3(
          upper,
          add3(
            [r * Math.sin(angle), 0, 0],
            mul3(axis, r * (1 - Math.cos(angle))),
          ),
        ),
      );
    const theta = ((2 * (i + 1)) / ringCount - 1) * Math.PI;
    const c = sample(theta, 0),
      d = sample(theta, 1);
    sides.push(r === 0 ? [a, c, b] : [a, c, d, b]);
    a = c;
    b = d;
  }
  return { base, top, sides };
}
