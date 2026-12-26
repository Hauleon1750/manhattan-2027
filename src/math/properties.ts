import { combine, contains, type Interval } from "./sets.ts";

export const presets = {
  square: { formula: "x²", name: "二次函数", turn: 0, parity: "偶函数" },
  down: {
    formula: "2 − x²",
    name: "开口向下的二次函数",
    turn: 0,
    parity: "偶函数",
  },
  shift: {
    formula: "x² − 2x",
    name: "平移后的二次函数",
    turn: 1,
    parity: "非奇非偶函数",
  },
  cube: { formula: "x³", name: "三次幂函数", turn: null, parity: "奇函数" },
  absolute: { formula: "|x|", name: "绝对值函数", turn: 0, parity: "偶函数" },
  reciprocal: {
    formula: "1/x",
    name: "反比例函数",
    turn: null,
    parity: "奇函数",
  },
} as const;
export type Preset = keyof typeof presets;
export type Properties = ReturnType<typeof analyze>;
export type Piece = { interval: Interval; rising: boolean };
const zero = { l: 0, r: 0, lc: true, rc: true };

// On the slider grid t is an integer. Evaluate before dividing so that
// e.g. 0.3 and 1.7 give exactly the same value for x² − 2x.
export function valueAt(id: Preset, x: number) {
  const t = 10 * x;
  switch (id) {
    case "square":
      return (t * t) / 100;
    case "down":
      return (200 - t * t) / 100;
    case "shift":
      return (t * (t - 20)) / 100 || 0;
    case "absolute":
      return Math.abs(x);
    case "cube":
      return t ** 3 / 1000 || 0;
    case "reciprocal":
      return t === 0 ? null : 10 / t;
  }
}

export const numberText = (n: number) => String(n).replace("-", "−");
export function valueText(id: Preset, x: number) {
  const y = valueAt(id, x);
  if (y === null) return "无定义";
  if (id !== "reciprocal" || Number.isInteger(y * 1000)) return numberText(y);
  const t = Math.abs(x * 10);
  const factor = [10, 5, 2, 1].find((k) => t % k === 0)!;
  return numberText((Math.sign(x) * 10) / factor) + "/" + t / factor;
}

function split(id: Preset, domain: Interval[]) {
  const { turn } = presets[id];
  const pieces: Piece[] = [];
  for (const i of domain) {
    if (i.l === i.r) continue;
    if (turn === null) pieces.push({ interval: i, rising: id === "cube" });
    else {
      if (i.l < turn)
        pieces.push({
          interval: i.r <= turn ? i : { ...i, r: turn, rc: true },
          rising: id === "down",
        });
      if (i.r > turn)
        pieces.push({
          interval: i.l >= turn ? i : { ...i, l: turn, lc: true },
          rising: id !== "down",
        });
    }
  }
  return pieces;
}

export function analyze(id: Preset, x1: number, x2: number, limited = false) {
  if ([x1, x2].some((x) => !Number.isInteger(x * 10) || Math.abs(x) > 2))
    throw new RangeError("取点范围为 −2 到 2，步长为 0.1。");
  const window: Interval = limited
    ? { l: Math.min(x1, x2), r: Math.max(x1, x2), lc: true, rc: true }
    : { l: -Infinity, r: Infinity, lc: false, rc: false };
  const domain = id === "reciprocal" ? combine(window, zero, 2) : [window];
  const pieces = split(id, domain);
  const points = [x1, x2].map((x) => ({ x, y: valueAt(id, x) }));
  const shared = pieces.find(
    (p) => contains(p.interval, x1) && contains(p.interval, x2),
  );
  const comparison = points.some((p) => p.y === null)
    ? "undefined"
    : x1 === x2
      ? "same"
      : shared
        ? shared.rising
          ? "rising"
          : "falling"
        : id === "reciprocal"
          ? "gap"
          : "turn";
  const symmetric = domain.length > 0 && window.l === -window.r;
  const reflected = domain.some((i) => contains(i, -x1))
    ? valueAt(id, -x1)
    : null;
  const parity = !domain.length
    ? null
    : !symmetric
      ? "非奇非偶函数"
      : window.l === 0
        ? valueAt(id, 0) === 0
          ? "既是奇函数又是偶函数"
          : "偶函数"
        : presets[id].parity;

  function extreme(maximum: boolean) {
    if (!domain.length) return null;
    if (!pieces.length) return { xs: [x1], y: points[0].y! };
    // An excluded outer end in these presets is infinite or a pole.
    // The full reciprocal domain has both poles and is unbounded both ways.
    const candidates: number[] = [];
    for (const { interval: i, rising } of pieces) {
      const right = maximum === rising;
      if (!(right ? i.rc : i.lc)) return null;
      candidates.push(right ? i.r : i.l);
    }
    const y = (maximum ? Math.max : Math.min)(
      ...candidates.map((x) => valueAt(id, x)!),
    );
    return {
      xs: [...new Set(candidates)].filter((x) => valueAt(id, x) === y),
      y,
    };
  }
  return {
    id,
    limited,
    points,
    domain,
    pieces,
    comparison,
    symmetric,
    reflected,
    parity,
    min: extreme(false),
    max: extreme(true),
  } as const;
}
