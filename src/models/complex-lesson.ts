import { isZero, type Vec } from "../math/vectors.ts";
import {
  locationOf,
  type ComplexState,
  type ComplexParts,
} from "../math/complex.ts";
import {
  numberText,
  pairText,
  productText,
  fractionText,
} from "./vector-lesson.ts";

const category = {
  zero: "零（实数）",
  real: "实数",
  pure: "纯虚数（虚数）",
  imaginary: "虚数（非纯虚）",
};
export const powerName = (n: number) =>
  "i" + String(n).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]);

// A fractional coefficient is written as 5i/2 so i cannot be mistaken
// for part of the denominator. A negative unit coefficient becomes −i.
function algebra(re: string, im: string) {
  if (im === "0") return re;
  const negative = im.startsWith("−");
  const [num, den] = im.replace("−", "").split("/");
  const term = (num === "1" ? "" : num) + "i" + (den ? "/" + den : "");
  if (re === "0") return (negative ? "−" : "") + term;
  return re + (negative ? " − " : " + ") + term;
}

export const complexText = (p: Vec, compact = false) =>
  algebra(numberText(p.x, compact), numberText(p.y, compact));
const decimalParts = (q: ComplexParts) =>
  algebra(productText(q.re), productText(q.im));
const factor = (n: number) =>
  n < 0 ? "(" + numberText(n) + ")" : numberText(n);
const times = (x: number, y: number) => factor(x) + " × " + factor(y);

function detail(z: Vec, info: ComplexState["first"], key: string) {
  const square = productText(info.square);
  // A nearly integral modulus can round to a whole number in binary.
  const root = Math.round(info.modulus * 1e6);
  const exactRoot = BigInt(root) ** 2n === info.square;
  const exact = complexText(z);
  const brief = complexText(z, true);
  return {
    brief: (exact === brief ? "= " : "≈ ") + brief,
    pair: pairText(z, true),
    algebra: key + " = " + exact,
    coords: pairText(z),
    kind: info.location + " · " + category[info.kind],
    components: "实部 " + numberText(z.x) + "，虚部 " + numberText(z.y),
    modulus:
      "|" +
      key +
      "| = √(" +
      square +
      ") " +
      (exactRoot
        ? "= " + numberText(root / 1e6)
        : "≈ " + numberText(info.modulus)),
    conjugate: "共轭数 " + complexText(info.conjugate),
    identity: key + " × 共轭数 = |" + key + "|² = " + square,
  };
}

function derivation(m: ComplexState, key: string) {
  const { a, b, second, selected, source, op, exact, power, exponent } = m;
  const za = "(" + complexText(a) + ")",
    zb = "(" + complexText(b) + ")";
  if (!exact)
    return [
      "除数 z₂ = 0，不能做除法。",
      "此时 |z₂|² = 0，分母实数化也无法消除零分母。",
      "调整 z₂ 的实部或虚部，使至少一项非零。",
    ];
  const x = productText(exact.re),
    y = productText(exact.im);
  switch (op) {
    case "add":
    case "subtract": {
      const s = op === "add" ? " + " : " − ";
      return [
        za + s + zb,
        "实部 " + numberText(a.x) + s + factor(b.x) + " = " + x,
        "虚部 " + numberText(a.y) + s + factor(b.y) + " = " + y,
      ];
    }
    case "multiply":
      return [
        za + zb + "，用 i² = −1",
        "实部 " + times(a.x, b.x) + " − " + times(a.y, b.y) + " = " + x,
        "虚部 " + times(a.x, b.y) + " + " + times(a.y, b.x) + " = " + y,
      ];
    case "divide":
      return [
        "分子、分母同乘 " + complexText(second.conjugate),
        "分母 " +
          factor(b.x) +
          "² + " +
          factor(b.y) +
          "² = " +
          productText(second.square),
        "分子 " +
          za +
          "(" +
          complexText(second.conjugate) +
          ") = " +
          decimalParts(exact),
      ];
    case "conjugate":
      return [
        key +
          " = " +
          complexText(source) +
          "，保留实部 " +
          numberText(source.x),
        "虚部 " +
          numberText(source.y) +
          " 变为 " +
          numberText(selected.conjugate.y),
        "原数乘共轭数等于模的平方，得 " + productText(selected.square),
      ];
    case "power":
      return [
        "指数除以 4 得 " +
          exponent +
          " = 4 × " +
          power.cycles +
          " + " +
          power.remainder,
        "因为 i⁴ = 1，所以 " +
          powerName(exponent) +
          " = " +
          complexText(power.value),
        "(" + complexText(source) + ") × (" + complexText(power.value) + ")",
      ];
  }
}

function geometricMeaning(m: ComplexState, key: string) {
  if (!m.c) return "除数为零，复平面上没有对应的商。";
  switch (m.op) {
    case "add":
      return "将 z₂ 的箭头平移到 z₁ 的终点，新终点对应两数之和。";
    case "subtract":
      return "从 z₂ 的终点指向 z₁ 的终点，再平移到原点出发。";
    case "conjugate":
      return m.source.y === 0
        ? "原数在实轴上，与共轭点重合。"
        : "两个点关于实轴对称，横坐标相同，纵坐标互为相反数。";
    default: {
      if (!m.rotation) return "乘以零，结果回到原点，没有确定的旋转角。";
      if (isZero(m.source)) return "原数在原点，变换后仍在原点，无法比较方向。";
      const { degrees, scale } = m.rotation;
      const angle = Math.abs(degrees);
      const turn =
        degrees === 0
          ? "方向不变"
          : (degrees > 0 ? "逆时针转" : "顺时针转") +
            (angle === +angle.toFixed(6) ? "" : "约 ") +
            numberText(+angle.toFixed(6)) +
            "°";
      const scaled =
        m.op === "power"
          ? "模不变"
          : "模乘以" +
            (Number.isInteger(scale) &&
            (m.op === "multiply"
              ? BigInt(scale) ** 2n * 1000000000000n === m.second.square
              : BigInt(scale) ** 2n * m.second.square === 1000000000000n)
              ? " "
              : "约 ") +
            numberText(scale);
      return key + " " + turn + "，" + scaled + "。";
    }
  }
}

export function complexReadout(m: ComplexState) {
  const {
    a,
    b,
    first,
    second,
    c,
    exact,
    quotient,
    focus,
    op,
    power,
    exponent,
  } = m;
  // Selection changes the operand for unary operations only. The displayed
  // product and quotient always start with z₁, even while editing z₂.
  const key =
    (op === "power" || op === "conjugate") && focus === "b" ? "z₂" : "z₁";
  const expression = {
    add: "z₁ + z₂",
    subtract: "z₁ − z₂",
    multiply: "z₁ × z₂",
    divide: "z₁ ÷ z₂",
    conjugate: key + " 的共轭",
    power: key + " × " + powerName(exponent),
  }[op];
  const answer = quotient
    ? algebra(fractionText(quotient.real), fractionText(quotient.imag))
    : exact
      ? decimalParts(exact)
      : "无定义";
  const short = c ? complexText(c, true) : "";
  const result = c
    ? expression + (short === answer ? " = " : " ≈ ") + short
    : "商无定义";
  const modulus = c ? Math.hypot(c.x, c.y) : 0;
  const summary = c
    ? locationOf(c) +
      " · 模 " +
      (modulus ? "≈ " + numberText(modulus, true) : "0")
    : "除数为零，请调整 z₂";
  const same = (condition: boolean) => (condition ? "相等" : "不等");
  const equality =
    "实部" +
    same(m.sameReal) +
    "，虚部" +
    same(m.sameImag) +
    "，所以 z₁ " +
    (m.equal ? "=" : "≠") +
    " z₂。";
  return {
    first: detail(a, first, "z₁"),
    second: detail(b, second, "z₂"),
    expression,
    answer,
    result,
    summary,
    equality,
    point:
      c && exact
        ? "结果坐标 " +
          (quotient
            ? "≈ " + pairText(c)
            : "(" + productText(exact.re) + ", " + productText(exact.im) + ")")
        : "没有对应点",
    steps: derivation(m, key),
    geometry: geometricMeaning(m, key),
    powerValue: powerName(exponent) + " = " + complexText(power.value),
    powerRule: "每 4 次一组，余 " + power.remainder,
  };
}
