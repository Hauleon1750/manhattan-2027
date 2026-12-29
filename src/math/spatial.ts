import type { V3 } from "./space.ts";
import { validInput } from "./vectors.ts";

export const pointKeys = ["A", "B", "C", "P", "Q", "R"] as const;
export type PointName = (typeof pointKeys)[number];
export type SpacePoints = Readonly<Record<PointName, V3>>;
export type SpatialMode =
  "vectors" | "lines" | "linePlane" | "planes" | "dihedral" | "distance";
export type Operation3 = "add" | "subtract" | "scale" | "dot";
export type SpatialState = ReturnType<typeof solveSpatial>;
export type Integer3 = readonly [bigint, bigint, bigint];
export interface SpaceAngle {
  degrees: number;
  kind: "same" | "acute" | "right" | "obtuse" | "opposite";
}
type LineRelation =
  "invalid" | "coincident" | "parallel" | "intersect" | "skew";
type SurfaceRelation =
  "invalid" | "coincident" | "parallel" | "intersect" | "perpendicular";
type LinePlaneRelation = Exclude<SurfaceRelation, "coincident"> | "contained";

// Coordinates are multiples of 10⁻⁶. Apply differences before conversion
// to floating point, including cross products, projections and incidence
// predicates. A component can be one tick out of a product near 10¹⁶.
const S = 1_000_000n;
const tick = (a: number) => BigInt(Math.round(a * Number(S)));
const ticks = (a: V3): Integer3 => [tick(a[0]), tick(a[1]), tick(a[2])];
const abs = (n: bigint) => (n < 0n ? -n : n);
const add = (u: Integer3, v: Integer3): Integer3 => [
  u[0] + v[0],
  u[1] + v[1],
  u[2] + v[2],
];
const sub = (u: Integer3, v: Integer3): Integer3 => [
  u[0] - v[0],
  u[1] - v[1],
  u[2] - v[2],
];
const mul = (u: Integer3, k: bigint): Integer3 => [
  u[0] * k,
  u[1] * k,
  u[2] * k,
];
const dot = (u: Integer3, v: Integer3) =>
  u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const cross = (u: Integer3, v: Integer3): Integer3 => [
  u[1] * v[2] - u[2] * v[1],
  u[2] * v[0] - u[0] * v[2],
  u[0] * v[1] - u[1] * v[0],
];
const square = (u: Integer3) => dot(u, u);
const norm = (u: Integer3) => Math.sqrt(Number(square(u)));
const ratio = (n: bigint, d: bigint) => (n === 0n ? 0 : Number(n) / Number(d));
const real = (u: Integer3, d = S): V3 => [
  ratio(u[0], d),
  ratio(u[1], d),
  ratio(u[2], d),
];
const zero = (u: Integer3) => u[0] === 0n && u[1] === 0n && u[2] === 0n;

function gcd(a: bigint, b: bigint) {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
// Preserve the orientation of both normals for the named half-planes.
// Reducing their common factor does not choose a unique normal vector.
function primitive(u: Integer3) {
  const d = gcd(gcd(u[0], u[1]), u[2]);
  return d ? ([u[0] / d, u[1] / d, u[2] / d] as const) : null;
}

// cos and sin are proportional to the two trigonometric coordinates,
// with the same positive scale. Use the exact sign/zero tests for the
// angle kind even when the displayed degree value rounds to a boundary.
function angle(cos: number, sin: number): SpaceAngle {
  if (sin === 0)
    return cos > 0
      ? { kind: "same", degrees: 0 }
      : { kind: "opposite", degrees: 180 };
  if (cos === 0) return { kind: "right", degrees: 90 };
  return {
    kind: cos > 0 ? "acute" : "obtuse",
    degrees: (Math.atan2(sin, cos) * 180) / Math.PI,
  };
}
function between(u: Integer3 | null, v: Integer3 | null, fold = false) {
  if (!u || !v || zero(u) || zero(v)) return null;
  const product = dot(u, v);
  return angle(Number(fold ? abs(product) : product), norm(cross(u, v)));
}

function lines(A: Integer3, P: Integer3, u: Integer3, w: Integer3) {
  const common = primitive(cross(u, w)),
    ap = sub(P, A);
  const offset = common ? dot(ap, common) : null;
  const relation: LineRelation =
    zero(u) || zero(w)
      ? "invalid"
      : !common
        ? zero(cross(ap, u))
          ? "coincident"
          : "parallel"
        : offset === 0n
          ? "intersect"
          : "skew";
  const angle = between(u, w, true);
  let intersection: V3 | null = null;
  if (relation === "intersect") {
    // (AP × w) = t(u × w), so the intersection is A + t u.
    const c = cross(u, w),
      den = square(c);
    intersection = real(
      add(mul(A, den), mul(u, dot(cross(ap, w), c))),
      S * den,
    );
  }
  return {
    relation,
    angle,
    directed: between(u, w),
    perpendicular: angle?.kind === "right",
    intersection,
    common,
    offset,
  };
}
function linePlane(
  P: Integer3,
  w: Integer3,
  n: Integer3 | null,
  offset: bigint | null,
) {
  if (!n || zero(w) || offset === null)
    return {
      relation: "invalid" as const,
      angle: null,
      intersection: null,
      projection: null,
      dot: null,
    };
  const product = dot(w, n),
    c = cross(w, n),
    normalSquare = square(n);
  const relation: LinePlaneRelation =
    product === 0n
      ? offset === 0n
        ? "contained"
        : "parallel"
      : zero(c)
        ? "perpendicular"
        : "intersect";
  const intersection =
    product === 0n
      ? null
      : real(sub(mul(P, product), mul(w, offset)), S * product);
  // PQ minus its normal component is the orthogonal projection in α.
  const projection = real(
    sub(mul(w, normalSquare), mul(n, product)),
    S * normalSquare,
  );
  return {
    relation,
    angle: angle(norm(c), Number(abs(product))),
    intersection,
    projection,
    dot: product,
  };
}
function planes(n: Integer3 | null, m: Integer3 | null, offset: bigint | null) {
  const relation: SurfaceRelation =
    !n || !m
      ? "invalid"
      : zero(cross(n, m))
        ? offset === 0n
          ? "coincident"
          : "parallel"
        : dot(n, m) === 0n
          ? "perpendicular"
          : "intersect";
  return {
    relation,
    angle: between(n, m, true),
    normalAngle: between(n, m),
    dot: n && m ? dot(n, m) : null,
  };
}
function lineFoot(A: Integer3, u: Integer3, ap: Integer3) {
  if (zero(u)) return null;
  const d = square(u),
    k = dot(ap, u);
  return {
    foot: real(add(mul(A, d), mul(u, k)), S * d),
    distance: norm(cross(ap, u)) / norm(u) / Number(S),
    ratio: ratio(k, d),
    outside: k < 0n || k > d,
  };
}
function planeFoot(X: Integer3, n: Integer3 | null, offset: bigint | null) {
  if (!n || offset === null) return null;
  const d = square(n);
  return {
    foot: real(sub(mul(X, d), mul(n, offset)), S * d),
    distance: Number(abs(offset)) / norm(n) / Number(S),
  };
}
function arm(u: Integer3, v: Integer3) {
  const d = square(u);
  const transverse = sub(mul(v, d), mul(u, dot(u, v)));
  return zero(transverse) ? null : real(transverse, S * d);
}

export function solveSpatial(points: SpacePoints, lambda: number) {
  if (
    !validInput(lambda) ||
    !pointKeys.every((k) => {
      const p = points?.[k];
      return (
        Array.isArray(p) &&
        p.length === 3 &&
        [p[0], p[1], p[2]].every(validInput)
      );
    })
  )
    throw new RangeError(
      "各点的三个坐标和数乘系数限 −100 至 100，最多六位小数。",
    );
  const [A, B, C, P, Q, R] = pointKeys.map((k) => ticks(points[k]));
  const u = sub(B, A),
    v = sub(C, A),
    ap = sub(P, A),
    w = sub(Q, P),
    pr = sub(R, P);
  const n = primitive(cross(u, v)),
    m = primitive(cross(w, pr)),
    g = primitive(cross(u, ap));
  const offset = n ? dot(ap, n) : null;
  const multiple = mul(u, tick(lambda)),
    product = dot(u, v),
    vectorAngle = between(u, v);
  const vectors = {
    sum: real(add(u, v)),
    difference: real(sub(u, v)),
    multiple: real(multiple, S * S),
    footV: lineFoot(A, u, v),
    lengthU: norm(u) / Number(S),
    lengthV: norm(v) / Number(S),
    dot: ratio(product, S * S),
    angle: vectorAngle,
    collinear: n === null,
    perpendicular: vectorAngle?.kind === "right",
  };
  // Rotating the two perpendicular arms by the same quarter-turn around
  // AB gives normals n and g, hence preserves the full 0..180° angle.
  const dihedral = {
    angle: between(n, g),
    planeAngle: between(n, g, true),
    armC: arm(u, v),
    armP: arm(u, ap),
  };
  return {
    points,
    lambda,
    probe: real(add(mul(A, S), multiple), S * S),
    u: real(u),
    v: real(v),
    w: real(w),
    ap: real(ap),
    pr: real(pr),
    normals: {
      alpha: n ? real(n, 1n) : null,
      beta: m ? real(m, 1n) : null,
      gamma: g ? real(g, 1n) : null,
    },
    exact: {
      u,
      v,
      w,
      ap,
      pr,
      n,
      m,
      g,
      multiple,
      dot: product,
      offset,
      lineDot: dot(u, w),
      apDot: dot(u, ap),
      uSquared: square(u),
      vSquared: square(v),
    },
    vectors,
    lines: lines(A, P, u, w),
    linePlane: linePlane(P, w, n, offset),
    planes: planes(n, m, offset),
    dihedral,
    distances: {
      line: lineFoot(A, u, ap),
      plane: planeFoot(P, n, offset),
      qPlane: planeFoot(Q, n, n ? dot(sub(Q, A), n) : null),
    },
  };
}
