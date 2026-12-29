export type AngleUnit = "deg" | "rad";
export type Ratio = "sin" | "cos" | "tan";
export type Trig = ReturnType<typeof trig>;
export const limit = 3600;
const rad = Math.PI / 180;
const signed = (text: string) => text.replaceAll("-", "−");
const decimal = /^[+-]?(?:\d+(?:\.\d{0,9})?|\.\d{1,9})$/;

// Keep the unwrapped angle in degrees. Interpret π symbolically so that a
// decimal close to π/2 never inherits the singularity of the exact fraction.
export function parseAngle(input: string, unit: AngleUnit): number | null {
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
    d = (Math.round(p * 1e9) * 180) / (1e9 * Number(q));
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
  if (unit === "rad") {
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
  }
  const n = unit === "deg" ? degrees : degrees * rad;
  const rounded = +n.toFixed(9);
  // Rounding radians can move a point across an axis (even across a pole),
  // round a tiny angle to zero, or exceed the input limit. Use θπ/180 then.
  if (
    unit === "rad" &&
    (rounded === 0 ||
      Math.floor(rounded / (Math.PI / 2)) !== Math.floor(degrees / 90) ||
      Math.abs(rounded) > limit * rad)
  ) {
    const d = angleText(degrees, "deg");
    return { text: d.text.replace("°", "π/180"), exact: d.exact };
  }
  const value = rounded || n;
  const text =
    Math.abs(value) < 1e-6 && value !== 0
      ? value.toFixed(12).replace(/0+$/, "")
      : String(value);
  return {
    text: signed(text) + (unit === "deg" ? "°" : ""),
    exact:
      unit === "deg" ? rounded === n : (rounded * 180) / Math.PI === degrees,
  };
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
export function trig(degrees: number) {
  if (!Number.isFinite(degrees) || Math.abs(degrees) > limit)
    throw new RangeError("角度须在 −3600° 到 3600° 之间。");
  // Decimal angles in both the unit circle and the conic lab can reach an
  // axis within one input tick. Subtract quarter-turns as exact integers
  // (at most 3.6e12, below 2^53). Keep non-grid angles such as radians
  // and sampled drawing parameters at their original precision.
  const scale = 1e9;
  const ticks = Math.round(degrees * scale);
  const onGrid = ticks / scale === degrees;
  const residue = degrees % 360;
  const normalized = onGrid
    ? (((ticks % (360 * scale)) + 360 * scale) % (360 * scale)) / scale
    : residue < 0
      ? residue + 360
      : residue || 0;
  // Reduce about the nearest axis before taking a sine. At an exact pole
  // this gives a true zero. Close to the pole it preserves the small offset.
  const quarter = Math.round(degrees / 90);
  const offset = onGrid
      ? (ticks - quarter * 90 * scale) / scale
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
    degrees: degrees || 0,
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
