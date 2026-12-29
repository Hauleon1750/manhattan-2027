import { mesh3, type Mesh3, type V3 } from "./space.ts";

export const solidsData = {
  cube: { name: "正方体", symbols: "a", labels: ["棱长"], defaults: [4] },
  box: {
    name: "长方体",
    symbols: "abh",
    labels: ["长", "宽", "高"],
    defaults: [5, 3, 4],
  },
  prism: {
    name: "三棱柱",
    symbols: "ah",
    labels: ["底边", "高"],
    defaults: [4, 5],
  },
  pyramid: {
    name: "正四棱锥",
    symbols: "ah",
    labels: ["底边", "高"],
    defaults: [6, 4],
  },
  tetra: {
    name: "三棱锥",
    symbols: "ah",
    labels: ["底边", "高"],
    defaults: [4, 4],
  },
  cylinder: {
    name: "圆柱",
    symbols: "Rh",
    labels: ["半径", "高"],
    defaults: [2, 4],
  },
  cone: {
    name: "圆锥",
    symbols: "Rh",
    labels: ["半径", "高"],
    defaults: [3, 4],
  },
  frustum: {
    name: "圆台",
    symbols: "Rrh",
    labels: ["大半径", "小半径", "高"],
    defaults: [4, 1, 4],
  },
  sphere: { name: "球", symbols: "R", labels: ["半径"], defaults: [3] },
} as const;
export type SolidId = keyof typeof solidsData;
export type SphereRelation = "inner" | "outer";
export interface Solid {
  id: SolidId;
  dimensions: readonly number[];
  h: number;
  // R and r are the circumradii of the lower and upper bases. The apex
  // has r=0. apothem is the lower base's inradius for regular models.
  R: number;
  r: number;
  apothem: number;
  base: number;
  side: number;
  slant: number;
  area: number;
  volume: number;
  radius: number;
  rounded: boolean;
  mesh: Mesh3 | null;
  count: number;
}
export const ringCount = 96;

// The first n vertices are the lower base, ordered counterclockwise
// from above. The upper base has the same ordering, or a single apex.
function hull(lower: V3[], upper: V3[]) {
  const n = lower.length;
  const indices = Array.from({ length: n }, (_, i) => i);
  const loops = [indices];
  if (upper.length !== 1) loops.push(indices.map((i) => i + n));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    loops.push(upper.length === 1 ? [i, j, n] : [i, j, n + j, n + i]);
  }
  return mesh3([...lower, ...upper], loops);
}
export function boxMesh(a: number, b: number, h: number) {
  const lower: V3[] = [
    [-a / 2, -b / 2, -h / 2],
    [a / 2, -b / 2, -h / 2],
    [a / 2, b / 2, -h / 2],
    [-a / 2, b / 2, -h / 2],
  ];
  return hull(
    lower,
    lower.map(([x, y]) => [x, y, h / 2]),
  );
}
function regularMesh(count: number, R: number, r: number, h: number) {
  const ring = (radius: number, z: number) =>
    Array.from({ length: count }, (_, i): V3 => {
      const angle = ((i * 2 - (count === ringCount ? 0 : 1)) * Math.PI) / count;
      return [radius * Math.sin(angle), -radius * Math.cos(angle), z];
    });
  return hull(ring(R, -h / 2), r === 0 ? [[0, 0, h / 2]] : ring(r, h / 2));
}
const ticks = (v: number) => Math.round(v * 1e6);
function fixed(v: number) {
  return ticks(v) / 1e6 === v;
}
// Subtract close decimal radii on the exact input grid.
export function radiusDifference(R: number, r: number) {
  return fixed(R) && fixed(r) ? (ticks(R) - ticks(r)) / 1e6 : R - r;
}
export function solveSolid(id: SolidId, dimensions: readonly number[]): Solid {
  if (
    !Object.hasOwn(solidsData, id) ||
    dimensions.length !== solidsData[id].defaults.length ||
    !dimensions.every((n) => Number.isFinite(n) && n >= 1e-6 && n <= 100)
  )
    throw new RangeError("尺寸须为 0.000001 至 100 之间的有限正数。");
  const [a, b, c] = dimensions;
  if (id === "frustum" && a <= b)
    throw new RangeError("圆台的大半径 R 必须大于小半径 r。相等时应选圆柱。");
  const common = { id, dimensions: [...dimensions] };
  if (id === "sphere")
    return {
      ...common,
      h: 2 * a,
      R: a,
      r: 0,
      apothem: 0,
      base: 0,
      side: 0,
      slant: 0,
      area: 4 * Math.PI * a ** 2,
      volume: (4 * Math.PI * a ** 3) / 3,
      radius: a,
      rounded: true,
      mesh: null,
      count: 0,
    };
  if (id === "cube" || id === "box") {
    const w = b ?? a,
      h = c ?? a,
      base = a * w,
      side = 2 * (a + w) * h,
      R = Math.hypot(a, w) / 2;
    return {
      ...common,
      h,
      R,
      r: R,
      apothem: Math.min(a, w) / 2,
      base,
      side,
      slant: h,
      area: 2 * base + side,
      volume: base * h,
      radius: Math.hypot(R, h / 2),
      rounded: false,
      count: 4,
      mesh: boxMesh(a, w, h),
    };
  }
  const rounded = id === "cylinder" || id === "cone" || id === "frustum";
  const count = rounded ? ringCount : id === "pyramid" ? 4 : 3;
  const h = c ?? b;
  const R = rounded ? a : count === 4 ? a / Math.SQRT2 : a / Math.sqrt(3);
  const apothem = rounded ? a : count === 4 ? a / 2 : a / (2 * Math.sqrt(3));
  const r = id === "frustum" ? b : id === "prism" || id === "cylinder" ? R : 0;
  const base = rounded
    ? Math.PI * R ** 2
    : count === 4
      ? a ** 2
      : (Math.sqrt(3) * a ** 2) / 4;
  const slant = rounded
    ? Math.hypot(radiusDifference(R, r), h)
    : r === 0
      ? Math.hypot(apothem, h)
      : h;
  const side = rounded
    ? Math.PI * (R + r) * slant
    : (count * a * slant) / (r === 0 ? 2 : 1);
  const area = base + side + (rounded ? Math.PI * r ** 2 : r > 0 ? base : 0);
  const volume = rounded
    ? (Math.PI * h * (R ** 2 + R * r + r ** 2)) / 3
    : (base * h) / (r === 0 ? 3 : 1);
  return {
    ...common,
    h,
    R,
    r,
    apothem,
    base,
    side,
    slant,
    area,
    volume,
    radius: Math.hypot(R, h / 2),
    rounded,
    count,
    mesh: regularMesh(count, R, r, h),
  };
}

export interface Companion {
  center: V3;
  radius: number;
  cubeEdge?: number;
}

// Inner means tangent to every face. For solids of revolution take
// only the coaxial sphere tangent to the side along a complete circle.
// A ball shifted off-axis can instead touch the side at a single point.
// Do not replace exact existence checks by a drawing-size tolerance.
export function spherePartner(
  s: Solid,
  relation: SphereRelation,
): Companion | null {
  const {
    id,
    dimensions: [a, b],
    R,
    r,
    h,
    apothem,
    slant,
  } = s;
  if (id === "sphere")
    return {
      center: [0, 0, 0],
      radius: R,
      cubeEdge: relation === "inner" ? 2 * R : (2 * R) / Math.sqrt(3),
    };
  if (relation === "outer") {
    // The center is on the axis. Equal squared distances to the two
    // base rims determine z, even if the center is outside the solid.
    const z = (-radiusDifference(R, r) * (R + r)) / (2 * h);
    return { center: [0, 0, z], radius: Math.hypot(R, z + h / 2) };
  }
  if (r === 0) {
    // In the section through the axis and a base-edge midpoint, equal
    // distances to base and side give rho = apothem*h/(apothem+slant).
    const radius = (apothem * h) / (apothem + slant);
    return { center: [0, 0, radius - h / 2], radius };
  }
  if (id === "box" && (a !== b || a !== h)) return null;
  if (id === "prism") {
    if (fixed(a) && fixed(h)) {
      if (3n * BigInt(ticks(h)) ** 2n !== BigInt(ticks(a)) ** 2n) return null;
    } else if (h !== 2 * apothem) return null;
  }
  if (id === "cylinder" && h !== 2 * R) return null;
  if (id === "frustum") {
    // A tangential axial trapezoid has slant = R+r, i.e. h²=4Rr.
    if ([R, r, h].every(fixed)) {
      if (BigInt(ticks(h)) ** 2n !== 4n * BigInt(ticks(R)) * BigInt(ticks(r)))
        return null;
    } else if (h * h !== 4 * R * r) return null;
  }
  return { center: [0, 0, 0], radius: h / 2 };
}
