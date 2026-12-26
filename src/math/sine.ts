import { numberText } from "./transform.ts";
import { trig } from "./trig.ts";

export type SineParameters = [a: number, omega: number, phi: number, k: number];
export const defaults = [2, 2, Math.PI / 2, 1] as const;
export type Sine = ReturnType<typeof sine>;

const pi = Math.PI;

// Recognise small multiples of π to floating-point precision only. In
// particular, a six-place decimal near a special angle stays a decimal.
function fraction(x: number) {
  const turns = x / pi;
  for (let q = 1; q <= 360; q++) {
    const p = Math.round(turns * q);
    if (Math.abs(p - turns * q) <= 4 * Number.EPSILON * Math.abs(p))
      return { p, q };
  }
  return null;
}

export function phaseInput(input: string) {
  const parts = input
    .trim()
    .replace("−", "-")
    .match(/^([+-]?)(\d{0,5})(?:π|pi)(?:\s*\/\s*(\d{1,3}))?$/i);
  if (!parts) return null;
  const p = (parts[1] === "-" ? -1 : 1) * Number(parts[2] || 1);
  const q = Number(parts[3] || 1);
  if (q < 1 || q > 360) return null;
  const value = (p / q) * pi;
  return Math.abs(value) <= 100 ? value || 0 : null;
}

export function radianText(x: number) {
  if (!x) return "0";
  const ratio = fraction(x);
  if (!ratio) return numberText(x);
  const { p, q } = ratio;
  return (
    (p < 0 ? "−" : "") +
    (Math.abs(p) === 1 ? "" : Math.abs(p)) +
    "π" +
    (q === 1 ? "" : "/" + q)
  );
}

export function sine([a, omega, phi, k]: readonly [...SineParameters]) {
  for (const [i, n] of [a, omega, phi, k].entries()) {
    if (
      !Number.isFinite(n) ||
      Math.abs(n) > 100 ||
      (Math.round(n * 1e6) / 1e6 !== n && !(i === 2 && fraction(n)))
    )
      throw new RangeError(
        "参数限 −100 到 100，最多六位小数。初相也可用 π 的分数。",
      );
  }
  const params = { a, omega, phi, k };
  if (!a || !omega) {
    const r = fraction(phi);
    const s = r ? trig(((r.p % (2 * r.q)) * 180) / r.q).sin : Math.sin(phi);
    // Exact half/integer sines allow exact cancellation at decimal inputs.
    const c = Number.isInteger(2 * s)
      ? (Math.round(a * 1e6) * s + Math.round(k * 1e6)) / 1e6
      : a * s + k;
    return {
      ...params,
      amplitude: 0,
      period: null,
      shift: null,
      axis: null,
      minimum: c,
      maximum: c,
      points: [],
    };
  }
  const step = pi / 2;
  // Hold the phase order fixed, so negative ω reverses x, not the point
  // numbers. Subtract before dividing to preserve values near an axis.
  const points = [0, 1, 0, -1, 0].map((sin, i) => ({
    x: (i * step - phi) / omega || 0,
    y: (Math.round(a * 1e6) * sin + Math.round(k * 1e6)) / 1e6,
  }));
  return {
    ...params,
    amplitude: Math.abs(a),
    period: (2 * pi) / Math.abs(omega),
    shift: points[0].x,
    axis: points[1].x,
    minimum: Math.min(points[1].y, points[3].y),
    maximum: Math.max(points[1].y, points[3].y),
    points,
  };
}

function multiplier(n: number) {
  return n === 1 ? "" : n === -1 ? "−" : numberText(n);
}

export function formulaTerms({ a, omega, phi, k }: Sine) {
  if (!a) return ["y = ", numberText(k)];
  const sign = (n: number) => (n < 0 ? " − " : " + ");
  return [
    "y = ",
    multiplier(a) + "sin(",
    omega ? multiplier(omega) + "x" : "",
    (omega
      ? phi
        ? sign(phi) + radianText(Math.abs(phi))
        : ""
      : radianText(phi)) + ")",
    k ? sign(k) + numberText(Math.abs(k)) : "",
  ].filter(Boolean);
}
