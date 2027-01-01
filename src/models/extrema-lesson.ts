import { extremaChecks } from "../content.ts";
import { ticks, scale } from "../math/derivative.ts";
import { decimalNumber } from "../math/extrema-decimal.ts";
import type { Trend, TrendPoint, Cut, Sign } from "../math/extrema.ts";
import type { Bound, RangeResult } from "../math/extrema-range.ts";
import { contains, formatInterval, type Interval } from "../math/sets.ts";
import { fraction, type Fraction } from "../math/vectors.ts";
import { exactText } from "./derivative-lesson.ts";
import { numberText, fractionText } from "./vector-lesson.ts";

const n = (x: number) => numberText(x);
const scaled = (a: number, k: number) => (ticks(a) * k) / scale;
const plus = (x: number) => (x < 0 ? " − " : " + ");
const term = (x: number, symbol = "") =>
  x === 0
    ? ""
    : plus(x) + (symbol && Math.abs(x) === 1 ? "" : n(Math.abs(x))) + symbol;
const coefficient = (a: number) => (a === 1 ? "" : a === -1 ? "−" : n(a));

// Keep exact abscissas even when a root has no finite decimal expansion.
export function xText(m: Trend, x: number) {
  if (ticks(x) / scale === x) return n(x);
  if (m.id === "cubic" || m.id === "quartic")
    return (x < 0 ? "−√" : "√") + n(m.a);
  return fractionText(fraction(BigInt(scale), BigInt(ticks(m.a))));
}

function formulas({ id, a }: Trend) {
  const ax = coefficient(a) + "x";
  const factor = "x²" + term(-a);
  switch (id) {
    case "quadratic":
      return a
        ? [ax + "² − 2x", coefficient(scaled(a, 2)) + "x − 2"]
        : ["−2x", "−2"];
    case "cubic":
      return ["x³" + term(scaled(a, -3), "x"), a ? "3(" + factor + ")" : "3x²"];
    case "quartic":
      return [
        "x⁴" + term(scaled(a, -2), "x²"),
        a ? "4x(" + factor + ")" : "4x³",
      ];
    case "absolute":
      return ["1" + term(a, "|x|"), a ? ax + "/|x|  (x ≠ 0)" : "0"];
    case "exp": {
      const k = (scale - ticks(a)) / scale;
      const timesExp = (t: number) => (t ? "(x" + term(t) + ")eˣ" : "xeˣ");
      return [timesExp(-a), timesExp(k)];
    }
    case "log":
      return ["ln x" + term(-a, "x"), "1/x" + term(-a)];
    case "reciprocal":
      return [n(a) + "/x", a ? n(-a) + "/x²" : "0  (x ≠ 0)"];
    case "hole":
      return [
        a ? "(x² − " + n(Math.abs(a)) + "²)/(x" + term(-a) + ")" : "x²/x",
        "1  (x ≠ " + n(a) + ")",
      ];
  }
}

function proof({ id, a, roots }: Trend) {
  if (roots === "all")
    return "在定义域内，函数值相同，导数恒为零。没有严格增减区间，也没有严格极值。";
  switch (id) {
    case "quadratic":
      return a === 0
        ? "二次项消失，斜率恒为 −2，函数在实数集上递减。"
        : "导函数是一次函数，斜率为" +
            (a > 0 ? "正" : "负") +
            "，过零点时由" +
            (a > 0 ? "负变正" : "正变负") +
            "。";
    case "cubic":
      return a > 0
        ? "比较 x² 与 " +
            n(a) +
            "。两根外导数为正，两根间为负。左根处先增后减，右根处先减后增。"
        : a === 0
          ? "导数 3x² 在 0 两侧都为正。这个二重零点不改变增减方向，函数在 ℝ 上严格递增。"
          : "x² 非负，加上正数后恒正，故导数在 ℝ 上恒正。";
    case "quartic":
      return a > 0
        ? "分别判断 x 和 x² − " +
            n(a) +
            " 的符号。三个零点都是单根，每过一根，乘积变号一次。"
        : a === 0
          ? "4x³ 与 x 同号。导数在三重零点 0 处由负变正，函数先减后增。"
          : "括号内的因式恒正，导数的符号由 x 决定。";
    case "absolute":
      return (
        "在 0 处，左导数为 " +
        n(-a) +
        "，右导数为 " +
        n(a) +
        "。函数连续，左右导数不同，仍可由两侧增减判断极值。"
      );
    case "exp":
      return "eˣ 恒正，导数与 x + 1 − a 同号。过 x = a − 1 时由负变正，原函数取得极小值。";
    case "log":
      return (
        "x > 0 时，导数与 1 − ax 同号。" +
        (a > 0 ? "过 x = 1/a 时，分子由正变负。" : "此时 a ≤ 0，分子恒正。")
      );
    case "reciprocal":
      return "x ≠ 0 时，x² 恒正，导数与 −a 同号。两支不能跨过断点 0 合并为一个区间。";
    case "hole":
      return (
        "约分得 x" +
        term(a) +
        "，但原分母不能为零。缺口两侧各自递增，缺口处没有极值。"
      );
  }
}

type Value = Pick<Cut, "x" | "y" | "exact" | "decimal">;
function reading(y: number, exact: Fraction | null, brief: boolean) {
  if (exact) {
    const text = exactText(exact);
    if (text.length <= (brief ? 9 : 15)) return "= " + text;
  }
  return "≈ " + numberText(y, brief);
}
function ordinate(m: Trend, p: Value, brief = false) {
  if (p.y === null) return "无定义";
  if (!brief && m.id === "cubic" && !p.exact) {
    return "= " + coefficient(scaled(m.a, p.x < 0 ? 2 : -2)) + "√" + n(m.a);
  }
  if (p.decimal !== undefined) {
    // Match the existing ordinary/scientific formats, but round in base 10
    // before numberText would discard the digits that distinguish the sides.
    const magnitude = Math.abs(p.y);
    const scientific =
      magnitude < (brief ? 0.01 : 1e-6) || magnitude >= (brief ? 1e4 : 1e12);
    const digits = brief ? (scientific ? 2 : 4) : scientific ? 10 : 12;
    return "≈ " + numberText(decimalNumber(p.decimal, digits), brief);
  }
  return reading(p.y, p.exact, brief);
}

export interface TableRow {
  cells: string[];
  tone: "up" | "down" | "steady" | "cut" | "gap" | "normal";
  active: boolean;
}
function turn(m: Trend, c: Cut, p: TrendPoint): TableRow {
  const label =
    c.role === "gap"
      ? "无定义"
      : c.role === "flat"
        ? "非极值驻点"
        : (c.role === "peak" ? "极大值 " : "极小值 ") + ordinate(m, c);
  return {
    cells: [
      xText(m, c.x),
      c.kind === "stationary" ? "0" : c.kind === "corner" ? "不可导" : "无定义",
      label,
    ],
    active: p.cut === c,
    tone: c.kind === "gap" ? "gap" : "cut",
  };
}

function conclusion(m: Trend, b: Bound, max: boolean) {
  switch (b.status) {
    case "empty":
      return "无有效点";
    case "all":
      return ordinate(m, b.points[0]) + "，所有有效点";
    case "unbounded":
      return max ? "不存在，函数无上界" : "不存在，函数无下界";
    case "missing":
      return "不存在，趋近 " + n(scaled(m.a, 2)) + " 但取不到";
    case "value":
      return (
        ordinate(m, b.points[0]) +
        "，x = " +
        b.points.map((c) => xText(m, c.x)).join("、")
      );
  }
}
function checkRange(m: Trend, b: RangeResult) {
  if (!b.domain.length) return "指定范围与定义域没有交点，两端都不能代入。";
  if (b.l === b.r) return "区间缩成一个有效点，最大值与最小值都在这里取得。";
  const complete = b.domain.length === 1 && b.domain[0].lc && b.domain[0].rc;
  if (m.roots === "all")
    return (
      (complete ? "" : "先排除无定义点。") +
      "函数在有效范围内恒定，所有有效点都同时取得两个最值。"
    );
  if (!complete) {
    if (m.id === "log")
      return "只保留 x > 0。靠近 0 的右侧时，ln x 趋于负无穷，函数没有最小值。";
    if (m.id === "reciprocal")
      return (
        "排除 0。" +
        (b.l < 0
          ? "从左趋近时，函数趋于" + (m.a < 0 ? "正" : "负") + "无穷。"
          : "") +
        (b.r > 0
          ? "从右趋近时，函数趋于" + (m.a > 0 ? "正" : "负") + "无穷。"
          : "")
      );
    return "约分不能填补缺口。若端点正好在缺口处，只能趋近对应的界值。";
  }
  return (
    "函数在整个闭区间上连续。比较端点和内部" +
    (m.id === "absolute" ? "折点" : "驻点") +
    "的函数值，保留并列的取点。"
  );
}

function rangeQuestion(b: RangeResult) {
  if (!b.domain.length)
    return "把一个端点移入定义域，再检查另一个端点能否代入原函数。";
  if (b.l === b.r)
    return "把两个端点向两边分开，再检查有无驻点或折点落在它们之间。";
  if (b.min.status === "all")
    return "函数恒定时，除表中的点以外，哪些点也能取到最大值和最小值？";
  if (b.domain.length > 1)
    return "区间内部有缺口。从两侧靠近它时，函数值怎样变化？只比较端点够吗？";
  if (!b.domain[0].lc || !b.domain[0].rc) {
    const side = !b.domain[0].lc ? "左端" : "右端";
    return side + "点不在定义域内。沿有效区间靠近开端点时，函数值怎样变化？";
  }
  if (b.max.points.length > 1 || b.min.points.length > 1)
    return "哪些点的函数值并列最大或并列最小？写出每个对应的 x，再对照表格。";
  return "比较两端的函数值。区间内部还有需要检查的驻点或折点吗？";
}

export function lesson(m: Trend, p: TrendPoint, b: RangeResult) {
  const interval = (i: Interval) =>
    formatInterval(i, (x) => xText(m, x)).replace("-∞", "−∞");
  const list = (items: Interval[]) => items.map(interval).join(" ∪ ") || "∅";
  const ranges = (s: Sign) =>
    m.trends
      .filter((c) => c.sign === s)
      .map((c) => interval(c.interval))
      .join("、") || "无";
  const [formula, rule] = formulas(m);
  const roots =
    m.roots === "all"
      ? "定义域内所有点"
      : m.cuts
          .filter((c) => c.kind === "stationary")
          .map(
            (c) =>
              xText(m, c.x) +
              (c.order === 2 ? "（二重）" : c.order === 3 ? "（三重）" : ""),
          )
          .join("、") || "无";
  const signs: TableRow[] = [];
  for (const { interval: i, sign } of m.cells) {
    const c = m.cuts.find((c) => c.x === i.l);
    if (c) signs.push(turn(m, c, p));
    signs.push({
      cells: [
        interval(i),
        sign > 0 ? "+" : sign < 0 ? "−" : "0",
        sign > 0 ? "↗ 递增" : sign < 0 ? "↘ 递减" : "恒定",
      ],
      active: contains(i, p.x),
      tone: sign > 0 ? "up" : sign < 0 ? "down" : "steady",
    });
  }
  const comparisons: TableRow[] = b.candidates.map((c) => {
    const max = b.max.points.includes(c),
      min = b.min.points.includes(c);
    const name = {
      left: "左端",
      right: "右端",
      single: "端点",
      inside: c.cut?.kind === "corner" ? "折点" : "驻点",
    }[c.source];
    return {
      cells: [
        name,
        xText(m, c.x),
        ordinate(m, c),
        max && min ? "均取" : max ? "最大" : min ? "最小" : "—",
      ],
      tone: max || min ? "cut" : "normal",
      active: c.x === p.x,
    };
  });
  const notice =
    p.y === null
      ? "观察点不在定义域内，原函数与导函数均无定义。"
      : p.cut?.kind === "corner"
        ? "折点处不可导。比较它两侧的增减方向，仍能判断极值。"
        : p.cut?.role === "flat"
          ? "这里导数为零，两侧同为递增，故为非极值驻点。"
          : p.cut
            ? "这里导数为零，" +
              (p.cut.role === "peak"
                ? "左增右减，取得极大值。"
                : "左减右增，取得极小值。")
            : !p.d
              ? "函数在定义域内恒定，每一点的导数都为零。"
              : "当前位置 f′(x) " +
                (p.d > 0 ? "> 0，原函数递增。" : "< 0，原函数递减。") +
                "横拖图板可移动观察点。";
  const values = {
    formula: "f(x) = " + formula,
    rule: "f′(x) = " + rule,
    x: xText(m, p.x),
    y: ordinate(m, p, true),
    slope:
      p.d === null
        ? p.y === null
          ? "无定义"
          : "不可导"
        : reading(p.d, p.slope, true),
    notice,
    signCheck: extremaChecks[m.id],
    rangeCheck: rangeQuestion(b),
    domain: list(m.domain),
    roots,
    proof:
      proof(m) +
      (m.cuts.some((c) => Math.abs(c.x) > 4) ? "零点在可调视窗外，见表。" : ""),
    increasing: ranges(1),
    decreasing: ranges(-1),
    scope: list(b.domain),
    range: interval({ l: b.l, r: b.r, lc: true, rc: true }),
    reason: (b.swapped ? "已按大小排序。" : "") + checkRange(m, b),
    min: conclusion(m, b.min, false),
    max: conclusion(m, b.max, true),
  };
  return { values, signs, comparisons };
}
