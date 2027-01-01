import type { V3 } from "../math/space.ts";
import type {
  Integer3,
  Operation3,
  SpaceAngle,
  SpatialMode,
  SpatialState,
} from "../math/spatial.ts";

const signed = (s: string) => s.replace(/-/g, "−");
// Render products straight from the decimal grid. A 10⁻¹² dot product
// must not disappear, even if the displayed angle is almost a right angle.
function decimal(n: bigint, digits: number) {
  const raw = (n < 0n ? -n : n).toString().padStart(digits + 1, "0");
  const tail = digits ? raw.slice(-digits).replace(/0+$/, "") : "";
  return (
    (n < 0n ? "−" : "") +
    (digits ? raw.slice(0, -digits) : raw) +
    (tail ? "." + tail : "")
  );
}
export function short(n: number) {
  const v = Number(n.toPrecision(7));
  if (v === 0 || (Math.abs(v) >= 0.0001 && Math.abs(v) < 1e7))
    return signed(String(v));
  const [m, e] = v.toExponential().split("e");
  return (
    signed(m) +
    "×10" +
    Array.from(String(Number(e)), (c) =>
      c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)],
    ).join("")
  );
}
const tuple = (numbers: string[]) => "(" + numbers.join(", ") + ")";
const exact = (v: Integer3, digits = 6) =>
  tuple(v.map((n) => decimal(n, digits)));
const approx = (v: V3) => "≈ " + tuple(v.map(short));
const coordinate = (v: V3) => tuple(v.map((n) => signed(String(n))));
const distance = (n: number) => (n === 0 ? "= 0" : "≈ " + short(n));
export function probeText(s: SpatialState) {
  return s.exact.uSquared
    ? "T = A + λu " + approx(s.probe)
    : "A 与 B 重合，u 为零向量，T 始终在 A 处。";
}
export function angleText(a: SpaceAngle | null) {
  if (!a) return "无定义";
  switch (a.kind) {
    case "same":
      return "0°";
    case "right":
      return "90°";
    case "opposite":
      return "180°";
  }
  const value = Number(a.degrees.toPrecision(7));
  if (value === 90) return a.kind === "acute" ? "略小于 90°" : "略大于 90°";
  if (value === 180) return "略小于 180°";
  if (value === 0) return "略大于 0°";
  return "≈ " + short(value) + "°";
}

type Entry = [string, string];
interface Lesson3 {
  result: string;
  detail: string;
  rows: Entry[];
}

const uName = "u = B − A";
const vName = "v = C − A";
const wName = "w = Q − P";
const planeA = "A、B、C 共线或重合，无法确定平面 α。";
const planeB = "P、Q、R 共线或重合，无法确定平面 β。";
const invalidLine = "A 与 B 重合，无法确定直线 AB。";
const invalidW = "P 与 Q 重合，无法确定直线 PQ。";
const normalA = (s: SpatialState): Entry => [
  "平面 α 的法向量",
  s.exact.n ? "n 同时垂直 AB、AC。取 n = " + exact(s.exact.n, 0) : planeA,
];
function direction(s: SpatialState): Entry {
  return [uName, exact(s.exact.u)];
}

function vectors(s: SpatialState, op: Operation3): Lesson3 {
  const { exact: t, vectors: v } = s;
  let choice: Entry;
  let value: string;
  switch (op) {
    case "add":
      value = "u + v = " + coordinate(v.sum);
      choice = [
        "向量相加",
        "u + v = " + coordinate(v.sum) + "，从 A 出发到 D。",
      ];
      break;
    case "subtract":
      value = "u − v = " + coordinate(v.difference);
      choice = [
        "向量相减",
        "u − v = " + coordinate(v.difference) + "，等于从 C 到 B 的向量。",
      ];
      break;
    case "scale":
      value = "λu = " + exact(t.multiple, 12);
      if (value.length > 44) value = "λu " + approx(v.multiple);
      choice = [
        "数乘 λu",
        "λu = " + exact(t.multiple, 12) + "。三个分量都乘 λ。",
      ];
      break;
    case "dot":
      value = "u·v = " + decimal(t.dot, 12);
      choice = [
        "沿 u 的标量投影",
        v.footV
          ? "(v·u)/|u| " +
            distance(v.dot / v.lengthU) +
            "。H 为 C 在 AB 上的垂足。"
          : "u 为零向量，不能指定投影方向。",
      ];
      break;
  }
  const direction = !v.angle
    ? "有零向量，夹角无定义"
    : v.perpendicular
      ? "u ⟂ v"
      : v.collinear
        ? v.angle.kind === "same"
          ? "u、v 同向"
          : "u、v 反向"
        : v.angle.kind === "acute"
          ? "u、v 成锐角"
          : "u、v 成钝角";
  return {
    result: direction + (v.angle ? "　" + angleText(v.angle) : ""),
    detail: value,
    rows: [
      [uName, exact(t.u) + "，|u| " + distance(v.lengthU)],
      [vName, exact(t.v) + "，|v| " + distance(v.lengthV)],
      choice,
      [
        "对应分量相乘再相加",
        "u·v = u₁v₁ + u₂v₂ + u₃v₃ = " + decimal(t.dot, 12),
      ],
      [
        "长度来自空间勾股定理",
        "|u|² = " +
          decimal(t.uSquared, 12) +
          "，|v|² = " +
          decimal(t.vSquared, 12),
      ],
      [
        "向量夹角 θ ∈ [0°,180°]",
        v.angle
          ? "cos θ = (u·v)/(|u||v|)，θ " + angleText(v.angle)
          : "有一个模为 0，不能除以两个模的乘积。",
      ],
    ],
  };
}

function lines(s: SpatialState): Lesson3 {
  const { lines: l, exact: t } = s;
  const relation = {
    invalid: "不能确定两条直线",
    coincident: "AB 与 PQ 重合",
    parallel: "AB ∥ PQ",
    intersect: "AB 与 PQ 相交",
    skew: "AB 与 PQ 异面",
  }[l.relation];
  const why =
    l.relation === "invalid"
      ? !t.uSquared
        ? invalidLine
        : invalidW
      : l.relation === "coincident"
        ? "u、w 共线，P 也在 AB 上。两条直线重合。"
        : l.relation === "parallel"
          ? "u、w 共线，但 P 不在 AB 上。两直线平行。"
          : l.relation === "skew"
            ? "u、w 不共线。AP 向量与公共垂向量的数量积非零，排除共面。"
            : "u、w 不共线。AP 向量与公共垂向量的数量积为 0，两线共面且相交。";
  const witness = l.common
    ? "取同时垂直于 u 和 w 的向量 r = " + exact(l.common, 0)
    : "先查方向是否确定，再查方向共线时 P 是否在 AB 上。";
  const step = l.offset !== null ? "(P − A)·r = " + decimal(l.offset, 6) : why;
  return {
    result: relation + (l.perpendicular ? "且垂直" : ""),
    detail: "直线夹角 " + angleText(l.angle),
    rows: [
      direction(s),
      [wName, exact(t.w)],
      ["检查位置", witness],
      ["共面条件", step],
      [
        "位置结论",
        l.intersection
          ? "相交于 I " + approx(l.intersection)
          : l.common
            ? why
            : "两方向的数量积 u·w = " + decimal(t.lineDot, 12),
      ],
      [
        "比较两种角",
        l.angle
          ? "方向向量夹角 " +
            angleText(l.directed) +
            "。直线取较小角 " +
            angleText(l.angle)
          : "缺少非零方向，不能求角或判垂直。",
      ],
    ],
  };
}

function checkDirections(
  product: "w·n" | "n·m",
  dot: bigint,
  collinear: boolean,
) {
  const comparison = collinear
    ? "对应分量成比例，两向量共线。"
    : "对应分量不成比例，两向量不共线。";
  // Only w carries the six-decimal coordinate scale. Both normals are integers.
  const value = decimal(dot, product === "w·n" ? 6 : 0);
  const perpendicular = dot === 0n ? "二者垂直。" : "二者不垂直。";
  return comparison + product + " = " + value + "，" + perpendicular;
}

function linePlane(s: SpatialState): Lesson3 {
  const { linePlane: l, exact: t } = s;
  const relation = {
    invalid: "不能确定线面关系",
    contained: "直线 PQ 在 α 内",
    parallel: "PQ ∥ α",
    intersect: "PQ 斜交于 α",
    perpendicular: "PQ ⟂ α",
  }[l.relation];
  const projection = l.projection
    ? l.relation === "perpendicular"
      ? "K 与 L 重合，射影为点。线面角按定义取 90°。"
      : "K、L 是 P、Q 的垂足。L − K " + approx(l.projection)
    : "先确定平面 ABC 和直线 PQ，再判断射影。";
  return {
    result: relation,
    detail: "线面角 " + angleText(l.angle),
    rows: [
      [wName, exact(t.w)],
      normalA(s),
      [
        "检查方向",
        l.dot === null
          ? !t.n
            ? planeA
            : invalidW
          : checkDirections("w·n", l.dot, l.relation === "perpendicular"),
      ],
      [
        "检查公共点",
        l.intersection
          ? "代入 P + t w，交点 I " + approx(l.intersection)
          : l.angle
            ? "(P − A)·n = " +
              decimal(t.offset!, 6) +
              (t.offset === 0n ? "，PQ 在面内。" : "，PQ 在面外。")
            : "直线或平面尚未确定。",
      ],
      ["正射影", projection],
      [
        "线面角 θ ∈ [0°,90°]",
        l.angle
          ? "sin θ = |w·n|/(|w||n|)，θ " + angleText(l.angle)
          : "需要非零方向向量和非零法向量。",
      ],
    ],
  };
}

function planes(s: SpatialState): Lesson3 {
  const { planes: p, exact: t } = s;
  const relation = {
    invalid: "不能确定两平面",
    coincident: "α 与 β 重合",
    parallel: "α ∥ β",
    intersect: "α 与 β 斜交",
    perpendicular: "α ⟂ β",
  }[p.relation];
  const parallel = p.relation === "parallel" || p.relation === "coincident";
  return {
    result: relation,
    detail: "两平面小夹角 " + angleText(p.angle),
    rows: [
      normalA(s),
      [
        "平面 β 的法向量",
        t.m ? "m 同时垂直 PQ、PR。取 m = " + exact(t.m, 0) : planeB,
      ],
      [
        "检验法向量",
        p.dot === null
          ? "任意非零倍数仍是法向量。三点共线时无法确定平面。"
          : checkDirections("n·m", p.dot, parallel),
      ],
      [
        "检查位置",
        !p.angle
          ? "先移动点，使每组三点不共线。"
          : parallel
            ? "(P − A)·n = " +
              decimal(t.offset!, 6) +
              (t.offset === 0n ? "，两面重合。" : "，两面平行。")
            : p.dot === 0n
              ? "法向量垂直，两平面垂直。"
              : "法向量既不共线也不垂直，两面斜交。",
      ],
      [
        "法向量夹角",
        p.angle
          ? "n 与 m 的夹角 " +
            angleText(p.normalAngle) +
            "。改变一个法向量的方向会得到补角。"
          : "先各取一个非零法向量。",
      ],
      [
        "小夹角 θ ∈ [0°,90°]",
        p.angle
          ? "cos θ = |n·m|/(|n||m|)，θ " + angleText(p.angle)
          : "无法确定两个平面，夹角无定义。",
      ],
    ],
  };
}

function dihedral(s: SpatialState): Lesson3 {
  const { dihedral: d } = s;
  return {
    result: d.angle ? "二面角 " + angleText(d.angle) : "无法确定二面角",
    detail: "两平面小夹角 " + angleText(d.planeAngle),
    rows: [
      [
        "定棱 AB",
        s.exact.uSquared
          ? "取棱的方向 u = " + exact(s.exact.u) + "，M 为 AB 中点。"
          : invalidLine,
      ],
      [
        "过 M 作垂直于棱的截面",
        "从 v = C − A 和 P − A 中分别减去沿 u 的投影，留下指向 C、P 所在半面的分量。",
      ],
      [
        "指向 C 侧的射线",
        d.armC ? "s = v − [(v·u)/|u|²]u " + approx(d.armC) : planeA,
      ],
      [
        "指向 P 侧的射线",
        d.armP
          ? "令 p = P − A，t = p − [(p·u)/|u|²]u " + approx(d.armP)
          : "A、B、P 共线或重合，无法确定 P 侧半平面。",
      ],
      [
        "二面角 C−AB−P",
        d.angle
          ? "cos θ = (s·t)/(|s||t|)，θ " + angleText(d.angle)
          : "不能同时确定两条射线，夹角无定义。",
      ],
      [
        "区别两平面的小夹角",
        d.planeAngle
          ? "比较 θ 与 180° − θ，较小的角为 " +
            angleText(d.planeAngle) +
            "。指定半平面时不得换向。"
          : "应使 A、B 不重合，且 C、P 都不在棱 AB 上。",
      ],
    ],
  };
}

function distances(s: SpatialState): Lesson3 {
  const {
    distances: { line: H, plane: K },
    exact: t,
  } = s;
  return {
    result: H ? "点线距离 " + distance(H.distance) : "不能确定直线 AB",
    detail: K ? "点面距离 " + distance(K.distance) : "不能确定平面 α",
    rows: [
      [uName, H ? "u = " + exact(t.u) + "，H = A + t u。" : invalidLine],
      [
        "令 (P − H)·u = 0",
        H
          ? "t = [(P − A)·u]/|u|² " +
            distance(H.ratio) +
            (H.outside ? "，H 在延长线上。" : "，H 在线段上。")
          : "A 与 B 重合，分母为 0。",
      ],
      [
        "点到直线",
        H
          ? "垂足 H " + approx(H.foot) + "，PH " + distance(H.distance)
          : "无法确定垂足 H。",
      ],
      normalA(s),
      [
        "沿法向量找到垂足",
        K
          ? "K = P − [(P − A)·n/|n|²]n " + approx(K.foot)
          : "平面未确定，无法求垂足 K。",
      ],
      [
        "点到平面",
        K
          ? "PK = |(P − A)·n|/|n| " + distance(K.distance)
          : "应先找到平面内两个不共线的向量。",
      ],
    ],
  };
}

export function spatialLesson(
  s: SpatialState,
  mode: SpatialMode,
  op: Operation3,
): Lesson3 {
  switch (mode) {
    case "vectors":
      return vectors(s, op);
    case "lines":
      return lines(s);
    case "linePlane":
      return linePlane(s);
    case "planes":
      return planes(s);
    case "dihedral":
      return dihedral(s);
    case "distance":
      return distances(s);
  }
}
