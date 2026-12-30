import { perfectRoot, type Circle, type Line } from "../math/analytic.ts";
import type { LinesState } from "../math/lines.ts";
import type { Fraction, Vec } from "../math/vectors.ts";

type Row = [string, string];
const abs = (n: bigint) => (n < 0n ? -n : n);
export function decimal(n: bigint, places: number) {
  const s = abs(n)
    .toString()
    .padStart(places + 1, "0");
  const text = places ? s.slice(0, -places) + "." + s.slice(-places) : s;
  return (n < 0n ? "−" : "") + (places ? text.replace(/\.?0+$/, "") : text);
}
const ticks = (n: number) => BigInt(Math.round(n * 1e6));
const exact = (n: number) => decimal(ticks(n), 6);
const fractionText = ({ num, den }: Fraction) =>
  decimal(num, 0) + (den === 1n ? "" : "/" + den);
export function rounded(n: number, digits = 10) {
  const [value, exponent] = (
    n !== 0 && Math.abs(n) < 0.0001
      ? n.toExponential(digits - 1)
      : String(+n.toPrecision(digits))
  ).split("e");
  return (
    String(+value).replace("-", "−") +
    (exponent
      ? "×10" +
        Array.from(String(+exponent), (x) =>
          x === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+x],
        ).join("")
      : "")
  );
}
const approx = (n: number | null) =>
  n === null ? "—" : n === 0 ? "= 0" : "≈ " + rounded(n);
const pair = (p?: Vec | null, digits = 10) =>
  p ? "≈ (" + rounded(p.x, digits) + ", " + rounded(p.y, digits) + ")" : "—";
const shifted = (letter: string, n: number) =>
  n
    ? "(" + letter + (n < 0 ? " + " : " − ") + exact(Math.abs(n)) + ")"
    : letter;
const lhs = (n: number) =>
  n ? "y" + (n < 0 ? " + " : " − ") + exact(Math.abs(n)) : "y";
const sign = (n: bigint) => (n < 0n ? " − " : " + ");
function terms(base: string, parts: [bigint, string, number][]) {
  let result = base;
  for (const [n, letter, places] of parts) {
    if (!n) continue;
    const s = decimal(abs(n), places);
    result +=
      (result ? sign(n) : n < 0n ? "−" : "") +
      (s === "1" && letter ? "" : s) +
      letter;
  }
  return result + " = 0";
}
export const generalLine = ({ a, b, c }: Line) =>
  terms("", [
    [a, "x", 0],
    [b, "y", 0],
    [c, "", 0],
  ]);
export function standardCircle(c: Circle) {
  return (
    shifted("x", c.center.x) +
    "² + " +
    shifted("y", c.center.y) +
    "² = " +
    decimal(c.q, 12)
  );
}
function circleRows(c: Circle, name: string, letter: string): Row[] {
  const [x, y, k] = c.general;
  const point = name + "(" + exact(c.center.x) + ", " + exact(c.center.y) + ")";
  const root = perfectRoot(c.q);
  const radius =
    c.q < 0n
      ? "无实圆"
      : c.q === 0n
        ? "退化为一点"
        : letter +
          (root === null
            ? " ≈ " + rounded(c.radius!)
            : " = " + decimal(root, 6));
  return [
    [c.q > 0n ? "圆心与半径" : "配方与分类", point + "，" + radius],
    [name + (c.q > 0n ? " 标准式" : " 配方式"), standardCircle(c)],
    [
      name + " 一般式",
      terms("x² + y²", [
        [x, "x", 6],
        [y, "y", 6],
        [k, "", 12],
      ]),
    ],
  ];
}
const denominator = (s: string) =>
  s.includes("/") || s.startsWith("−") ? "(" + s + ")" : s;
function multiple(k: Fraction, x: string) {
  if (!k.num) return "0";
  const factor =
    k.den === 1n
      ? k.num === 1n
        ? ""
        : k.num === -1n
          ? "−"
          : String(k.num).replace("-", "−")
      : (k.num < 0n ? "−" : "") + "(" + abs(k.num) + "/" + k.den + ")";
  return factor + x;
}
function slopeForm(l: Line) {
  if (!l.slope) return "斜率不存在，改用 x = " + fractionText(l.xIntercept!);
  const b = l.yIntercept!;
  if (!l.slope.num) return "y = " + fractionText(b);
  return (
    "y = " +
    multiple(l.slope, "x") +
    (b.num ? sign(b.num) + fractionText(b).replace("−", "") : "")
  );
}
function inclination(l: Line) {
  return !l.b
    ? "= 90°"
    : !l.a
      ? "= 0°"
      : l.a === abs(l.b)
        ? "= " + (l.b < 0n ? 45 : 135) + "°"
        : "≈ " + rounded(l.angle) + "°";
}
function direction(l: Line) {
  return (
    (l.slope ? "k = " + fractionText(l.slope) : "斜率不存在") +
    "，α " +
    inclination(l)
  );
}
function lineRows(l: Line | null, a: Vec, b: Vec): Row[] {
  const names = [
    "斜率与倾角",
    "点斜式",
    "斜截式",
    "两点式",
    "截距式",
    "一般式",
  ];
  if (!l) return names.map((name) => [name, "A、B 重合，直线不唯一"]);
  const dx = ticks(b.x) - ticks(a.x),
    dy = ticks(b.y) - ticks(a.y);
  const toRatio = (letter: string, x: number, u: bigint) =>
    shifted(letter, x) + "/" + denominator(decimal(u, 6));
  const both =
    dx && dy
      ? toRatio("y", a.y, dy) + " = " + toRatio("x", a.x, dx)
      : (dx ? "纵坐标相同" : "横坐标相同") + "，分母为零";
  const intercept = !(l.xIntercept && l.yIntercept)
    ? "没有两个唯一的轴截距"
    : !l.c
      ? "过原点，截距不能作分母"
      : "x/" +
        denominator(fractionText(l.xIntercept)) +
        " + y/" +
        denominator(fractionText(l.yIntercept)) +
        " = 1";
  return [
    [names[0], direction(l)],
    [
      names[1],
      l.slope
        ? lhs(a.y) + " = " + multiple(l.slope, shifted("x", a.x))
        : slopeForm(l),
    ],
    [names[2], slopeForm(l)],
    [names[3], both],
    [names[4], intercept],
    [names[5], generalLine(l)],
  ];
}
function tangentEquation(t?: {
  normal: Vec;
  through: Vec;
  exact: Line | null;
}) {
  if (!t) return "无此切线";
  if (t.exact) return generalLine(t.exact);
  return (
    lhs(t.through.y) +
    " ≈ " +
    rounded(-t.normal.x / t.normal.y) +
    shifted("x", t.through.x)
  );
}

const statusText = {
  invalid: "两点重合，直线不唯一",
  intersect: "相交 · 1 个交点",
  perpendicular: "垂直 · 1 个交点",
  parallel: "平行 · 无交点",
  coincident: "重合 · 无穷多个公共点",
  pointOn: "退化为点 · 1 个公共点",
  pointOff: "退化为点 · 无公共点",
  empty: "无实圆 · 无公共点",
  tangent: "相切 · 1 个切点",
  secant: "相交 · 2 个交点",
  separate: "相离 · 无交点",
  contained: "内含 · 无交点",
  internal: "内切 · 1 个切点",
  external: "外切 · 1 个切点",
  concentric: "同心不等圆 · 无交点",
  point: "退化为点 · 无圆的切线",
  inside: "圆内 · 无切线",
  on: "圆上 · 1 条切线",
  outside: "圆外 · 2 条切线",
};

const pointError =
  "配方右端为零，两项平方只能同为零。因此方程仅表示中心这一点。";
const emptyError =
  "配方右端为负，左边是两个平方的和，不可能为负，因此没有实数解。";
const lineError = "先检查直线的两点。两点重合时，过这个点的直线有无穷多条。";
const distanceFormula =
  "将 AB 写成 ax + by + c = 0。中心到直线的距离 d = |ax₀ + by₀ + c|/√(a² + b²)。";
const compare = {
  separate: ["d > r + s", "圆心距大于两半径之和，两圆外离。"],
  contained: [
    "0 < d < |r − s|",
    "圆心距小于半径差的绝对值，一个圆在另一个圆内，圆周没有公共点。",
  ],
  internal: [
    "d = |r − s| > 0",
    "圆心距等于非零的半径差绝对值，内切，切点在两圆心连线上。",
  ],
  external: ["d = r + s", "圆心距等于半径之和，外切，切点位于两个圆心之间。"],
  secant: [
    "|r − s| < d < r + s",
    "圆心距介于两半径差的绝对值与半径和之间，两圆相交。",
  ],
  coincident: [
    "d = 0，r = s",
    "圆心和半径都相同，两圆重合，圆周上的每一个点都是公共点。",
  ],
  concentric: [
    "d = 0，r ≠ s",
    "两圆同心，半径不同。同一个点不可能到同一圆心有两个不同距离。",
  ],
};

export function readLines(s: LinesState) {
  const { l, k, c, d, result } = s;
  let status = statusText[result.kind];
  const points = result.points;
  let formulas: Row[],
    proof: string[],
    metric: string,
    foot: Vec | null = null;
  let distance: string, measure: string;
  if (s.mode === "lines") {
    const { kind } = s.result;
    formulas = [
      ...lineRows(l, s.a, s.b),
      ["MN 方向", k ? direction(k) : "M、N 重合"],
      ["MN 一般式", k ? generalLine(k) : "直线不唯一"],
      ["MN 斜截式", k ? slopeForm(k) : "直线不唯一"],
    ];
    foot = s.projection?.foot ?? null;
    distance = "M 到 AB " + approx(s.projection?.distance ?? null);
    measure = "两线距离 " + approx(s.result.distance);
    metric = l ? "AB 倾斜角 α " + inclination(l) : distance;
    proof =
      kind === "invalid"
        ? [
            lineError,
            !l ? "先将 A、B 分开。" : "先将 M、N 分开。",
            "两条直线均已确定才能比较位置。",
          ]
        : [
            "取一般式中 x、y 的系数，得到法向量 (a₁, b₁)、(a₂, b₂)。",
            kind === "coincident" || kind === "parallel"
              ? "a₁b₂ − a₂b₁ = 0，两法向量成比例。再把 M 代入 AB 的方程。"
              : "a₁b₂ − a₂b₁ ≠ 0，可以消元求出唯一交点 X。",
            {
              parallel:
                "M 不在 AB 上，两线平行。任取 MN 上一点到 AB 的距离即两线距离。",
              coincident:
                "M 满足 AB 的方程，两线有公共点且方向相同，所以重合。",
              perpendicular: "a₁a₂ + b₁b₂ = 0，两法向量垂直，故两直线垂直。",
              intersect: "a₁a₂ + b₁b₂ ≠ 0，两法向量不垂直，两直线斜交。",
            }[kind],
          ];
  } else if (s.mode === "lineCircle") {
    const { kind, chord } = s.result;
    foot = s.result.foot;
    formulas = [...lineRows(l, s.a, s.b), ...circleRows(c, "C", "r")];
    distance = "C 到 AB " + approx(s.result.distance);
    measure = "弦长 " + approx(chord);
    metric = chord !== null ? measure : distance;
    const first = "配方得到右端 " + decimal(c.q, 12) + "。";
    if (kind === "invalid")
      proof = [
        lineError,
        "请移动 A 或 B，让两点分开。",
        first +
          (c.q > 0n
            ? "大于零，存在实圆。"
            : c.q < 0n
              ? "小于零，无实圆。"
              : "等于零，只有一个实点。"),
      ];
    else if (kind === "empty")
      proof = [first, emptyError, "没有圆周，不能比较半径与距离。"];
    else if (kind === "pointOn" || kind === "pointOff")
      proof = [
        pointError,
        "代入中心坐标，检查它是否满足 AB 的方程。",
        kind === "pointOn"
          ? "中心在直线上。仅有这个公共点，不能称为相切。"
          : "中心不在直线上，没有公共点。",
      ];
    else
      proof = [
        first + "因此半径 r 是它的正平方根。",
        distanceFormula,
        kind === "secant"
          ? "d < r。垂足 H 平分弦 XY，勾股定理给出 XY = 2√(r² − d²)。"
          : kind === "tangent"
            ? "d = r，垂足就是唯一切点 X。切点处的半径垂直于 AB。"
            : "d > r，直线上每一点到 C 的距离都超过 r，故相离。",
      ];
  } else if (s.mode === "circles") {
    const { kind, axis, chord } = s.result;
    // At tangency the radical axis still has a foot, but XY is not a chord.
    foot = kind === "secant" ? s.result.foot : null;
    if (kind === "separate") status = "外离 · 无交点";
    const valid = kind in compare;
    const rule = valid ? compare[kind as keyof typeof compare] : null;
    distance =
      (valid ? "圆心距" : "配方中心距") + " " + approx(s.result.distance);
    measure = "公共弦长 " + approx(chord);
    metric = chord !== null ? measure : distance;
    formulas = [
      ...circleRows(c, "C", "r"),
      ...circleRows(d, "D", "s"),
      ["中心距离", distance],
      ["比较依据", rule?.[0] ?? "须先有两个实圆"],
      [
        kind === "secant" ? "公共弦所在直线" : "切点处公切线",
        axis ? generalLine(axis) : "不适用",
      ],
    ];
    if (rule)
      proof = [
        "两圆半径为 r、s。中心距离 d = √[(xᴅ − xᴄ)² + (yᴅ − yᴄ)²]。",
        rule[1],
        kind === "secant"
          ? "两式相减消去平方项，得到公共弦所在直线。联立任一圆方程，求两端点和弦长。"
          : axis
            ? "两方程相减得切点处公切线。垂直于它的连心线经过切点。"
            : "没有两个不同的孤立交点，不能确定一条公共弦。",
      ];
    else
      proof = [
        "先将两式配方。只有两个右端都大于零时，才讨论两个实圆的位置。",
        kind === "empty" ? emptyError : pointError,
        kind === "empty"
          ? "至少有一个方程无实点，两式没有公共解。"
          : kind === "pointOn"
            ? "将退化点代入另一个方程，等式成立。它是唯一公共点。"
            : "将退化点代入另一个方程，等式不成立，没有公共点。",
      ];
  } else {
    const { kind, d2, lines, contact, length } = s.result;
    if (kind === "empty") status = "无实圆 · 无切线";
    const gap = d2 - c.q;
    distance = "AC " + approx(s.result.distance);
    measure = kind === "on" ? "A 就是切点" : "切线段长 " + approx(length);
    metric = kind === "outside" ? measure : distance;
    formulas = [
      ...circleRows(c, "C", "r"),
      ["给定点", "A(" + exact(s.a.x) + ", " + exact(s.a.y) + ")"],
      ["距离平方", "AC² = " + decimal(d2, 12)],
      ["比较", c.q > 0n ? "AC² − r² = " + decimal(gap, 12) : "须先有实圆"],
      ["切点约束", contact ? generalLine(contact) : "无切点"],
      ["过 X 的切线", tangentEquation(lines[0])],
      ["过 Y 的切线", tangentEquation(lines[1])],
    ];
    if (kind === "empty" || kind === "point")
      proof = [
        kind === "empty" ? emptyError : pointError,
        "过点作圆的切线，要求圆有正半径。",
        "按半径平方调节配方右端，使它大于零。",
      ];
    else if (kind === "inside")
      proof = [
        "A 在圆内，因为 AC² < r²。",
        "过 A 的任何直线到 C 的距离都不超过 AC，因而小于 r。",
        "这些直线都与圆相交于两点，所以不存在切线。",
      ];
    else
      proof = [
        kind === "on"
          ? "AC² = r²，A 在圆周上，切点就是 A。"
          : "AC² > r²，A 在圆外。设切点 T，用勾股定理得 AT² = AC² − r²。",
        kind === "on"
          ? "半径 CA 是切线的法向量。将 A 的坐标代入一般式，确定常数项。"
          : "因 CT ⟂ AT，有 CT·CA = |CT|² = r²。把这个约束与圆方程联立求出 X、Y。",
        kind === "on"
          ? "过 A 且垂直于 CA 的直线只有一条，故切线唯一。"
          : "对每个切点 T，以 CT 为法向量，过 A 作直线。用一般式可保留竖直切线。",
      ];
  }
  // Keep the familiar short readings unless they make two distinct points
  // look identical. The algebraic intersection count never depends on text.
  let digits = 10;
  while (
    points[1] &&
    digits < 14 &&
    pair(points[0], digits) === pair(points[1], digits)
  )
    digits++;
  return {
    status,
    metric,
    distance,
    measure,
    x: pair(points[0], digits),
    y: pair(points[1], digits),
    foot: pair(foot),
    formulas,
    proof,
  };
}
