import {
  analyzeDerivative,
  presets,
  type DerivativeId,
  type DerivativeState,
  type Reading,
} from "../math/derivative.ts";
import type { Fraction } from "../math/vectors.ts";
import { numberText, fractionText } from "./vector-lesson.ts";

const magnitude = (x: number) => numberText(Math.abs(x));
const sign = (x: number) => (x < 0 ? " − " : " + ");
const factor = (x: number) =>
  x < 0 ? "(" + numberText(x) + ")" : numberText(x);
const shift = (x: number) => (x ? "(x" + sign(-x) + magnitude(x) + ")" : "x");

// Only write an equals sign for a complete decimal or reduced fraction.
// This also preserves the last digit of the cube of a six-place input.
export function exactText(q: Fraction) {
  let n = q.num < 0n ? -q.num : q.num,
    d = q.den;
  const whole = n / d;
  n %= d;
  let digits = "";
  while (n && digits.length < 18) {
    n *= 10n;
    digits += String(n / d);
    n %= d;
  }
  if (n) return fractionText(q);
  return (q.num < 0n ? "−" : "") + whole + (digits ? "." + digits : "");
}

function display(r: Reading | null, brief = false) {
  if (!r) return "无定义";
  if (r.exact) {
    const full = exactText(r.exact);
    if (!brief || full.length <= 10) return "= " + full;
  }
  return "≈ " + numberText(r.value, brief);
}
function exponential(x: number) {
  if (!Number.isInteger(x)) return "e^(" + numberText(x) + ")";
  if (x === 1) return "e";
  return "e" + (x < 0 ? "⁻" : "") + "⁰¹²³⁴"[Math.abs(x)];
}

function tangent(m: DerivativeState) {
  const k = m.derivative?.exact,
    b = m.intercept?.exact;
  if (!m.pY) return "P 无定义，无法作切线";
  if (m.corner) return "原点处没有唯一切线";
  if (k && b) {
    if (k.num === 0n) return "y = " + exactText(b);
    // A long rational slope is shorter in the equivalent form
    // (2x₀ − x)/x₀²; keep the square and its sign explicit.
    if (m.id === "reciprocal" && k.den > 1000000n)
      return "y = (" + numberText(2 * m.x) + " − x)/" + factor(m.x) + "²";
    const parts = exactText(k).replace("−", "").split("/");
    const line =
      (k.num < 0n ? "−" : "") +
      (parts[0] === "1" ? "" : parts[0]) +
      "x" +
      (parts[1] ? "/" + parts[1] : "");
    return (
      "y = " +
      line +
      (b.num ? sign(b.value) + exactText(b).replace("−", "") : "")
    );
  }
  const t = numberText(m.x),
    dx = shift(m.x);
  if (m.id === "log") return "y = " + dx + "/" + t + " + ln(" + t + ")";
  if (m.id === "sin") return "y = cos(" + t + ")" + dx + " + sin(" + t + ")";
  const e = exponential(m.x);
  return "y = " + e + dx + " + " + e;
}

function reason(m: DerivativeState) {
  if (!m.pY)
    return (
      (m.id === "log" ? "对数要求 x > 0。" : "反比例函数在 x = 0 处无定义。") +
      "P 不存在，无法求此处导数。"
    );
  if (m.corner) return "左导数为 −1，右导数为 1，左右不同，原点不可导。";
  if (!m.qY) return "Q 不在定义域内，不能作割线。P 处的切线仍然存在。";
  if (m.h === 0)
    return "P、Q 重合，差商的分母为零。导数由 h 趋于 0 时的极限确定。";
  if (m.crossesBreak)
    return "P、Q 分处断点两侧。可以连成割线，曲线在 x = 0 处断开。";
  switch (m.id) {
    case "linear":
      return "一次函数的斜率恒为 2，割线、切线和原直线重合。";
    case "square":
      return "展开并约去非零的 h，差商为 2x₀ + h。令 h 趋于 0，得到 2x₀。";
    case "cube":
      return "展开立方并约去 h，差商为 3x₀² + 3x₀h + h²。极限为 3x₀²。";
    case "absolute":
      return m.x * m.q < 0
        ? "割线跨过折点。让 Q 靠近 P，直到两点落在同一条射线上。"
        : "P 在原点" +
            (m.x < 0 ? "左侧，局部斜率为 −1。" : "右侧，局部斜率为 1。");
    case "reciprocal":
      return "通分并约去 h，差商为 −1/[x₀(x₀ + h)]。当 h 趋于 0，得到 −1/x₀²。";
    case "sin":
      return "横坐标取弧度。由 (sin x)′ = cos x，代入 P 的横坐标求斜率。";
    case "log":
      return "两个横坐标均须为正。由 (ln x)′ = 1/x，代入 P 的横坐标求斜率。";
    case "exp":
      return "差商可写成 e^(x₀) · (eʰ − 1)/h。后一因子的极限是 1，所以导数等于原函数值。";
  }
}
export function lesson(m: DerivativeState) {
  const t = numberText(m.x),
    q = numberText(m.q);
  const invalid = m.corner ? "不可导" : "无定义";
  return {
    x: t,
    q,
    h: numberText(m.h),
    pY: display(m.pY),
    qY: display(m.qY),
    delta: display(m.delta),
    secant: display(m.secant),
    derivative: m.derivative ? display(m.derivative) : invalid,
    briefSecant: display(m.secant, true),
    briefDerivative: m.derivative ? display(m.derivative, true) : invalid,
    equation: tangent(m),
    reason: reason(m),
    rule:
      "f′(x) = " +
      presets[m.id].rule +
      (m.id === "log" ? "（x > 0）" : m.id === "reciprocal" ? "（x ≠ 0）" : ""),
    quotient: m.secant
      ? "[f(" + q + ") − f(" + t + ")] / " + factor(m.h)
      : !m.pY || !m.qY
        ? "缺少函数值，不能求差商"
        : "h = 0，不能用零作除数",
    at: "f′(" + t + ") " + (m.derivative ? display(m.derivative) : invalid),
  };
}

export function compareSides(id: DerivativeId, x: number) {
  const sample = (h: number) => {
    const m = analyzeDerivative(id, x, h);
    return m.crossesBreak || !m.secant ? "—" : display(m.secant, true);
  };
  return [0.1, 0.01, 0.000001].map((h) => ({
    left: sample(-h),
    right: sample(h),
  }));
}
