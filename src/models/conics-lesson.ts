import { perfectRoot, micro } from "../math/analytic.ts";
import type { ConicState } from "../math/conics.ts";
import { fraction } from "../math/vectors.ts";
import { decimal, rounded } from "./lines-lesson.ts";

const ticks = (n: number) => BigInt(Math.round(n * 1e6));
const rational = (n: bigint, d: bigint) => {
  const r = fraction(n, d);
  return String(r.num) + (r.den === 1n ? "" : "/" + r.den);
};
const invalid = {
  swapped: [
    "a < b，长短半轴次序有误",
    "选定焦点方向后，a 应是沿它的长半轴，椭圆要求 a > b > 0。",
    "当前 a² − b² < 0，无法求出实数半焦距。不能把负数开平方。",
    "可调大 a，或互换 a、b 并切换焦点轴。若其中一项为零，还需先使它大于零。",
  ],
  origin: [
    "两段距离和为零 · 仅原点",
    "a = b = 0，按焦点关系取 c = 0，两焦点都在原点。",
    "若距离和 2OP = 0，则 OP = 0，只有原点满足。",
    "这个点来自距离定义。两个半轴都不能作分母，请调大 a、b。",
  ],
  undetermined: [
    "两焦点重合 · 等距轨迹为全平面",
    "a = b = 0，按焦点关系取 c = 0，两个焦点重合在原点。",
    "任何 P 到同一点的两个距离相同，距离差都为零。全平面都满足等距条件。",
    "没有确定的双曲线，也没有可选分支。请把两个半轴都设为正数。",
  ],
  segment: [
    "b = 0 · 两焦点间的线段",
    "此时 c = a > 0，距离和条件是 PF₁ + PF₂ = F₁F₂。",
    "两段距离的和要等于焦距，P 必须在两焦点之间，或与其中一个焦点重合。",
    "距离定义给出包含两端点的线段。标准式不能除以 b² = 0。",
  ],
  rays: [
    "b = 0 · 两条射线",
    "此时 c = a > 0，距离差的绝对值等于 F₁F₂。",
    "距离中较长的一段，恰好等于较短的一段加焦距。这要求 P 位于连心线段的延长线或端点上。",
    "图示两条含端点的射线。它们满足距离定义，不能代入分母为零的标准式。",
  ],
  bisector: [
    "a = 0 · 垂直平分线",
    "此时 c = b > 0，两个焦点仍不同，但两段距离之差必须为零。",
    "PF₁ = PF₂ 表示 P 在两焦点的垂直平分线上。反过来，这条线上的点到两焦点都等距。",
    "等距轨迹是一条直线。标准式不能除以 a² = 0。",
  ],
} as const;
export function readConic({ shape: s, point: p, branch }: ConicState) {
  const horizontal = s.axis === "x",
    ellipse = s.kind === "ellipse";
  const u = s.axis,
    w = horizontal ? "y" : "x";
  const a = ticks(s.a),
    b = ticks(s.b);
  const A = decimal(a, 6),
    B = decimal(b, 6);
  const twoA = decimal(2n * a, 6),
    twoB = decimal(2n * b, 6);
  const circle = s.status === "circle";
  const axis1 = circle ? "横纵等长" : ellipse ? "长轴" : "实轴";
  const axis2 = circle ? "另一条直径" : ellipse ? "短轴" : "虚轴";
  const names = [
    axis1,
    axis2,
    "焦点坐标",
    "焦距",
    "离心率",
    "准线",
    "渐近线",
    "坐标生成",
    "动点坐标",
    "准线垂足",
    "准线验证",
    "三角形面积",
    "三角形周长",
    "焦点夹角",
  ];
  const rows = (values: string[]) =>
    names.map((key, i) => [key, values[i] ?? "不适用"] as const);
  if (!s.usable || !p) {
    const [status, ...proof] = invalid[s.status as keyof typeof invalid];
    return {
      status,
      proof,
      equation: "当前参数不适用标准式",
      relation: proof[0],
      invariant: "请按距离定义判断",
      eShort: "e 暂不计算",
      d1: "PF₁ —",
      d2: "PF₂ —",
      formulas: rows([]),
    };
  }
  const root = perfectRoot(s.c2);
  const exactRoot = root !== null;
  const e = exactRoot ? rational(root, a) : rounded(s.e);
  const nearOne = !exactRoot && e === "1";
  const side = ellipse ? "e < 1" : "e > 1";
  const eText = nearOne
    ? side + "，" + (ellipse ? "1 − e" : "e − 1") + " ≈ " + rounded(s.gapToOne)
    : "e " + (exactRoot ? "= " : "≈ ") + e;
  const eShort = circle ? "e = 0" : nearOne ? side : "e ≈ " + rounded(s.e, 7);
  const axisName = (letter: string, r: string) =>
    letter === "x" ? "(±" + r + ", 0)" : "(0, ±" + r + ")";
  const focalPoint = circle
    ? "F₁、F₂ 均为 (0, 0)"
    : (exactRoot ? "" : "约为 ") +
      axisName(u, exactRoot ? decimal(root, 6) : rounded(s.c));
  const directrix =
    s.directrix === null
      ? "没有有限准线"
      : u +
        (exactRoot
          ? " = ±" + rational(s.a2, root * micro)
          : " ≈ ±" + rounded(s.directrix));
  const generated = ellipse
    ? u + " = " + A + " cos θ，" + w + " = " + B + " sin θ"
    : u +
      " = " +
      (branch < 0 ? "−" : "") +
      A +
      "√(1 + t²)，" +
      w +
      " = " +
      B +
      "t";
  const slope = horizontal ? rational(b, a) : rational(a, b);
  const asymptote = ellipse
    ? "无渐近线"
    : "y = ±" + (slope === "1" ? "" : "(" + slope + ")") + "x";
  const foot = p.foot
    ? "H ≈ (" + rounded(p.foot.x) + ", " + rounded(p.foot.y) + ")"
    : "没有有限准线";
  const focus = p.side > 0 ? "PF₂" : "PF₁";
  const ratio =
    p.directrixDistance === null
      ? "c = 0，不能计算"
      : focus + "/PH = e，PH ≈ " + rounded(p.directrixDistance);
  const { triangle: t } = p;
  const area = "S = c|" + w + "| " + (t ? "≈ " + rounded(t.area) : "= 0");
  const degenerate = circle
    ? "焦点重合，无法成三角形"
    : "三点共线，无法成三角形";
  const angle = t
    ? rounded(t.angle) === "180"
      ? "∠F₁PF₂ 接近且小于 180°"
      : "∠F₁PF₂ ≈ " + rounded(t.angle) + "°"
    : degenerate;
  const relation =
    "c² = a² " + (ellipse ? "−" : "+") + " b² = " + decimal(s.c2, 12);
  const position = horizontal
    ? branch === 1
      ? "右支"
      : "左支"
    : branch === 1
      ? "上支"
      : "下支";
  const branchDifference = branch > 0 ? "PF₁ − PF₂" : "PF₂ − PF₁";
  const equation =
    u +
    "²/" +
    decimal(s.a2, 12) +
    (ellipse ? " + " : " − ") +
    w +
    "²/" +
    decimal(s.b2, 12) +
    " = 1";
  return {
    status: circle
      ? "a = b · 圆的情形"
      : ellipse
        ? "椭圆 · 0 < e < 1"
        : "双曲线" + position + " · e > 1",
    equation,
    relation,
    invariant: (ellipse ? "PF₁ + PF₂" : "|PF₁ − PF₂|") + " = " + twoA,
    d1: "PF₁ ≈ " + rounded(p.d1, 8),
    d2: "PF₂ ≈ " + rounded(p.d2, 8),
    eShort: eShort === "e ≈ 1" ? side : eShort,
    formulas: rows([
      "2a = " + twoA + "，" + axisName(u, A),
      "2b = " + twoB + "，" + axisName(w, B),
      focalPoint,
      "2c " +
        (exactRoot
          ? "= " + decimal(2n * root, 6)
          : "≈ " + rounded(s.focalLength)),
      eText,
      directrix,
      asymptote,
      generated,
      "P ≈ (" + rounded(p.p.x) + ", " + rounded(p.p.y) + ")",
      foot,
      ratio,
      area,
      t ? "周长 ≈ " + rounded(t.perimeter) : degenerate,
      angle,
    ]),
    proof: circle
      ? [
          "两条半轴相等，标准方程化为 x² + y² = " +
            decimal(s.a2, 12) +
            "，这是半径为 " +
            A +
            " 的圆。",
          "两个焦点重合在中心。两段距离都等于半径，所以 PF₁ + PF₂ = " +
            twoA +
            "。",
          "此时 c = 0，e = 0。准线公式含分母 c，没有有限的准线。",
        ]
      : [
          ellipse
            ? "a > b > 0，" +
              u +
              " 轴是长轴所在直线。令短轴端点为 P，两段距离都是 a，勾股定理给出 c² = a² − b²。"
            : "标准式中 " +
              u +
              "² 项为正，实轴沿 " +
              u +
              " 轴。由 b² = c² − a²，求出 c² = a² + b²。",
          ellipse
            ? "由距离平方差与标准式，PF₁ = a + c" +
              u +
              "/a，PF₂ = a − c" +
              u +
              "/a。相加后变量项抵消，和为 " +
              twoA +
              "。"
            : position +
              "的 " +
              u +
              (branch > 0 ? " > 0" : " < 0") +
              "，" +
              (branch > 0 ? "F₂" : "F₁") +
              " 更近。两段距离为 c|" +
              u +
              "|/a ± a，因此 " +
              branchDifference +
              " = " +
              twoA +
              "。",
          "取与 " +
            focus +
            " 配对的准线 " +
            u +
            " = " +
            (p.side < 0 ? "−" : "") +
            "a²/c，垂足为 H。距离公式给出 " +
            focus +
            " = (c/a)PH，且 PH > 0。",
        ],
  };
}
