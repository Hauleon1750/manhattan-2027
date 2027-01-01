export type AngleUnit = "deg" | "rad";
export type Ratio = "sin" | "cos" | "tan";
export type Trig = ReturnType<typeof trig>;
export const limit = 3600;
export const angleInputLimit = 24;
const rad = Math.PI / 180;
const scale = 1e9;
const signed = (text: string) => text.replaceAll("-", "−");
const decimal = /^[+-]?(?:\d+(?:\.\d{0,9})?|\.\d{1,9})$/;
const decimalText = (v: number) => signed(v.toFixed(9).replace(/\.?0+$/, ""));
const fromPiTicks = (p: number, q: number) => (p * 180) / (scale * q);

// p counts billionths of π/q. A decimal degree always fits q = 180, but
// 179.999999999π/360 lies halfway between two degree ticks. Only accept
// an exact round trip, never snap a nearby angle to a fraction or a pole.
function piTicks(degrees: number, fractions = true) {
  const ticks = Math.round(degrees * scale);
  if (ticks / scale === degrees) return { p: ticks, q: 180 };
  if (fractions) {
    for (let q = 1; q <= 360; q++) {
      const p = Math.round((degrees * scale * q) / 180);
      if (fromPiTicks(p, q) === degrees) return { p, q };
    }
  }
  return null;
}

// Select the higher-precision path only. This never classifies an axis.
const nearAxis = (d: number) => Math.abs(d - Math.round(d / 90) * 90) < 1e-6;

// 1.570796327 − π/2. Subtract the nearest whole nanoradian in integers,
// then restore the remainder without subtracting two large nearby doubles.
const quarterExcess = 2.051033807686783e-10;
function decimalOffset(degrees: number, quarter: number) {
  const ticks = Math.round(degrees * rad * scale);
  if (((ticks / scale) * 180) / Math.PI !== degrees)
    return degrees - 90 * quarter;
  return (
    ((ticks - quarter * 1570796327) / scale + quarter * quarterExcess) / rad
  );
}

// Keep the unwrapped angle in degrees. Interpret π symbolically so that a
// decimal close to π/2 never inherits the singularity of the exact fraction.
export function parseAngle(input: string, unit: AngleUnit): number | null {
  if (input.length > angleInputLimit) return null;
  let s = input.trim().replace("−", "-").replace(",", ".");
  if (unit === "deg") s = s.replace(/°$/, "").trim();
  const pi =
    unit === "rad" &&
    s.match(
      /^([+-]?(?:\d+(?:\.\d{0,9})?|\.\d{1,9})?)\s*(?:π|pi)(?:\s*\/\s*(\d{1,3}))?$/i,
    );
  let d: number;
  if (pi) {
    const [, n, q = "1"] = pi;
    if (+q === 0 || +q > 360) return null;
    const p = n === "-" ? -1 : n === "+" || !n ? 1 : Number(n);
    d = fromPiTicks(Math.round(p * scale), Number(q));
  } else {
    if (!decimal.test(s)) return null;
    d = unit === "deg" ? Number(s) : (Number(s) * 180) / Math.PI;
  }
  return Math.abs(d) <= limit ? d || 0 : null;
}

export function angleText(
  degrees: number,
  unit: AngleUnit,
): { text: string; exact: boolean } {
  if (unit === "deg") {
    let rounded = +degrees.toFixed(9);
    // The nearest representable degree on the same side of an axis.
    if (rounded % 90 === 0 && rounded !== degrees)
      rounded =
        (Math.round(rounded * scale) + Math.sign(degrees - rounded)) / scale;
    return { text: decimalText(rounded) + "°", exact: rounded === degrees };
  }
  if (!degrees) return { text: "0", exact: true };
  // A small reduced fraction is often clearer than a decimal in radians.
  for (let q = 1; q <= 360; q++) {
    const n = Math.round((Math.abs(degrees) * q) / 180);
    if (n && (n * 180) / q === Math.abs(degrees)) {
      const text =
        (degrees < 0 ? "−" : "") +
        (n === 1 ? "" : n) +
        "π" +
        (q > 1 ? "/" + q : "");
      return { text, exact: true };
    }
  }
  const rounded = +(degrees * rad).toFixed(9);
  const exact = (rounded * 180) / Math.PI === degrees;
  // Decimal rounding near a pole can change the tangent dramatically even
  // without changing the quadrant. Prefer an exact, re-enterable π fraction.
  const unsafe =
    rounded === 0 ||
    Math.floor(rounded / (Math.PI / 2)) !== Math.floor(degrees / 90) ||
    Math.abs(rounded) > limit * rad;
  if (!exact && (nearAxis(degrees) || unsafe)) {
    const f = piTicks(degrees);
    if (f) return { text: decimalText(f.p / scale) + "π/" + f.q, exact: true };
    // A decimal radian plus a full turn need not fit either exact format.
    // Degree ticks are finer, and always stay on the original side.
    const d = angleText(degrees, "deg");
    return { text: d.text.replace("°", "π/180"), exact: false };
  }
  return { text: decimalText(rounded), exact };
}

// Each graph covers one period. Positive full turns land at the right end.
export function period(degrees: number) {
  return (
    (degrees > 0 ? Math.ceil(degrees / 360) - 1 : Math.floor(degrees / 360)) *
    360
  );
}

// Pick the nearest turn to the previous pointer position across atan2's cut.
export function unwrap(previous: number, direction: number) {
  const turns = Math.round((previous - direction) / 360);
  return (
    Math.max(-limit, Math.min(limit, Math.round(direction + turns * 360))) || 0
  );
}

const locations = [
  "x 轴正半轴",
  "第一象限",
  "y 轴正半轴",
  "第二象限",
  "x 轴负半轴",
  "第三象限",
  "y 轴负半轴",
  "第四象限",
];
const halfRoot3 = Math.sqrt(3) / 2;
export function trig(degrees: number, turns = 0) {
  // Keep the input separate from the turn count. Adding 360 to decimal
  // radians in degrees can otherwise change the last visible tangent digit.
  const close = nearAxis(degrees);
  const f = piTicks(degrees, close);
  const position = turns && !close && !f ? piTicks(degrees) : f;
  const angle = position
    ? fromPiTicks(position.p + turns * 2 * scale * position.q, position.q)
    : degrees + turns * 360;
  if (
    !Number.isInteger(turns) ||
    !Number.isFinite(angle) ||
    Math.abs(degrees) > limit ||
    Math.abs(angle) > limit
  )
    throw new RangeError("角度须在 −3600° 到 3600° 之间。");
  // Subtract quarter-turns as integers (at most 1.296e15, below 2^53).
  const ticks = f ? f.p * 180 : 0;
  const denominator = f ? f.q * scale : 1;
  const turn = 360 * denominator;
  const residue = degrees % 360;
  const normalized = f
    ? (((ticks % turn) + turn) % turn) / denominator
    : residue < 0
      ? residue + 360
      : residue || 0;
  // Reduce about the nearest axis before taking a sine. At an exact pole
  // this gives a true zero. Close to the pole it preserves the small offset.
  const quarter = Math.round(degrees / 90);
  const offset = f
      ? (ticks - quarter * 90 * denominator) / denominator
      : close
        ? decimalOffset(degrees, quarter)
        : degrees - 90 * quarter,
    distance = Math.abs(offset);
  const s =
    distance === 30
      ? Math.sign(offset) * 0.5
      : distance === 45
        ? Math.sign(offset) * Math.SQRT1_2
        : Math.sin(offset * rad);
  const c =
    distance === 30
      ? halfRoot3
      : distance === 45
        ? Math.SQRT1_2
        : Math.cos(offset * rad);
  const k = (quarter + 40) % 4;
  const cos = [c, -s, -c, s][k] || 0,
    sin = [s, c, -s, -c][k] || 0;
  const tan = cos === 0 ? null : sin / cos || 0;
  const location = locations[(k * 2 + Math.sign(offset) + 8) % 8];
  return {
    degrees: angle || 0,
    initial: degrees || 0,
    turns,
    normalized,
    cos,
    sin,
    tan,
    location,
    special: offset === 0 || distance === 30 || distance === 45,
  };
}

export function valueLabel(m: Trig, key: Ratio) {
  const v = m[key];
  if (v === null) return "无定义";
  if (m.special) {
    const sign = v < 0 ? "−" : "",
      a = Math.abs(v);
    if (a === 0 || a === 1) return sign + a;
    if (key === "tan") return sign + (a > 1 ? "√3" : "√3/3");
    return sign + (a === 0.5 ? "1/2" : a === Math.SQRT1_2 ? "√2/2" : "√3/2");
  }
  const a = Math.abs(v);
  // Keep nonzero values visible even when the projection is sub-pixel.
  if (a < 1e-5 || a >= 1e6) {
    const [mantissa, exponent] = v.toExponential(3).split("e");
    const sup = String(+exponent).replace(/[-\d]/g, (d) =>
      d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+d],
    );
    return signed(String(+mantissa)) + "×10" + sup;
  }
  return signed(String(+v.toFixed(6)));
}
