import { shifted, type Analysis } from "../math/applications.ts";

export const applicationsExamples = [
  {
    title: "恒成立时，该看最高点还是最低点？",
    model: "applications",
    example: "1",
    id: "cubic",
    a: 2,
    sign: "≥",
    steps: [
      "题目　在 [−2, 2] 上，f(x) = x³ − 3x + a 恒非负。求 a 的范围，并在临界值时写出全部等号点。",
      "分析　每一个 x 都要满足不等式。只要最小值非负，其他函数值也非负。连续函数在闭区间上能取到最小值。",
      "推导　f′(x) = 3(x + 1)(x − 1)。在 −1 左侧导数为正，在 −1 与 1 之间为负，在 1 右侧为正。函数先增、再减、再增。",
      "比较端点和驻点。按 x = −2、−1、1、2 的顺序，函数值为 a − 2、a + 2、a − 2、a + 2。因此最小值为 a − 2。",
      "答案　a − 2 ≥ 0，即 a ≥ 2。当 a = 2 时，等号在 x = −2 和 x = 1 处成立。",
      "易错点　只求导数零点会漏掉左端点。将不等号换成 > 时，最小值确实能取到，故要改为 a > 2。",
    ],
  },
  {
    title: "把“至少有一次”转为最大值比较",
    model: "applications",
    example: "2",
    id: "cubic",
    a: -2,
    sign: "≥",
    steps: [
      "题目　是否存在 x ∈ [−2, 2] 使 x³ − 3x + a ≥ 0？求全部符合条件的实数 a。",
      "分析　若某一次达到 0 或更高，则最大值至少为 0。反过来，最大值能取到，达到它的 x 就是一个可行解。",
      "推导　导数 3(x² − 1) 在 [−2, −1) 和 (1, 2] 为正，在 (−1, 1) 为负。每个单调段的高端都在 −1 或 2 处。",
      "代入两点分别得到 −1 + 3 + a 和 8 − 6 + a，均等于 a + 2。故所求条件为 a + 2 ≥ 0。",
      "答案　a ≥ −2。边界 a = −2 时，x = −1 或 x = 2 都能使等号成立。",
      "易错点　“存在”只需给出至少一个见证。用最小值会多加限制，例如 a = 0 时有正有负，仍符合要求。",
    ],
  },
  {
    title: "单调分段，数清不同零点",
    model: "applications",
    example: "3",
    id: "cubic",
    a: 0,
    sign: "≥",
    steps: [
      "题目　讨论方程 x³ − 3x + a = 0 在 [−2, 2] 内不同实根的个数。",
      "分析　把参数移到右侧，考察 g(x) = x³ − 3x 与 y = −a 的交点。连续且严格单调的一段，能且只能取每个介于两端之间的值一次。",
      "推导　g′(x) = 3(x² − 1)，故在 [−2, −1]、[−1, 1]、[1, 2] 上分别严格递增、递减、递增。四个分界点的函数值依次为 −2、2、−2、2。",
      "若 −2 < −a < 2，三段内部各有一根。若 −a = 2，交点的横坐标为 −1、2。若 −a = −2，交点的横坐标为 −2、1。水平线超出这个高度范围时没有交点。",
      "答案　|a| < 2 时有三个不同实根，|a| = 2 时有两个，|a| > 2 时没有。",
      "易错点　相邻两段共用一个分界点。a = 2 时可验算 f(x) = (x − 1)²(x + 2)，二重根 1 只贡献一个不同零点。结论限于指定闭区间。",
    ],
  },
  {
    title: "作差证明指数函数在切线上方",
    model: "applications",
    example: "4",
    id: "exp",
    a: 0,
    sign: "≥",
    steps: [
      "题目　证明对任意实数 x，eˣ ≥ 1 + x，并说明等号何时成立。",
      "分析　把右边移到左边，构造 g(x) = eˣ − 1 − x。证明原命题只需证明 g 的最小值为 0。",
      "推导　g′(x) = eˣ − 1。指数函数严格递增，且 e⁰ = 1。因此 x < 0 时导数小于 0，x > 0 时导数大于 0。",
      "g 在 (−∞, 0] 严格递减，在 [0, +∞) 严格递增。两侧的值都不小于 g(0) = 1 − 1 − 0 = 0。",
      "答案　eˣ ≥ 1 + x，且仅当 x = 0 取等。图中 y = 0 与作差后的曲线在原点相切。",
      "易错点　导数在某点等于 0 不足以断言全局最小。这里还用到了整个定义域上两侧的导数符号。",
    ],
  },
  {
    title: "对数方程为何会有两个正根？",
    model: "applications",
    example: "5",
    id: "log",
    a: 1,
    sign: "≤",
    steps: [
      "题目　求 ln x + 1 − x + a = 0 恰有两个不同实根的参数范围。",
      "分析　先限定 x > 0。设 g(x) = ln x + 1 − x，方程等价于 g(x) = −a。",
      "推导　g′(x) = (1 − x)/x，分母为正，分子在 1 左右从正变负。故 g 先增后减，最大值为 g(1) = 0。",
      "x 从右趋于 0 时 g 趋于负无穷。x ≥ 2 时 g′(x) ≤ −1/2，故 g(x) ≤ g(2) − (x − 2)/2，右端也趋于负无穷。",
      "答案　两段都连续且严格单调，−a < 0 时两侧各有一个根，即 a > 0。a = 0 时两根合为一个，a < 0 时无根。",
      "易错点　0 是定义域的边界，不能代入对数。图中很靠近纵轴的交点也必须是正数。",
    ],
  },
  {
    title: "断点两侧异号，为什么仍可能无根？",
    model: "applications",
    example: "6",
    id: "reciprocal",
    a: 0,
    sign: "≥",
    steps: [
      "题目　若 1/x + a 在 [−2, 2] 内没有零点，求 a 的范围。",
      "分析　去掉 x = 0，再把两支与 y = −a 分开比较。不能跨过断点用连续函数的零点存在性定理。",
      "推导　两支上的导数都为 −1/x² < 0。左支从 −1/2 严格减至负无穷，右支从正无穷严格减至 1/2。端点 −2 和 2 都可取。",
      "两支的值域并起来为 (−∞, −1/2] ∪ [1/2, +∞)。没有交点就要求 −a 落入中间空隙。",
      "答案　−1/2 < a < 1/2。",
      "易错点　|a| = 1/2 时端点恰为零点，所以边界必须排除。",
    ],
  },
  {
    title: "下界取不到时，严格不等号怎么办？",
    model: "applications",
    example: "7",
    id: "hole",
    a: 1,
    sign: ">",
    steps: [
      "题目　在 [0, 2] 中的所有有定义处，要求 (x² − x)/x + a > 0，求 a 的范围。",
      "分析　分母不能为 0。约分后仍限制在 (0, 2]。这里不一定有最小值，需要看函数值能无限接近的下界。",
      "推导　原式化为 x − 1 + a，导数为 1，值域为 (a − 1, a + 1]。若 a ≥ 1，则对每个 x > 0 都有 x + a − 1 > 0。",
      "若 a < 1，取 x 为 1 与 (1 − a)/2 中较小的数，则 0 < x ≤ 1 且 x < 1 − a，原式小于 0。这排除了所有 a < 1。",
      "答案　a ≥ 1。a = 1 时函数值为 x，可无限接近 0，但永远取不到 0。",
      "易错点　严格大于 0 并不总能推出下界严格大于 0。只有下界能取到时，才可直接比较最小值。",
    ],
  },
] as const;

export const numberText = (n: number) =>
  n === Infinity ? "+∞" : n === -Infinity ? "−∞" : String(n).replace("-", "−");
export function formatCondition(c: Analysis["all"]) {
  if (!Number.isFinite(c.threshold))
    return c.holds ? "任意实数 a" : "没有这样的 a";
  return "a " + c.relation + " " + numberText(c.threshold);
}
export function explain(m: Analysis) {
  const n = numberText;
  const { a, info } = m;
  const bound = (b: Analysis["lower"], lower: boolean) => {
    if (!Number.isFinite(b.value)) return lower ? "无下界" : "无上界";
    if (!b.points.length) return n(b.value) + "（不取到）";
    return n(b.value) + "，x = " + b.points.map(n).join("、");
  };
  const turn = m.turns
    .map(
      (t) =>
        (t.mark === "max" ? "极大" : "极小") +
        " f(" +
        n(t.x) +
        ") = " +
        n(shifted(t.y, a)),
    )
    .join("，");
  const roots =
    m.roots
      .map((r) => {
        const name =
          r.kind === "tangent"
            ? "相切"
            : r.kind === "endpoint"
              ? "端点取等"
              : "相交";
        return (
          name +
          " x " +
          (r.exact
            ? "= " + n(r.x)
            : "≈ " +
              r.x
                .toFixed(8)
                .replace(/\.?0+$/, "")
                .replace("-", "−"))
        );
      })
      .join("；") || "无交点，在指定范围内没有零点。";
  const reasoning = (c: Analysis["all"], all: boolean) => {
    const b = c.lower ? m.lower : m.upper;
    const side = c.lower ? "下" : "上";
    const kind = all ? "恒成立" : "能成立";
    const prefix = kind + "看" + side + "界。";
    if (!Number.isFinite(b.value))
      return (
        prefix +
        "这一侧无界，" +
        (c.holds ? "总能找到符合条件的 x。" : "总能找到不符合条件的 x。")
      );
    const eq = b.points.length ? "边界可以取到" : "边界只能趋近";
    const at = c.relation === "≥" || c.relation === "≤" ? "包含" : "排除";
    return prefix + eq + "，故" + at + "临界参数 " + n(c.threshold) + "。";
  };
  return {
    formula:
      "f(x) = " +
      info.formula +
      (a === 0 ? "" : (a > 0 ? " + " : " − ") + n(Math.abs(a))),
    rule: "f′(x) = " + info.derivative,
    min: bound(m.lower, true),
    max: bound(m.upper, false),
    turn: turn || "没有内部极值",
    roots,
    allReason: reasoning(m.all, true),
    someReason: reasoning(m.some, false),
    compare: "f(x) " + m.sign + " 0",
    level: "y = " + n(-a),
    all: formatCondition(m.all),
    some: formatCondition(m.some),
    allNow: m.all.holds ? "恒成立" : "不恒成立",
    someNow: m.some.holds ? "能成立" : "不能成立",
    count: m.roots.length + " 个零点",
    condition: info.domain,
    proof: info.reason,
    critical: m.critical.map(n).join("、"),
  };
}
