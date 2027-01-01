// All decisions use the exact values at the boundaries of monotone pieces.
// Coordinate approximation only runs after existence and uniqueness are known.
type Mark = "end" | "min" | "max" | "open";
interface Boundary {
  x: number;
  y: number;
  mark: Mark;
}
const b = (x: number, y: number, mark: Mark = "open"): Boundary => ({
  x,
  y,
  mark,
});
const inf = Infinity;
export const applications = {
  cubic: {
    name: "三次",
    formula: "x³ − 3x",
    derivative: "3(x + 1)(x − 1)",
    domain: "[−2, 2]",
    branches: [
      [b(-2, -2, "end"), b(-1, 2, "max"), b(1, -2, "min"), b(2, 2, "end")],
    ],
    reason:
      "导数的两个因子在 −1 与 1 处轮流变号。区间外侧两因子同号，中间异号。比较端点和两个极值点，不能只数变号次数。",
  },
  exp: {
    name: "指数",
    formula: "eˣ − 1 − x",
    derivative: "eˣ − 1",
    domain: "ℝ",
    branches: [[b(-inf, inf), b(0, 0, "min"), b(inf, inf)]],
    reason:
      "eˣ 严格递增，且 e⁰ = 1，所以导数在 0 左负右正。x 趋于负无穷时 −x 使函数无上界。x ≥ ln 2 时导数至少为 1，右侧也无上界。",
  },
  log: {
    name: "对数",
    formula: "ln x + 1 − x",
    derivative: "(1 − x)/x",
    domain: "(0, +∞)",
    branches: [[b(0, -inf), b(1, 0, "max"), b(inf, -inf)]],
    reason:
      "x > 0 时分母恒正。分子在 1 左正右负。x 从右趋于 0 时 ln x 趋于负无穷，x ≥ 2 时导数至多为 −1/2，所以两端均无下界。",
  },
  reciprocal: {
    name: "反比例",
    formula: "1/x",
    derivative: "−1/x²",
    domain: "[−2, 0) ∪ (0, 2]",
    branches: [
      [b(-2, -0.5, "end"), b(0, -inf)],
      [b(0, inf), b(2, 0.5, "end")],
    ],
    reason:
      "x ≠ 0 时导数恒负，须分两支讨论。左支的 f 从 a − 1/2 减至负无穷，右支从正无穷减至 a + 1/2。两支都取不到中间的值。",
  },
  hole: {
    name: "有缺口",
    formula: "(x² − x)/x",
    derivative: "1",
    domain: "(0, 2]",
    branches: [[b(0, -1), b(2, 1, "end")]],
    reason:
      "在 [0, 2] 内先排除分母为零的 x = 0，再约分得 f(x) = x − 1 + a。导数为 1，函数严格递增。左端只能趋近 a − 1，右端能取到 a + 1。",
  },
} as const;

export type Application = keyof typeof applications;
export type Sign = "≥" | ">" | "≤" | "<";
export const relations: readonly Sign[] = ["≥", ">", "≤", "<"];
export const applicationIds = Object.keys(applications) as Application[];
export const acceptsShift = (n: number) =>
  Number.isFinite(n) && Math.abs(n) <= 6 && Math.round(n * 1e6) / 1e6 === n;
const allowed = (id: Application, x: number) =>
  Number.isFinite(x) &&
  applications[id].branches.some((branch) => {
    const l = branch[0],
      r = branch[branch.length - 1];
    return (
      (x > l.x || (x === l.x && l.mark !== "open")) &&
      (x < r.x || (x === r.x && r.mark !== "open"))
    );
  });
export function evaluateBase(id: Application, x: number) {
  if (!allowed(id, x)) return;
  switch (id) {
    case "cubic":
      return x * (x * x - 3);
    case "exp":
      return Math.expm1(x) - x;
    case "log":
      return Math.log(x) - (x - 1);
    case "reciprocal":
      return 1 / x;
    case "hole":
      return x - 1;
  }
}
export function slopeOf(id: Application, x: number) {
  if (!allowed(id, x)) return;
  switch (id) {
    case "cubic":
      return 3 * (x - 1) * (x + 1);
    case "exp":
      return Math.expm1(x);
    case "log":
      return (1 - x) / x;
    case "reciprocal":
      return -1 / (x * x);
    case "hole":
      return 1;
  }
}
interface Bound {
  value: number;
  points: number[];
}
interface Piece {
  start: Boundary;
  end: Boundary;
  increasing: boolean;
}
interface Root {
  x: number;
  kind: "endpoint" | "tangent" | "cross";
  exact: boolean;
}
interface Condition {
  holds: boolean;
  threshold: number;
  relation: Sign;
  lower: boolean;
}
// Every finite boundary value is integral or half-integral. Convert in
// millionths before adding so e.g. 2.000001 − 2 is exactly one input step.
export function shifted(y: number, a: number) {
  return (Math.round(y * 1e6) + Math.round(a * 1e6)) / 1e6;
}
function condition(
  a: number,
  sign: Sign,
  all: boolean,
  low: Bound,
  high: Bound,
): Condition {
  const up = sign === "≥" || sign === ">",
    strict = sign === ">" || sign === "<";
  const lower = up === all;
  const bound = lower ? low : high;
  const included = bound.points.length > 0;
  // For all x, equality with an unattained infimum still gives f(x)>0.
  // For some x, equality with an unattained supremum cannot give f(x)≥0.
  const excludes = all ? strict && included : strict || !included;
  const relation = up ? (excludes ? ">" : "≥") : excludes ? "<" : "≤";
  const threshold = -bound.value || 0;
  const holds = up ? a > threshold : a < threshold;
  return {
    lower,
    relation,
    threshold,
    holds: holds || (!excludes && a === threshold),
  };
}
function interiorRoot(
  id: Application,
  a: number,
  { start, end, increasing }: Piece,
): Root {
  if (id === "hole") return { kind: "cross", x: shifted(1, -a), exact: true };
  if (id === "reciprocal") return { kind: "cross", x: -1 / a, exact: false };
  if (id === "cubic" && a === 0 && start.x < 0 && end.x > 0)
    return { kind: "cross", x: 0, exact: true };
  // |a| ≤ 6. At −8 and 11 the exponential base is >6; ln(11)+1−11 < −6.
  // For log the left bracket is open at zero. Evaluate only interior points.
  let l = Math.max(-8, start.x),
    r = Math.min(11, end.x);
  for (let i = 0; i < 80; i++) {
    const mid = (l + r) / 2;
    if (mid === l || mid === r) break;
    if (evaluateBase(id, mid)! < -a === increasing) l = mid;
    else r = mid;
  }
  return { x: (l + r) / 2, kind: "cross", exact: false };
}
export function analyzeApplication(
  id: Application,
  a: number,
  sign: Sign = "≥",
) {
  if (
    !applicationIds.includes(id) ||
    !relations.includes(sign) ||
    !acceptsShift(a)
  )
    throw new RangeError(
      "请选择有效模型和不等号。参数限 −6 到 6，最多六位小数。",
    );
  const info = applications[id],
    edges: Boundary[] = info.branches.flat();
  const bound = (fn: typeof Math.min): Bound => {
    const value = fn(...edges.map((t) => t.y));
    return {
      value,
      points: edges
        .filter((t) => t.y === value && t.mark !== "open")
        .map((t) => t.x),
    };
  };
  const low = bound(Math.min),
    high = bound(Math.max);
  const pieces: Piece[] = [],
    roots: Root[] = [];
  for (const branch of info.branches) {
    for (const [j, end] of branch.entries()) {
      if (j > 0) {
        const start = branch[j - 1],
          increasing = end.y > start.y;
        const piece = { start, end, increasing };
        pieces.push(piece);
        // Strict interior test leaves each shared turn to the boundary check.
        if (Math.min(start.y, end.y) < -a && -a < Math.max(start.y, end.y))
          roots.push(interiorRoot(id, a, piece));
      }
      if (end.mark !== "open" && end.y === -a)
        roots.push({
          x: end.x,
          kind: end.mark === "end" ? "endpoint" : "tangent",
          exact: true,
        });
    }
  }
  return {
    id,
    info,
    a,
    sign,
    pieces,
    roots,
    lower: { value: shifted(low.value, a), points: low.points },
    upper: { value: shifted(high.value, a), points: high.points },
    turns: edges.filter((t) => t.mark === "min" || t.mark === "max"),
    critical: [
      ...new Set(
        edges.filter((t) => Number.isFinite(t.y)).map((t) => -t.y || 0),
      ),
    ].sort((x, y) => x - y),
    all: condition(a, sign, true, low, high),
    some: condition(a, sign, false, low, high),
  };
}
export type Analysis = ReturnType<typeof analyzeApplication>;
