import { micro, perfectRoot, type Line } from "../math/analytic.ts";
import type { SectionResult } from "../math/conic-equation.ts";
import type { ParabolaState, SectionShape } from "../math/parabola.ts";
import { fraction, type Fraction, type Vec } from "../math/vectors.ts";
import {
  decimal,
  generalLine,
  rounded as shortNumber,
} from "./lines-lesson.ts";

const ticks = (n: number) => BigInt(Math.round(n * 1e6));
const num = (n: bigint) => decimal(n, 0);
const abs = (n: bigint) => (n < 0n ? -n : n);
function rounded(n: number, digits: number) {
  if (Math.abs(n) < 1e10) return shortNumber(n, digits);
  const [m, e] = n.toExponential(digits - 1).split("e");
  const index = Array.from(
    String(Number(e)),
    (digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)],
  ).join("");
  return String(Number(m)).replace("-", "−") + "×10" + index;
}
const approx = (n: number) => "≈ " + rounded(n, 9);
function ratio(r: Fraction) {
  const n = r.num,
    d = r.den;
  if (d === 1n) return num(n);
  const raw = num(n) + "/" + d;
  const fixed = n * micro;
  if (fixed % d === 0n) {
    const text = decimal(fixed / d, 6);
    if (text.length <= raw.length) return text;
  }
  return raw;
}
function scalar(r: Fraction, cap = 16) {
  const text = ratio(r);
  return text.length > cap ? approx(r.value) : "= " + text;
}
const integer = (n: bigint) =>
  num(n).length <= 17 ? "= " + num(n) : approx(Number(n));
const pair = (p: Vec, digits = 9) =>
  "≈ (" + rounded(p.x, digits) + ", " + rounded(p.y, digits) + ")";
function polynomial({ A, B, C, variable: x }: SectionResult["coefficients"]) {
  let s = "";
  for (const [n, t] of [
    [A, x + "²"],
    [B, x],
    [C, ""],
  ] as const) {
    if (!n) continue;
    s +=
      (s ? (n < 0n ? " − " : " + ") : n < 0n ? "−" : "") +
      (t && abs(n) === 1n ? "" : num(abs(n))) +
      t;
  }
  return s + " = 0";
}
function straight(line: Line, automatic: boolean) {
  const { slope: k, xIntercept, yIntercept } = line;
  if (!k) return "x = " + ratio(xIntercept!);
  const general = generalLine(line);
  if (automatic && general.length <= 44) return general;
  const n = yIntercept!;
  const first = !k.num
    ? ""
    : k.num === k.den
      ? "x"
      : k.num === -k.den
        ? "−x"
        : (k.den === 1n ? ratio(k) : "(" + ratio(k) + ")") + "x";
  const last = first
    ? n.num
      ? (n.num < 0n ? " − " : " + ") + ratio(n).replace("−", "")
      : ""
    : ratio(n);
  const slopeIntercept = "y = " + first + last;
  return slopeIntercept.length <= 46
    ? slopeIntercept
    : "k " + scalar(k, 12) + "，n " + scalar(n, 12);
}
function expression(s: SectionShape) {
  const horizontal = s.axis === "x",
    u = s.axis,
    w = horizontal ? "y" : "x";
  if (s.kind === "parabola") {
    const twoP = 2n * ticks(s.p);
    return (
      w +
      "² = " +
      (s.sign === 1 ? "" : "−") +
      (twoP === micro ? "" : decimal(twoP, 6)) +
      u
    );
  }
  return (
    u +
    "²/" +
    decimal(s.a2, 12) +
    (s.kind === "ellipse" ? " + " : " − ") +
    w +
    "²/" +
    decimal(s.b2, 12) +
    " = 1"
  );
}
function features(state: ParabolaState) {
  const { shape: s, probe: p } = state;
  const horizontal = s.axis === "x",
    axis = s.axis;
  const axisPoint = (q: string) =>
    horizontal ? "(" + q + ", 0)" : "(0, " + q + ")";
  if (s.kind === "parabola" && p) {
    const half = ticks(s.p) * BigInt(s.sign) * 5n;
    const distance = "PF = PH " + approx(p.distance);
    return {
      focus: "F" + axisPoint(decimal(half, 7)),
      directrix: axis + " = " + decimal(-half, 7),
      point: "P " + pair(p.p),
      relation: distance,
    };
  }
  if (s.kind !== "parabola" && s.usable) {
    const c = perfectRoot(s.c2);
    return {
      focus: !s.c
        ? "两焦点均为原点"
        : (c !== null ? "" : "约为 ") +
          axisPoint("±" + (c === null ? rounded(s.c, 9) : decimal(c, 6))),
      directrix:
        s.directrix === null
          ? "圆没有有限准线"
          : axis +
            (c !== null
              ? " = ±" + ratio(fraction(s.a2, c * micro))
              : " ≈ ±" + rounded(s.directrix, 9)),
      point: axis + " 轴",
      relation:
        "c² = a² " +
        (s.kind === "ellipse" ? "−" : "+") +
        " b² = " +
        decimal(s.c2, 12),
    };
  }
  return {
    focus: "不适用",
    directrix: "不适用",
    point: "不适用",
    relation: "先检查曲线参数",
  };
}

function point(r: SectionResult, i: 0 | 1, digits: number) {
  const p = r.points[i];
  if (!p) return i ? "无第二点" : "无";
  const exact = r.exact?.[i];
  if (exact) {
    const text = "(" + ratio(exact.x) + ", " + ratio(exact.y) + ")";
    if (text.length <= 36) return text;
  }
  return pair(p, digits);
}
function length(r: SectionResult) {
  const R = r.chordSquared;
  if (!R) return "无弦";
  const top = perfectRoot(R.num),
    bottom = perfectRoot(R.den);
  return top !== null && bottom !== null
    ? scalar(fraction(top, bottom))
    : approx(r.chord);
}
function directionRange(state: ParabolaState) {
  const family = state.family;
  if (!family) return { range: "不适用", extreme: "不适用" };
  if (family.kind === "linear")
    return {
      range: "与对称轴同方向的直线都不能成弦。",
      extreme: state.focal
        ? "当前直线与对称轴重合，唯一交点是顶点。"
        : "当前直线与对称轴平行，只有一个交点。",
    };
  if (!family.threshold)
    return {
      range: "与渐近线同方向时，截距 n 取任何实数都不能成弦。",
      extreme: "n = 0 时直线就是渐近线。n ≠ 0 时只有一个交点。",
    };
  const symbol = family.squared ? "n²" : "n",
    raw = ratio(family.threshold);
  const range =
    (state.line!.slope ? "y = kx + n" : "x = n") +
    " 成弦要求 " +
    symbol +
    " " +
    family.operator +
    " " +
    (raw.length <= 17 ? raw : "R，R " + approx(family.threshold.value));
  const extreme =
    family.bound !== null
      ? "平行弦过原点时长度" +
        (family.extreme === "max" ? "最大" : "最小") +
        "，|AB| " +
        approx(family.bound) +
        "。"
      : "弦长可以趋近 0 但不能取到 0，也没有上界。";
  return { range, extreme };
}
function condition(state: ParabolaState) {
  const { anchor, result: r, focal, input } = state;
  const w = state.shape.axis === "x" ? "y" : "x";
  if (!r || !anchor)
    return { invariant: "不适用", method: "请先恢复有效的曲线参数。" };
  const coordinates =
    "(" +
    decimal(ticks(anchor.x), 6) +
    ", " +
    decimal(ticks(anchor.y), 6) +
    ")";
  const invariant = focal
    ? focal.product
      ? w +
        "₁" +
        w +
        "₂ " +
        scalar(focal.product) +
        "，" +
        (focal.attainsMinimum
          ? "此时弦长最短"
          : "最短弦长为 " + decimal(2n * ticks(input.values[0]), 6))
      : "直线与对称轴重合，没有焦点弦。"
    : input.kind === "parabola"
      ? r.type === "two"
        ? "当前弦不过焦点。锁定 F，观察 " + w + "₁" + w + "₂ 是否固定。"
        : "需要两个不同交点才能讨论焦点弦。"
      : input.kind === "ellipse"
        ? "平行于同一方向的弦中，过中心的一条最长。"
        : "渐近线方向不能成弦。先检验二次项。";
  const midpoint = !state.automatic
    ? "指定点为中心，弦的方向不唯一。仍要验所选直线能否截得两点。"
    : r.type === "two"
      ? "由指定中点作差求出候选方向，代回有两点，故该弦符合条件。"
      : "作差只得到候选直线。代回没有两个不同交点，指定点不能作为弦中点。";
  const method = {
    midpoint,
    fixed:
      "这组直线过定点 T" +
      coordinates +
      (input.vertical
        ? "。竖直线方程为 x = h。"
        : anchor.x === 0
          ? "。h = 0 时，纵截距 n 恒为 j。"
          : "。纵截距满足 n = j − kh。"),
    free: state.line?.slope
      ? "固定斜率 k 并改变纵截距 n，直线平行移动。"
      : "竖直直线写成 x = n。改变 n 使直线向左或向右平移。",
    focus: "锁定焦点 F。转动直线比较焦点弦长，与对称轴重合时不能成弦。",
  }[input.mode];
  return { invariant, method };
}
const headlines = {
  two: "相交 · 2 个交点",
  touch: "相切 · 1 个交点",
  empty: "二次 · 无实交点",
  linear: "一次 · 1 个交点",
  constant: "常量矛盾 · 无交点",
};
function derivation(r: SectionResult) {
  const first =
    r.coefficients.variable === "x"
      ? "把直线上的 y 用 x 表示，再代入曲线方程。清除分母并合并同类项，以 x 为未知量。"
      : "竖直线上的 x 固定。把 x 直接代入曲线方程，以 y 为未知量。";
  const next = {
    two: "A ≠ 0 且 Δ > 0，两个不同实根各自对应一个实交点。用根的和与积求差的绝对值。",
    touch: "A ≠ 0 且 Δ = 0。重根 −B/(2A) 代回直线给出唯一切点。",
    empty: "A ≠ 0 且 Δ < 0。方程没有实根，曲线上没有同时满足直线方程的实点。",
    linear: "二次项消失，B ≠ 0。一次方程的唯一根是 −C/B，代回可求交点。",
    constant: "二次项和一次项同时消失，常数项不为零。等式矛盾，没有实交点。",
  }[r.type];
  const last = {
    two:
      r.coefficients.variable === "x"
        ? "两根之差的绝对值是 √Δ/|A|。纵坐标差等于横坐标差乘 k，所以弦长为 √(1 + k²)√Δ/|A|。"
        : "两点横坐标相同，弦长等于纵坐标差的绝对值，即 √Δ/|A|。",
    touch: "切点只有一个。不能把两个相同的根当成两个不同的弦端点。",
    empty: "尝试平行移动这条直线，并对照下方的截距范围，检查何时能成弦。",
    linear: "这是降次后的一次交点。只有一个实交点的直线不一定是切线。",
    constant:
      "当前直线与一条渐近线重合。改变截距会得到一次交点，仍不能得到弦。",
  }[r.type];
  return [first, next, last];
}

export function readSection(state: ParabolaState) {
  const { shape: s, result: r, line: l } = state;
  const clues = features(state);
  const close = r?.type === "two" && pair(r.points[0]) === pair(r.points[1]);
  const digits = close ? 14 : 9;
  const precision = close
    ? "两交点极近，坐标近似值改用十四位有效数字。用正的弦长确认两点不同。"
    : "≈ 表示近似，最多保留九位有效数字。极近的点在图上可能重叠，交点个数按原始数据判断。";
  const common = {
    precision,
    ...clues,
    ...condition(state),
    ...directionRange(state),
  };
  const rows = (values: string[]) =>
    [
      "二次项 A",
      "一次项 B",
      "常数项 C",
      "交点 A",
      "交点 B",
      "根的和",
      "根的积",
      "中点 M",
      "弦长",
    ].map((k, i) => [k, values[i] ?? "不适用"] as const);
  if (!r || !l) {
    const reason =
      s.kind === "parabola"
        ? "p = 0 时焦点在准线上。等距条件只剩对称轴上的点，已经退化为直线。"
        : s.status === "swapped"
          ? "椭圆的 a 应是长半轴。当前 a < b，选定的焦点轴与半轴次序不符。"
          : "半轴为零会让分母为零，不能作为标准圆锥曲线参与联立。";
    return {
      ...common,
      status: s.status === "swapped" ? "参数无效" : "曲线退化",
      metric: "未联立",
      precision: "当前曲线未参与联立，暂不判断交点个数。",
      curve: "无有效标准式",
      linear: "请先调整曲线",
      elimination: "暂无联立式",
      basis: "不适用",
      rows: rows(["—", "—", "—"]),
      proof: [
        reason,
        "先检查焦准距 p 或两条半轴的长度。",
        "恢复有效参数后，再判断联立方程的次数。",
      ],
      exact: [reason],
    };
  }
  const { A, B, C, variable: x } = r.coefficients;
  const criterion =
    r.degree === 0
      ? "A = B = 0，C ≠ 0"
      : r.degree === 1
        ? "A = 0，B ≠ 0"
        : "Δ " +
          integer(r.delta) +
          (r.delta > 0n ? " > 0" : r.delta < 0n ? " < 0" : "");
  const full = polynomial(r.coefficients);
  const elimination =
    full.length <= 50
      ? full
      : r.degree === 2
        ? "A" + x + "² + B" + x + " + C = 0"
        : "B" + x + " + C = 0";
  const exact = [
    expression(s),
    generalLine(l),
    full,
    "A = " + num(A),
    "B = " + num(B),
    "C = " + num(C),
  ];
  if (r.delta !== null) exact.push("Δ = " + num(r.delta));
  if (r.sum && r.product)
    exact.push(
      x + "₁ + " + x + "₂ = " + ratio(r.sum),
      x + "₁" + x + "₂ = " + ratio(r.product),
    );
  if (r.exact)
    r.exact.forEach((p, i) =>
      exact.push(
        "点 " +
          (i === 0 ? "A" : "B") +
          " 为 (" +
          ratio(p.x) +
          ", " +
          ratio(p.y) +
          ")",
      ),
    );
  else if (r.type === "two")
    exact.push(
      x +
        "₁ = (−B − √Δ)/(2A)，" +
        x +
        "₂ = (−B + √Δ)/(2A)，另一坐标由直线一般式确定。",
    );
  if (r.chordSquared) exact.push("|AB|² = " + ratio(r.chordSquared));
  if (state.family?.threshold)
    exact.push(
      "成弦条件为 " +
        (state.family.squared ? "n²" : "n") +
        " " +
        state.family.operator +
        " " +
        ratio(state.family.threshold),
    );
  return {
    ...common,
    status: headlines[r.type],
    metric: r.chordSquared ? "|AB| " + length(r) : "无弦",
    curve: expression(s),
    linear: straight(l, state.automatic),
    elimination,
    basis: criterion,
    exact,
    proof: derivation(r),
    rows: rows([
      "A " + integer(A),
      "B " + integer(B),
      "C " + integer(C),
      point(r, 0, digits),
      close &&
      r.type === "two" &&
      pair(r.points[0], digits) === pair(r.points[1], digits)
        ? "从 A 沿直线向 " + x + " 增大的方向走 |AB|"
        : point(r, 1, digits),
      r.sum ? x + "₁ + " + x + "₂ " + scalar(r.sum) : "不适用",
      r.product ? x + "₁" + x + "₂ " + scalar(r.product) : "不适用",
      r.mid ? pair(r.mid, digits) : "无",
      length(r),
    ]),
  };
}
// Describe only the markers and gestures available in this exact state.
export function sectionHint(state: ParabolaState, canTurn: boolean) {
  const { shape, result: r, input } = state;
  if (!r)
    return shape.status === "swapped"
      ? "请调整半轴使 a ≥ b > 0。a = b 时曲线为圆。"
      : "长度为零时曲线退化。请把长度调为正数。";
  const place = {
    two: "交点 A、B。",
    touch: "切点 A。",
    linear: "一次交点 A。",
    constant: "无交点。",
    empty: "无交点。",
  }[r.type];
  const point = state.probe ? "拖 P 验证等距。" : "";
  const anchor = {
    focus: "拖 F 调 p。",
    free: "拖 N 调截距。",
    fixed: "拖 T 移定点。",
    midpoint: "拖 M 移中点。",
  }[input.mode];
  const direction = state.automatic
    ? "中点条件确定方向。"
    : !canTurn
      ? "请用控件转动直线。"
      : !state.line.slope
        ? "拖 K 离开竖直方向。"
        : "拖 K 转动直线。";
  return place + point + anchor + direction;
}
