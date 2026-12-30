import { angleSum } from "./angle-precision.ts";
import { trig } from "./trig.ts";

export const known = {
  SSS: "abc",
  SAS: "bcA",
  ASA: "AcB",
  AAS: "ABa",
  SSA: "abA",
} as const;
export type Mode = keyof typeof known;
export type Triple<T = number> = [T, T, T];
export type Point = { x: number; y: number };
export type Vertices = Triple<Point>;
export type Triangle = {
  sides: Triple;
  angles: Triple;
  // 2bc cos A and its cyclic variants, before converting angles to degrees.
  cosineTerms: Triple;
  points: Vertices;
  area: number;
  perimeter: number;
  heights: Triple;
  radius: number;
};
export type Issue =
  | "side"
  | "angle"
  | "sides"
  | "angles"
  | "short"
  | "opposite"
  | "collinear"
  | "input";
export type Result = { solutions: Triangle[]; issue: Issue | null };

export const indices = [0, 1, 2] as const;
export function triple<T>(fn: (i: number) => T): Triple<T> {
  return [fn(0), fn(1), fn(2)];
}
const unit = 1e6;
const scaled = (n: number) => Math.round(n * unit);
function angleOf(y: number, x: number) {
  const angle = (Math.atan2(y, x) * 180) / Math.PI;
  // At 90° consecutive doubles differ by 2⁻⁴⁶. A nonzero dot product
  // decides the side of the boundary even when atan2 rounds to π/2.
  return angle === 90 && x ? 90 - Math.sign(x) * 2 ** -46 : angle;
}

function triangle(
  sides: Triple,
  angles: Triple,
  points: Vertices,
  area: number,
  cosineTerms: Triple,
): Triangle {
  const [a, b, c] = sides;
  return {
    sides,
    angles,
    cosineTerms,
    points,
    area,
    perimeter: a + b + c,
    heights: triple((i) => (2 * area) / sides[i]),
    radius: (a * b * c) / (4 * area),
  };
}

// Canonical orientation: A is the origin and AB the positive horizontal ray.
// Keep the original input angles and lengths, even for very thin triangles.
function canonical(
  sides: Triple,
  angles: Triple,
  x: number,
  y: number,
  cosineTerms = triple(
    (i) => 2 * sides[(i + 1) % 3] * sides[(i + 2) % 3] * trig(angles[i]).cos,
  ),
  area = (y * sides[2]) / 2,
) {
  return triangle(
    sides,
    angles,
    [
      { x: 0, y: 0 },
      { x: sides[2], y: 0 },
      { x, y },
    ],
    area,
    cosineTerms,
  );
}

const fail = (issue: Issue): Result => ({ solutions: [], issue });
const ok = (...solutions: Triangle[]): Result => ({ solutions, issue: null });
export const angleKey = (key: string) => key === key.toUpperCase();
export function validKnown(key: string, n: number) {
  return (
    Number.isFinite(n) &&
    n > 0 &&
    scaled(n) / unit === n &&
    (angleKey(key) ? n < 180 : n <= 100)
  );
}

function sss(sides: Triple): Result {
  // Typed sides are exact millionths. Unedited measurements after a drag
  // may have more digits or be smaller than one millionth.
  const exact = sides.every(
    (n) => Number.isSafeInteger(scaled(n)) && scaled(n) / unit === n,
  );
  const factor = exact ? unit : 1;
  const lengths = exact ? sides.map(scaled) : sides;
  const [p, q, r] = [...lengths].sort((a, b) => b - a);
  if (r <= p - q) return fail("sides");
  // Rearranged Heron product. Factors and the triangle inequality are
  // exact integers at the supported six-place input precision.
  const fourArea = Math.sqrt(
    (p + (q + r)) * (r - (p - q)) * (r + (p - q)) * (p + (q - r)),
  );
  const sq = exact ? lengths.map((n) => BigInt(n) ** 2n) : null;
  const dot = triple((i) => {
    const j = (i + 1) % 3,
      k = (i + 2) % 3;
    if (sq) return Number(sq[j] + sq[k] - sq[i]);
    const u = Math.max(lengths[j], lengths[k]),
      v = Math.min(lengths[j], lengths[k]);
    return (u - lengths[i]) * (u + lengths[i]) + v * v;
  });
  const angles = triple((i) => angleOf(fourArea, dot[i]));
  const denominator = 2 * lengths[2] * factor;
  return ok(
    canonical(
      sides,
      angles,
      dot[0] / denominator,
      fourArea / denominator,
      triple((i) => dot[i] / (factor * factor)),
      fourArea / (4 * factor * factor),
    ),
  );
}

function sas(b: number, c: number, A: number): Result {
  const { sin, cos } = trig(A);
  // Project on each adjacent side without first rounding the cosine.
  const dx = angleSum(A, c, -b);
  const dy = angleSum(A, b, -c);
  const a = Math.hypot(dx, b * sin);
  return ok(
    canonical(
      [a, b, c],
      [A, angleOf(b * sin, dx), angleOf(c * sin, dy)],
      b * cos,
      b * sin,
      [2 * b * c * cos, 2 * c * dx, 2 * b * dy],
    ),
  );
}

function twoAngles(
  A: number,
  B: number,
  side: number,
  opposite: 0 | 2,
): Result {
  const C = (180 * unit - scaled(A) - scaled(B)) / unit;
  if (C <= 0) return fail("angles");
  const angles: Triple = [A, B, C];
  const diameter = side / trig(angles[opposite]).sin;
  const sides = triple((i) =>
    i === opposite ? side : diameter * trig(angles[i]).sin,
  );
  const { sin, cos } = trig(A);
  return ok(canonical(sides, angles, sides[1] * cos, sides[1] * sin));
}

export function ssaHeight(b: number, A: number) {
  return b * trig(A).sin;
}

function ssa(a: number, b: number, A: number): Result {
  if (A >= 90 && a <= b) return fail("opposite");
  const { sin, cos } = trig(A);
  const x = b * cos,
    h = b * sin;
  const make = (c: number, B: number, C: number, terms?: Triple) =>
    canonical([a, b, c], [A, B, C], x, h, terms);
  // a = b at an acute angle leaves the other intersection at A itself.
  if (a === b) return ok(make(2 * x, A, (180 * unit - 2 * scaled(A)) / unit));
  const gap = angleSum(A, a, 0, -b);
  if (gap < 0) return fail("short");
  if (gap === 0) return ok(make(x, 90, (90 * unit - scaled(A)) / unit));
  // (c − b cos A)² = a² − h². The two roots have product b² − a².
  // Obtain the smaller-magnitude root by division to avoid cancellation.
  const product =
    ((scaled(b) - scaled(a)) * (scaled(b) + scaled(a))) / (unit * unit);
  const reach = Math.sqrt(gap * (a + h));
  const far = x >= 0 ? x + reach : product / (x - reach);
  // b − c cos A = h sin A − (c − x) cos A. Use the offset directly
  // when c and b are nearly equal and A is tiny.
  const at = (c: number, offset: number) => {
    // For acute A the far solution can also put C very close to 90°.
    // Rationalise h sin A − offset cos A using offset² = a² − h².
    // The numerator factors as (h − a cos A)(h + a cos A).
    const adjacent =
      offset * cos > 0
        ? (angleSum(A, 0, -a, b) * (h + a * cos)) / (h * sin + offset * cos)
        : h * sin - offset * cos;
    return make(c, angleOf(h, offset), angleOf(c * sin, adjacent), [
      2 * b * c * cos,
      2 * c * offset,
      2 * b * adjacent,
    ]);
  };
  const first = at(far, reach);
  return a < b ? ok(first, at(product / far, -reach)) : ok(first);
}

export function solveTriangle(
  mode: Mode,
  data: readonly [number, number, number],
  measuredSides?: ReadonlySet<number>,
): Result {
  const keys = known[mode];
  for (const i of indices) {
    const valid =
      mode === "SSS" && measuredSides?.has(i)
        ? Number.isFinite(data[i]) && data[i] > 0
        : validKnown(keys[i], data[i]);
    if (!valid) return fail(angleKey(keys[i]) ? "angle" : "side");
  }
  const [x, y, z] = data;
  switch (mode) {
    case "SSS":
      return sss([x, y, z]);
    case "SAS":
      return sas(x, y, z);
    case "ASA":
      return twoAngles(x, z, y, 2);
    case "AAS":
      return twoAngles(x, y, z, 0);
    case "SSA":
      return ssa(x, y, z);
  }
}

const vector = (p: Point, q: Point) => ({ x: q.x - p.x, y: q.y - p.y });
const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;

export function fromVertices(points: Vertices): Triangle | null {
  const [a, b, c] = points;
  const ab = vector(a, b),
    ac = vector(a, c);
  const twice = Math.abs(cross(ab, ac));
  const noise =
    8 * Number.EPSILON * (Math.abs(ab.x * ac.y) + Math.abs(ab.y * ac.x));
  if (!Number.isFinite(twice) || twice <= noise) return null;
  const sides = triple((i) => {
    const v = vector(points[(i + 1) % 3], points[(i + 2) % 3]);
    return Math.hypot(v.x, v.y);
  });
  const dots = triple((i) =>
    dot(
      vector(points[i], points[(i + 1) % 3]),
      vector(points[i], points[(i + 2) % 3]),
    ),
  );
  const angles = triple((i) => angleOf(twice, dots[i]));
  return triangle(
    sides,
    angles,
    points,
    twice / 2,
    triple((i) => 2 * dots[i]),
  );
}

export function projectOnLine(point: Point, p: Point, q: Point): Point {
  const v = vector(p, q);
  if (!v.x && !v.y) return p;
  const t = dot(vector(p, point), v) / dot(v, v);
  return { x: p.x + t * v.x, y: p.y + t * v.y };
}

// The foot can lie outside the segment for an obtuse triangle.
export function foot(m: Triangle, i: number): Point {
  return projectOnLine(
    m.points[i],
    m.points[(i + 1) % 3],
    m.points[(i + 2) % 3],
  );
}

export function circumcenter(m: Triangle): Point {
  const [a, b, c] = m.points;
  const u = vector(a, b),
    v = vector(a, c);
  const k = 2 * cross(u, v);
  const uu = dot(u, u),
    vv = dot(v, v);
  return {
    x: a.x + (uu * v.y - vv * u.y) / k,
    y: a.y + (vv * u.x - uu * v.x) / k,
  };
}
