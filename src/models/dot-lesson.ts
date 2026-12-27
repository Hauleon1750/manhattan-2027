import type { DotState } from "../math/dot-product.ts";
import { numberText, pairText, productText } from "./vector-lesson.ts";

const relations = {
  zero: "含零向量",
  same: "同向",
  opposite: "反向",
  acute: "锐角",
  right: "垂直",
  obtuse: "钝角",
};
const factor = (x: number) => x < 0 ? "(" + numberText(x) + ")" : numberText(x);

// Keep the side of each boundary visible even when the last digit rounds
// away. The direction test itself always uses the original products.
function angleText(m: DotState, compact = false) {
  if (m.angle === null) return "夹角无定义";
  const n = +m.angle.toFixed(compact ? 2 : 6);
  if (m.kind === "acute" || m.kind === "obtuse") {
    if (n === 0) return compact ? "θ > 0°" : "θ 略大于 0°";
    if (n === 180) return compact ? "θ < 180°" : "θ 略小于 180°";
    if (n === 90) return m.kind === "acute"
      ? (compact ? "θ < 90°" : "θ 略小于 90°")
      : (compact ? "θ > 90°" : "θ 略大于 90°");
  }
  return "θ " + (n === m.angle ? "= " : "≈ ") + n + "°";
}

function cosineText({ cosine, kind }: DotState) {
  if (cosine === null) return "余弦无定义";
  const s = numberText(cosine);
  if (kind === "acute" && s === "1") return "cos θ 略小于 1";
  if (kind === "obtuse" && s === "−1") return "cos θ 略大于 −1";
  return "cos θ " + (["same", "opposite", "right"].includes(kind) ? "= " : "≈ ") + s;
}

export function dotReadout(m: DotState) {
  const { a, b, lengthA, lengthB, units, dot, geometric, projection: p } = m;
  const brief = numberText(dot, true);
  const precise = units === null ? numberText(m.coordinate) : productText(units);
  const result = ((units !== null && precise === brief) || dot === 0 ? "= " : "≈ ") + brief;
  const label = m.onto === "a" ? "b 在 a 上" : "a 在 b 上";
  const t = m.onto;
  const f = p ? pairText(p.foot) : "无定义";
  const sign = dot < 0 ? "负" : dot > 0 ? "正" : "零";
  const numeric = (n: number) => n ? "≈ " + numberText(n) : "= 0";
  const compactValue = (n: number) => n ? "≈ " + numberText(n, true) : "= 0";
  const zero = m.kind === "zero";
  return {
    result,
    relation: relations[m.kind] + " · " + sign,
    shortAngle: angleText(m, true),
    shortScalar: p ? "标量投影 " + compactValue(p.scalar) : "标量投影无定义",
    shortFoot: p ? "投影向量 " + pairText(p.foot, true) : "目标为零，投影向量无定义",
    pointA: "a " + (units === null ? "≈ " : "= ") + pairText(a),
    pointB: "b " + (units === null ? "≈ " : "= ") + pairText(b),
    multiply: [factor(a.x) + " × " + factor(b.x), factor(a.y) + " × " + factor(b.y)].join(" + "),
    coordinate: "坐标法 " + (units !== null ? "= " : "≈ ") + precise,
    lengths: "|a| " + numeric(lengthA) + "，|b| " + numeric(lengthB),
    angle: angleText(m),
    cosine: cosineText(m),
    geometry: geometric === null ? "含零向量，不代入夹角公式" : "几何法 " + numeric(geometric),
    check: zero ? "由坐标式得数量积为 0，夹角无定义。"
      : m.verified ? "两种算法在计算精度内一致。" : "两种读数的差超过舍入误差。",
    proof: zero ? "存在零向量，不能判定垂直。"
      : m.perpendicular ? "两向量都非零且数量积为 0，故 a ⊥ b。"
      : "两向量都非零且数量积为" + sign + "，故不垂直。",
    projectionTitle: label + "的投影",
    scalar: p ? "p = (a · b) / |" + t + "| " + numeric(p.scalar) : "标量投影无定义",
    vector: p ? "向量 OH = (p / |" + t + "|) " + t : "投影向量无定义",
    foot: p ? "向量 OH " + (p.length ? "≈ " : "= ") + f : "目标为零，无法确定投影方向。",
    magnitude: p ? "|OH| = |p| " + numeric(p.length) : "投影长度无定义",
    orientation: !p ? "换一个非零目标向量再试。"
      : !p.scalar ? "垂足 H 与 O 重合，投影向量为零向量。"
      : p.scalar < 0 ? "p 为负，H 在目标反向的射线上。"
      : "p 为正，H 在目标同向的射线上。",
    commute: "a · b = b · a " + numeric(dot),
    distribute: "(a + b) · a = |a|² + a · b " + numeric(m.distributed),
    scale: "(−2a) · b = −2(a · b) " + numeric(m.scaled),
    squares: "|a|² " + numeric(m.squareA) + "，|b|² " + numeric(m.squareB),
    distance: "|a − b| " + numeric(m.distance),
    bounds: m.bound ? "数量积范围约为 [" + numberText(-m.bound) + ", " + numberText(m.bound) + "]"
      : "有一个模为 0，数量积恒为 0。",
  };
}
