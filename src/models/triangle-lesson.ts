import {
  ssaHeight,
  type Issue,
  type Mode,
  type Result,
  type Triangle,
  type Triple,
} from "../math/triangle.ts";
import { trig } from "../math/trig.ts";

export const lessons: Record<
  Mode,
  { name: string; info: string; example: Triple }
> = {
  SSS: {
    name: "三边",
    info: "三边已知，先检查两短边之和。",
    example: [3, 4, 5],
  },
  SAS: {
    name: "边角边",
    info: "两边和夹角已知，先求第三边。",
    example: [6, 8, 60],
  },
  ASA: {
    name: "角边角",
    info: "两角和夹边已知，先求第三角。",
    example: [45, 8, 75],
  },
  AAS: { name: "角角边", info: "两角和一角的对边已知。", example: [30, 60, 5] },
  SSA: {
    name: "边边角",
    info: "已知两边和其中一边的对角。",
    example: [7, 10, 30],
  },
};
export const reasons: Record<Issue, string> = {
  input: "请输入普通数字，最多六位小数。",
  side: "边长须大于 0 且不超过 100。",
  angle: "角度须大于 0° 且小于 180°。",
  sides: "两短边之和必须大于最长边。",
  angles: "两内角之和须小于 180°。",
  short: "边 a 小于高，圆与射线不相交。",
  opposite: "A ≥ 90° 时，必须有 a > b。",
  collinear: "三点共线或重合，请移开顶点。",
};

// Rounding belongs to presentation only. For very small positive values,
// avoid displaying a zero length or angle.
export function numberLabel(n: number, compact = false) {
  const size = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (!size) return "0";
  if (size < 0.01 || size >= (compact ? 1e5 : 1e7)) {
    const [base, power] = size.toExponential(compact ? 2 : 5).split("e");
    const exp = String(+power).replace(/[-\d]/g, (c) =>
      c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c],
    );
    return sign + Number(base) + "×10" + exp;
  }
  return sign + Number(size.toPrecision(compact ? 5 : 10));
}

export function degree(n: number, compact = false) {
  const v = numberLabel(n, compact);
  return (
    ((v === "180" && n < 180) || (v === "90" && n !== 90) ? "≈" : "") + v + "°"
  );
}

export function condition(mode: Mode, values: Triple, result: Result) {
  const { issue, solutions } = result;
  if (issue === "opposite") return reasons.opposite;
  if (mode === "SSA" && (!issue || issue === "short")) {
    const [a, b, A] = values;
    const h = numberLabel(ssaHeight(b, A));
    if (A >= 90) return "A ≥ 90° 且 a > b，射线上只有一个有效交点。";
    const relation =
      issue === "short"
        ? "a < h，无交点"
        : solutions.length === 2
          ? "h < a < b，有两个交点"
          : a >= b
            ? "a ≥ b，只有一个有效交点"
            : "a = h，圆与射线相切";
    return "h = b sin A ≈ " + h + "，" + relation + "。";
  }
  if (issue) return reasons[issue];
  if (mode === "SSS") return "两短边之和大于最长边，三边唯一确定三角形。";
  if (mode === "SAS") return "A 是 b 与 c 的夹角，可用余弦定理求 a。";
  return "内角和为 180°，所以 C = " + degree(solutions[0].angles[2]) + "。";
}

export function solutionSteps(mode: Mode, m: Triangle): Triple<string> {
  const [a, b, c] = m.sides,
    [A, B, C] = m.angles;
  const n = numberLabel,
    d = (v: number) => n(v) + "°";
  if (mode === "SSA")
    return [
      "由正弦定理，sin B = b sin A / a ≈ " + n(ssaHeight(b, A) / a) + "。",
      "只保留 A + B < 180° 的角。本解 B ≈ " +
        d(B) +
        "，由内角和得 C ≈ " +
        d(C) +
        "。",
      "由同一组边角比，c = a sin C / sin A ≈ " + n(c) + "。",
    ];
  if (mode === "SSS")
    return [
      "三边满足三角形不等式。由余弦定理求 cos A = (b² + c² − a²) / (2bc)。",
      "在 0° 到 180° 内由余弦值确定 A ≈ " +
        d(A) +
        "。同理求得 B ≈ " +
        d(B) +
        "。",
      "内角和为 180°，所以 C = 180° − A − B ≈ " + d(C) + "。",
    ];
  if (mode === "SAS")
    return [
      "已知夹角 A。由余弦定理，a² = b² + c² − 2bc cos A。取正根得 a ≈ " +
        n(a) +
        "。",
      "三边已知，再由 cos B = (a² + c² − b²) / (2ac) 确定 B ≈ " + d(B) + "。",
      "由内角和，C = 180° − A − B ≈ " + d(C) + "。",
    ];
  const asa = mode === "ASA";
  return [
    "两角之和小于 180°。由内角和得 C = 180° − A − B ≈ " + d(C) + "。",
    "由正弦定理，公共比值 2R = " +
      (asa ? "c / sin C" : "a / sin A") +
      " ≈ " +
      n(2 * m.radius) +
      "。",
    "各边等于 2R 乘对应角的正弦，得 " +
      (asa ? "a ≈ " + n(a) : "c ≈ " + n(c)) +
      "，b ≈ " +
      n(b) +
      "。",
  ];
}

export function identities(m: Triangle, i: number) {
  const j = (i + 1) % 3,
    k = (i + 2) % 3;
  const [a, b, c] = [m.sides[i], m.sides[j], m.sides[k]];
  const A = m.angles[i],
    angle = "ABC"[i],
    u = "abc"[i],
    v = "abc"[j],
    w = "abc"[k];
  const n = numberLabel;
  const delta = m.cosineTerms[i];
  const relation = delta === 0 ? " = " : delta > 0 ? " < " : " > ";
  return {
    sine: u + " / sin " + angle + " = 2R ≈ " + n(2 * m.radius),
    substitution: u + " ≈ " + n(a) + "，sin " + angle + " ≈ " + n(trig(A).sin),
    radius: "外接圆半径 R ≈ " + n(m.radius),
    cosine:
      u + "² ≈ " + n(a * a) + "，" + v + "² + " + w + "² ≈ " + n(b * b + c * c),
    correction: "2" + v + w + " cos " + angle + " ≈ " + n(delta),
    comparison: u + "²" + relation + v + "² + " + w + "²",
    reason:
      delta === 0
        ? "夹角为 90°，余弦项为零，得到勾股定理。"
        : delta > 0
          ? "锐角的余弦为正，需减去正数。"
          : "钝角的余弦为负，减去负数使结果增大。",
    area: "S = ½" + v + w + " sin " + angle + " = ½" + u + "h",
    base:
      "以 " +
      u +
      " 为底，h = " +
      v +
      " sin " +
      "ABC"[k] +
      " = " +
      w +
      " sin " +
      "ABC"[j],
    height: "h ≈ " + n(m.heights[i]) + "，S ≈ " + n(m.area),
  };
}
