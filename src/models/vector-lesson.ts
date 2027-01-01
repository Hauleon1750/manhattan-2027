import {
  isZero,
  measure,
  type Vec,
  type VectorState,
  type Fraction,
} from "../math/vectors.ts";
import type { Law } from "../draw/vectors.ts";

const minus = (text: string) => text.replace("-", "−");
function precision(n: number, compact: boolean) {
  const abs = Math.abs(n);
  const scientific =
    abs < (compact ? 0.01 : 0.000001) || abs >= (compact ? 10000 : 1e12);
  const places = scientific ? (compact ? 2 : 10) : compact ? 4 : 12;
  return { scientific, places };
}
export function numberText(n: number, compact = false) {
  if (!n) return "0";
  const { scientific, places } = precision(n, compact);
  if (scientific) {
    const [digits, exp] = n.toExponential(places - 1).split("e");
    const power = String(+exp).replace(/[-0-9]/g, (c) =>
      c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c],
    );
    return minus(String(+digits)) + "×10" + power;
  }
  return minus(String(+n.toPrecision(places)));
}

// Count digits in the unrounded product, including sums just beyond the
// safe-integer range. Powers of ten do not consume significant digits.
function productRounded(value: number, units: bigint, compact = false) {
  const significant = String(units < 0n ? -units : units).replace(/0+$/, "");
  return significant.length > precision(value, compact).places;
}
export function roundedPair(
  p: Vec,
  units: { x: bigint; y: bigint },
  compact = false,
) {
  return (
    productRounded(p.x, units.x, compact) ||
    productRounded(p.y, units.y, compact)
  );
}
export function pairText(p: Vec, compact = false) {
  return "(" + numberText(p.x, compact) + ", " + numberText(p.y, compact) + ")";
}
export function productText(n: bigint) {
  const digits = String(n < 0n ? -n : n).padStart(13, "0");
  const tail = digits.slice(-12).replace(/0+$/, "");
  return (n < 0n ? "−" : "") + digits.slice(0, -12) + (tail ? "." + tail : "");
}
export function fractionText(q: Fraction) {
  return minus(String(q.num)) + (q.den === 1n ? "" : "/" + q.den);
}
export function directionText(p: Vec, compact = false) {
  const { direction } = measure(p);
  if (direction === null) return "方向未定";
  const deg = +direction.toFixed(compact ? 1 : 6);
  if (deg === 360) return compact ? "<360°" : "略小于 360°";
  if (!deg && direction) return compact ? ">0°" : "略大于 0°";
  return deg + "°";
}
export function signedComponents(p: Vec) {
  const [x, y] = measure(p).signs;
  return (
    ["横负向左", "横为零", "横正向右"][x + 1] +
    " · " +
    ["纵负向下", "纵为零", "纵正向上"][y + 1]
  );
}

export const describeRelation = ({ rel }: VectorState) =>
  ({
    independent: "a 与 b 不共线，可以作为基底。",
    equal: "a 与 b 相等，同向、等长且共线。",
    opposite: "a 与 b 互为相反向量，等长、反向且共线。",
    same: "a 与 b 共线、同向，长度不同。",
    reverse: "a 与 b 共线、反向，长度不同。",
    oneZero: "零向量与任意向量共线，没有确定的方向。",
    bothZero: "两个零向量共线，既相等又互为相反向量。",
  })[rel.kind];

export function describeBasis({ basis, rel }: VectorState) {
  if (basis.kind === "unique") return "唯一解 · 不共线，构成一组基底";
  if (rel.kind === "bothZero")
    return basis.kind === "many"
      ? "无穷多解 · 任意系数都得到零向量"
      : "无解 · 两个零向量只能表示零向量";
  return basis.kind === "many"
    ? "无穷多解 · 目标在共线方向上"
    : "无解 · 目标不在共线方向上";
}

function factor(n: number) {
  return n < 0 ? "(" + numberText(n) + ")" : numberText(n);
}

export function steps(state: VectorState, law: Law) {
  const { a, b, c, mode, lambda, mu, destination, basis } = state;
  const triangle = law === "triangle";
  const lawText = triangle
    ? "首尾相接，从起点指向最后的终点。"
    : "以两向量为邻边，从公共起点画对角线。";
  if (mode === "unit")
    return c
      ? [
          "a 非零。求同向单位向量，要将两个分量都除以 |a|。",
          "|a| = √(" +
            factor(a.x) +
            "² + " +
            factor(a.y) +
            "²) ≈ " +
            numberText(measure(a).norm),
          "c ≈ " + pairText(c) + "，|c| = 1。",
        ]
      : [
          "零向量不能单位化。",
          "|a| = 0，不能把 0 作为除数。",
          "调整 a 的任一分量，使它非零后再试。",
        ];
  if (mode === "translate")
    return [
      "把 a 的起点从原点移到 P，平移量为 b。",
      "P = " + pairText(b) + "，Q = " + pairText(destination),
      "终点减起点，Q − P = " + pairText(a) + "，与 a 相等。",
    ];
  if (mode === "decompose") {
    if (basis.kind !== "unique")
      return [
        "D = 0，a、b 共线，不能作基底。",
        describeBasis(state) + "。",
        state.rel.kind === "bothZero"
          ? "把 a、b 分别改为 (1, 0)、(0, 1)，再分解目标。"
          : "改变一个分量，使 D ≠ 0，再试着分解目标。",
      ];
    return [
      "令 c = λa + μb，分别比较横、纵分量。",
      "消去 μ，得到 λ = (sy₂ − tx₂) / D。",
      "消去 λ，得到 μ = (x₁t − y₁s) / D。",
    ];
  }
  const intro = {
    add: lawText,
    subtract: triangle
      ? "起点对齐，从 b 的终点指向 a 的终点。"
      : "先画 −b，再以 a、−b 为邻边作和。",
    scale:
      !lambda || isZero(a)
        ? "零倍数或零向量使结果为零向量。"
        : (lambda < 0 ? "λ < 0，c 与 a 反向。" : "λ > 0，c 与 a 同向。") +
          "模变为原来的 " +
          numberText(Math.abs(lambda)) +
          " 倍。",
    combine: "先求 λa 和 μb。" + lawText,
  }[mode];
  const row = (axis: "x" | "y", name: string) => {
    const x = a[axis],
      y = b[axis],
      value = c![axis];
    const expr =
      mode === "combine" || mode === "scale"
        ? factor(lambda) +
          " × " +
          factor(x) +
          (mode === "combine" ? " + " + factor(mu) + " × " + factor(y) : "")
        : numberText(x) + (mode === "add" ? " + " : " − ") + factor(y);
    const sign =
      "units" in state && productRounded(value, state.units.c[axis])
        ? " ≈ "
        : " = ";
    return name + " = " + expr + sign + numberText(value);
  };
  return [intro, row("x", "横分量"), row("y", "纵分量")];
}
