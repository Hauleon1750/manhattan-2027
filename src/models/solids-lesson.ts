import {
  radiusDifference,
  spherePartner,
  type Solid,
  type SphereRelation,
} from "../math/solids.ts";

const powers = "⁰¹²³⁴⁵⁶⁷⁸⁹";
function short(n: number) {
  const rounded = Number(n.toPrecision(8));
  if (rounded === 0 || (Math.abs(rounded) >= 0.001 && Math.abs(rounded) < 1e8))
    return String(rounded);
  const [m, e] = rounded.toExponential().split("e");
  return (
    m +
    "×10" +
    Array.from(String(Number(e)), (s) =>
      s === "-" ? "⁻" : powers[Number(s)],
    ).join("")
  );
}
export const reading = (n: number) => "≈ " + short(n);

// Only print '=' when exact arithmetic proves that every digit fits.
// π or a radical, a recurring decimal, or a longer result keeps '≈'.
function metric(s: Solid, area: boolean) {
  const approximate = reading(area ? s.area : s.volume);
  if (
    !["cube", "box", "pyramid"].includes(s.id) ||
    !s.dimensions.every((x) => Math.round(x * 1e6) / 1e6 === x)
  )
    return approximate;
  const [a, b = a, c = a] = s.dimensions.map((x) =>
    BigInt(Math.round(x * 1e6)),
  );
  let numerator: bigint;
  if (s.id === "pyramid") {
    if (area) {
      const twiceSlant = BigInt(Math.round(2e6 * s.slant));
      if (twiceSlant ** 2n !== 4n * b * b + a * a) return approximate;
      numerator = a * (a + twiceSlant);
    } else {
      if ((a * a * b) % 3n !== 0n) return approximate;
      numerator = (a * a * b) / 3n;
    }
  } else numerator = area ? 2n * (a * b + b * c + a * c) : a * b * c;
  if (numerator.toString().replace(/0+$/, "").length > 8) return approximate;
  return "= " + short(Number(numerator) / (area ? 1e12 : 1e18));
}

const rules = {
  cube: {
    scope:
      "六个面都是边长为 a 的正方形。沿一条棱量长度，三条相交于同一顶点的棱互相垂直。",
    areaRule: "S = 6a²",
    volumeRule: "V = a³",
    reason: "每面面积为 a²，六面相加。底面面积乘垂直高度，就是 a² × a。",
    net: "四个侧面沿底边向外翻，上底面随第一个侧面转动。数一数，共有六个全等的正方形。",
  },
  box: {
    scope: "长 a、宽 b、高 h 互相垂直。与底面平行的截面和底面全等。",
    areaRule: "S = 2(ab + ah + bh)",
    volumeRule: "V = abh",
    reason:
      "三组对面面积分别为 ab、ah、bh，每组有两个面。体积等于底面积 ab 乘高 h。",
    net: "沿下底四边翻开侧面。展开后找到三对全等的矩形，注意共用的棱只作为折线。",
  },
  prism: {
    scope:
      "本例取正三棱柱。两个底面为边长 a 的正三角形，侧棱垂直于底面，长为 h。",
    areaRule: "S = 2B + 3ah",
    volumeRule: "V = Bh",
    reason:
      "底面中线把正三角形分成两个直角三角形，底面高为 √3a/2，B = √3a²/4。三个侧面都是 a × h 的矩形。",
    net: "两块正三角形合起来是上下底。每个侧面的宽为 a，高为 h，侧面积之和为 3ah。",
  },
  pyramid: {
    scope:
      "底面是边长 a 的正方形。顶点 P 在底面中心 O 的正上方，高 h = PO，侧面三角形的高叫斜高 ℓ。",
    areaRule: "S = a² + 2aℓ",
    volumeRule: "V = a²h/3",
    reason:
      "O 到底边中点的距离为 a/2，用勾股定理求 ℓ = √(h² + a²/4)。四个侧面各占 aℓ/2。锥体体积为同底等高柱体的三分之一。",
    net: "四个等腰三角形绕四条底边翻开。每个侧面保留原来的斜高 ℓ 和底边 a。",
  },
  tetra: {
    scope:
      "本例的底面是正三角形，顶点 P 在底面中心 O 正上方。调整高 h 后，三条侧棱仍相等，但不一定等于 a。",
    areaRule: "S = B + 3aℓ/2",
    volumeRule: "V = Bh/3",
    reason:
      "B = √3a²/4。重心到底边距离为中线的三分之一，即 √3a/6，故斜高 ℓ = √(h² + a²/12)。三个侧面各占 aℓ/2。",
    net: "让三块侧面分别沿底面三边旋转。展开后比较侧面和底面，四个面全等需要额外条件。",
  },
  cylinder: {
    scope:
      "直圆柱有两个半径都为 R 的圆形底面。沿轴量得的高 h 就是侧面上一条纵向直母线的长度。",
    areaRule: "S = 2πR² + 2πRh",
    volumeRule: "V = πR²h",
    reason:
      "侧面展开后，长为圆周长 2πR，宽为 h。表面积要加两块圆形底面，体积只用一块底面积乘高。",
    net: "沿一条母线剪开侧面，摊平为矩形。两块底面各保留一个相切点作对照。",
  },
  cone: {
    scope:
      "直圆锥的顶点正对底面圆心。顶点到圆周的线段叫母线，长度为 ℓ。顶点到底面的垂直距离才是 h。",
    areaRule: "S = πR² + πRℓ",
    volumeRule: "V = πR²h/3",
    reason:
      "轴截面的一半是直角三角形，ℓ = √(R² + h²)。扇形的半径等于 ℓ，弧长等于 2πR，侧面积为弧长乘半径的一半。",
    net: "侧面展开成半径 ℓ 的扇形。用弧长除以整圆周长，得到扇形占整圆的比例 R/ℓ。",
  },
  frustum: {
    scope:
      "与底面平行的平面截去直圆锥的尖顶，留下圆台。下底半径 R 大于上底半径 r，两底的距离为 h。",
    areaRule: "S = π[R² + r² + (R + r)ℓ]",
    volumeRule: "V = πh(R² + Rr + r²)/3",
    reason:
      "母线 ℓ = √[h² + (R − r)²]。补成圆锥后，大、小圆锥高为 Rh/(R − r)、rh/(R − r)。体积相减，再用 R³ − r³ = (R − r)(R² + Rr + r²) 约分。",
    net: "侧面为环形扇形。外、内弧长分别为 2πR、2πr，半径差是 ℓ。两扇形面积相减得 π(R + r)ℓ。",
  },
  sphere: {
    scope:
      "球面由到球心 O 的距离等于 R 的点组成。球包含球面和内部，过球心的平面截得半径为 R 的大圆。",
    areaRule: "S = 4πR²",
    volumeRule: "V = 4πR³/3",
    reason:
      "球面面积是大圆面积的四倍。比较半径 R、高 2R 的圆柱和以中心为顶点的两个圆锥。距中心高 z 处，柱截面减去锥截面为 π(R² − z²)，与球截面相同，按祖暅原理体积也相同。",
    net: "球面不能像柱面、锥面那样不拉伸地摊平成一张展开图。可旋转观察大圆，或对比内切球和外接球。",
  },
};

function comparison(s: Solid, mode: SphereRelation | null) {
  const axial = s.id === "cylinder" || s.id === "cone" || s.id === "frustum";
  if (!mode && axial)
    return "这里只研究球心在轴上、与底面相切且与侧面沿整圆相切的内切球。ρ 表示球半径。";
  if (!mode)
    return "内切球要与各面都相切，外接球经过各顶点或底面圆周。点上方按钮检验当前尺寸，ρ 表示配球的半径。";
  const pair = spherePartner(s, mode);
  if (!pair) {
    const reason =
      s.id === "prism"
        ? "需 3h² = a²，即 h = a/√3。正的有限小数无法精确满足。"
        : s.id === "box"
          ? "需长、宽、高三者相等，才能都等于同一个球的直径。"
          : s.id === "cylinder"
            ? "需 h = 2R。球要切两底，且与侧面沿整圆相切。"
            : "需 h² = 4Rr。轴截面内切时，母线长须等于 R + r。";
    return (axial ? "不存在同轴内切球。" : "不存在内切球。") + reason;
  }
  if (pair.cubeEdge) {
    return mode === "inner"
      ? "球内切于正方体，直径就是棱长。a = 2R " + reading(pair.cubeEdge) + "。"
      : "球外接于正方体，直径就是体对角线。a = 2R/√3 " +
          reading(pair.cubeEdge) +
          "。";
  }
  let rule: string;
  if (mode === "inner") {
    rule =
      s.r === 0
        ? "取过轴及底边中点的截面，设底面内切圆半径为 d。等距条件给出 ρ = dh/(d + ℓ)。"
        : "球同时切上下底，直径等于高。ρ = h/2。";
    if (s.id === "cylinder") rule = "同轴内切球与侧面沿整圆相切，ρ = R = h/2。";
    if (s.id === "cone") rule = "同轴内切球的轴截面为内切圆，ρ = Rh/(R + ℓ)。";
    if (s.id === "frustum") rule = "h² = 4Rr，同轴内切球切两底，ρ = h/2。";
  } else if (s.id === "cube" || s.id === "box") {
    rule =
      s.id === "cube"
        ? "体对角线就是球的直径。ρ = √3a/2。"
        : "体对角线就是球的直径。ρ = √(a² + b² + h²)/2。";
  } else if (s.r === s.R) {
    rule =
      s.id === "prism"
        ? "球心在轴中点，ρ² = a²/3 + h²/4。"
        : "球心在轴中点，ρ² = R² + h²/4。";
  } else if (s.r === 0) {
    rule =
      "设底面外接圆半径为 d。球心到顶点和底面圆周等距，故 ρ = (h² + d²)/(2h)。";
  } else {
    rule = "从下底向上量，球心位置 z = (h² + r² − R²)/(2h)，ρ² = R² + z²。";
  }
  const far =
    pair.radius > s.radius * 30 ? "球远大于本体，图上本体会很小。" : "";
  return rule + "ρ " + reading(pair.radius) + "。" + far;
}
export function solidLesson(s: Solid, mode: SphereRelation | null) {
  const extras =
    s.id === "sphere"
      ? ["直径", reading(2 * s.R), "大圆面积", reading(Math.PI * s.R ** 2)]
      : s.id === "cube"
        ? ["面对角线", reading(s.R * 2), "体对角线", reading(2 * s.radius)]
        : s.id === "prism"
          ? ["底面积", reading(s.base)]
          : s.id === "cylinder"
            ? ["底面周长", reading(2 * Math.PI * s.R)]
            : s.rounded
              ? ["母线 ℓ", reading(s.slant)]
              : ["斜高 ℓ", reading(s.slant)];
  const data = rules[s.id];
  let net = data.net;
  if (s.id === "frustum" || s.id === "cone") {
    const angle = (360 * radiusDifference(s.R, s.r)) / s.slant;
    net +=
      short(angle) === "360"
        ? " 圆心角略小于 360°。"
        : " 圆心角 " + reading(angle) + "°。";
  } else if (s.id === "cylinder")
    net += " 矩形长 " + reading(2 * Math.PI * s.R) + "。";
  const auxiliary =
    s.id === "sphere"
      ? "大圆面积 " + reading(Math.PI * s.R ** 2)
      : "下底面积 " + reading(s.base) + "　侧面积 " + reading(s.side);
  return {
    ...data,
    net,
    auxiliary,
    relation: comparison(s, mode),
    area: metric(s, true),
    volume: metric(s, false),
    first: extras.slice(0, 2).join(" "),
    second: extras.slice(2).join(" ") || "—",
  };
}
