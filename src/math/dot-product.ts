import { angleSum } from "./angle-precision.ts";
import { determinant, isZero, measure, v, validInput, type Vec } from "./vectors.ts";

export type Onto = "a" | "b";
export type DotMode = "coords" | "polar";
export type DotKind = "zero" | "same" | "acute" | "right" | "obtuse" | "opposite";
const ticks = (n: number) => BigInt(Math.round(n * 1e6));
const real = (n: bigint) => Number(n) / 1e12;
const exact = (a: Vec, b: Vec) =>
  ticks(a.x) * ticks(b.x) + ticks(a.y) * ticks(b.y);
const clean = (n: number) => n === 0 ? 0 : n;
const clamp = (cosine: number) => Math.min(1, Math.max(-1, cosine));
export const safeAcos = (cosine: number) => Math.acos(clamp(cosine));
export const polarInput = (n: number, i: number) =>
  Number.isFinite(n) && n >= 0 && n <= (i === 2 ? 180 : 100) &&
  Math.round(n * 1e6) / 1e6 === n;
const rad = (degrees: number) => degrees * Math.PI / 180;
const deg = (radians: number) => radians * 180 / Math.PI;

function classify(dot: number, cross: number, zero: boolean): DotKind {
  if (zero) return "zero";
  if (!cross) return dot > 0 ? "same" : "opposite";
  return dot === 0 ? "right" : dot > 0 ? "acute" : "obtuse";
}

// Preserve the distance to a quadrant boundary even when the ratio used
// in acos rounds to ±1 or the angle itself would round to 90 or 180.
function fromCoords(dot: number, cross: number, bound: number) {
  if (dot === 0) return { angle: 90, cos: 0 };
  if (cross === 0) return { angle: dot > 0 ? 0 : 180, cos: Math.sign(dot) };
  const ratio = clamp(dot / bound);
  const gap = Math.atan2(Math.abs(dot), Math.abs(cross));
  const nearRight = Math.abs(ratio) < 0.01;
  const theta = Math.abs(ratio) > 0.99
    ? Math.atan2(Math.abs(cross), dot)
    : safeAcos(ratio);
  const raw = nearRight ? 90 - Math.sign(dot) * deg(gap) : deg(theta);
  const angle = dot > 0
    ? Math.min(90 - Number.EPSILON * 90, raw)
    : Math.max(90 + Number.EPSILON * 90, Math.min(180 - Number.EPSILON * 180, raw));
  const cos = nearRight ? Math.sign(dot) * Math.sin(gap) : Math.cos(theta);
  return { angle, cos };
}

function trig(theta: number) {
  const acute = theta > 90 ? 180 - theta : theta;
  const sign = theta > 90 ? -1 : 1;
  if (acute === 0) return { cos: sign, sin: 0 };
  if (acute === 90) return { cos: 0, sin: 1 };
  if (acute === 60) return { cos: sign / 2, sin: Math.sqrt(3) / 2 };
  if (acute === 30) return { cos: sign * Math.sqrt(3) / 2, sin: 0.5 };
  // Reduce the original decimal angle in millionths before conversion.
  const distance = Math.abs(90000000 - Math.round(theta * 1e6)) / 1e6;
  return {
    cos: sign * Math.sin(rad(distance)),
    sin: Math.sin(rad((90000000 - Math.round(distance * 1e6)) / 1e6)),
  };
}

function finish(
  a: Vec, b: Vec, onto: Onto, lengthA: number, lengthB: number,
  coordinate: number, cross: number, units: bigint | null, theta?: number,
) {
  const bound = lengthA * lengthB;
  const zero = isZero(a) || isZero(b);
  const geometry = zero ? null : theta === undefined
    ? fromCoords(coordinate, cross, bound)
    : { angle: theta, cos: trig(theta).cos };
  const geometric = geometry ? clean(bound * geometry.cos) : null;
  const dot = theta === undefined ? coordinate : geometric ?? 0;
  const kind = classify(dot, cross, zero);
  const target = onto === "a" ? a : b;
  const source = onto === "a" ? b : a;
  const targetLength = onto === "a" ? lengthA : lengthB;
  const squareA = units === null ? lengthA ** 2 : real(exact(a, a));
  const squareB = units === null ? lengthB ** 2 : real(exact(b, b));
  const scalar = targetLength ? dot / targetLength : 0;
  const coefficient = targetLength ? dot / (onto === "a" ? squareA : squareB) : 0;
  const projection = !targetLength ? null : {
    scalar,
    length: Math.abs(scalar),
    coefficient,
    foot: !cross ? source : v(coefficient * target.x, coefficient * target.y),
  };
  const distance = theta === undefined
    ? Math.hypot(Number(ticks(a.x) - ticks(b.x)) / 1e6,
                 Number(ticks(a.y) - ticks(b.y)) / 1e6)
    : Math.hypot(lengthA - lengthB, 2 * Math.sqrt(bound) * Math.sin(rad(theta / 2)));
  // Compute r(r + s cos θ) before rounding the two opposing products.
  const distributed = units === null
    ? clean(lengthA * angleSum(theta!, lengthA, lengthB))
    : real(exact(a, a) + units);
  return {
    a, b, onto, source, target, lengthA, lengthB, coordinate, geometric, units,
    dot, cross, kind, angle: geometry?.angle ?? null,
    cosine: geometry ? clamp(dot / bound) : null,
    perpendicular: kind === "right", projection, bound, distance,
    squareA, squareB, distributed, scaled: clean(-2 * dot),
    verified: geometric !== null &&
      Math.abs(coordinate - geometric) <= 64 * Number.EPSILON * Math.max(Math.abs(coordinate), Math.abs(geometric)),
  };
}

export function coordinateDot(a: Vec, b: Vec, onto: Onto = "a") {
  if (![a.x, a.y, b.x, b.y].every(validInput))
    throw new RangeError("坐标限 −100 到 100，最多六位小数。");
  const units = exact(a, b);
  return finish(a, b, onto, measure(a).norm, measure(b).norm,
    real(units), real(determinant(a, b)), units);
}

export function polarDot(r: number, s: number, theta: number, onto: Onto = "a") {
  if (![r, s, theta].every(polarInput))
    throw new RangeError("模限 0 到 100，夹角限 0° 到 180°，最多六位小数。");
  const { cos, sin } = trig(theta);
  const a = v(r, 0), b = v(s * cos, s * sin);
  // These components are derived, not six-place inputs. Do not quantize
  // them for the coordinate check, even for tiny lengths and angles.
  return finish(a, b, onto, r, s, clean(a.x * b.x + a.y * b.y), r * b.y, null, theta);
}

export function solveDot(mode: DotMode, values: readonly number[], onto: Onto) {
  if (mode === "coords" && values.length === 4)
    return coordinateDot(v(values[0], values[1]), v(values[2], values[3]), onto);
  if (mode === "polar" && values.length === 3)
    return polarDot(values[0], values[1], values[2], onto);
  throw new RangeError("请检查已知量的个数。");
}

export type DotState = ReturnType<typeof coordinateDot>;
