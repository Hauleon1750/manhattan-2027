import { integerLine, micro, type Line } from "./analytic.ts";
import { conicShape, orient, onGrid, type ConicAxis } from "./conics.ts";
import { sectionOf, type ConicEquation } from "./conic-equation.ts";
import { fraction, v, validInput, type Vec } from "./vectors.ts";

export const openings = ["right", "left", "up", "down"] as const;
export const sectionKinds = ["parabola", "ellipse", "hyperbola"] as const;
export const sectionModes = ["free", "fixed", "midpoint", "focus"] as const;
export type Opening = (typeof openings)[number];
export type SectionKind = (typeof sectionKinds)[number];
export type SectionMode = (typeof sectionModes)[number];
export interface ParabolaInput {
  kind: SectionKind;
  opening: Opening;
  axis: ConicAxis;
  values: readonly [number, number]; // (p, t) or (a, b)
  line: readonly [number, number, number]; // k, n or x₀, y₀
  mode: SectionMode;
  vertical: boolean;
}
export const initialParabola: ParabolaInput = {
  kind: "parabola",
  opening: "right",
  axis: "x",
  values: [2, 1.4],
  line: [1, 0, 0],
  mode: "focus",
  vertical: false,
};
const ticks = (n: number) => BigInt(Math.round(n * 1e6));
const horizontal = (side: Opening) => side === "left" || side === "right";
const sign = (side: Opening) => (side === "left" || side === "down" ? -1 : 1);
export function orientParabola(side: Opening, u: number, w: number) {
  return orient(horizontal(side) ? "x" : "y", sign(side) * u, w);
}

export function parabolaPoint(side: Opening, p: number, t: number) {
  return orientParabola(side, (p * t * t) / 2, p * t);
}
export function projectParabola(
  side: Opening,
  p: number,
  point: Vec,
  old: number,
) {
  if (
    !validInput(p) ||
    p <= 0 ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  )
    return null;
  const { x: a, y: w } = orient(horizontal(side) ? "x" : "y", point.x, point.y);
  const u = sign(side) * a;
  // For t ≥ 0 the derivative of the squared pointer distance has the
  // sign of t(p + pt²/2 − u) − |w|. There is at most one positive root.
  let lo = 0,
    hi = 4;
  for (let i = 0; i < 48; i++) {
    const t = (lo + hi) / 2;
    if (t * (p + (p * t * t) / 2 - u) < Math.abs(w)) lo = t;
    else hi = t;
  }
  return onGrid(((w < 0 || (!w && old < 0) ? -1 : 1) * (lo + hi)) / 2);
}

function shapeOf(input: ParabolaInput) {
  const {
    kind,
    axis,
    opening,
    values: [p],
  } = input;
  if (kind !== "parabola") return conicShape(kind, axis, ...input.values);
  return {
    kind,
    opening,
    axis: horizontal(opening) ? ("x" as const) : ("y" as const),
    sign: sign(opening),
    p,
    usable: p > 0,
    status: p > 0 ? ("parabola" as const) : ("degenerate" as const),
  };
}
export type SectionShape = ReturnType<typeof shapeOf>;

function equation(s: SectionShape): ConicEquation {
  const parabola = s.kind === "parabola";
  const a = parabola ? 0n : s.b2 * micro * micro;
  const b = parabola
    ? micro
    : (s.kind === "ellipse" ? 1n : -1n) * s.a2 * micro * micro;
  const c = parabola ? -2n * BigInt(s.sign) * ticks(s.p) : 0n;
  const E = parabola ? 0n : -s.a2 * s.b2;
  return s.axis === "x"
    ? { A: a, B: b, C: c, D: 0n, E }
    : { A: b, B: a, C: 0n, D: c, E };
}

interface Location {
  x: bigint;
  y: bigint;
  d: bigint;
}
function focus(s: Extract<SectionShape, { kind: "parabola" }>): Location {
  const distance = BigInt(s.sign) * ticks(s.p);
  return {
    x: s.axis === "x" ? distance : 0n,
    y: s.axis === "y" ? distance : 0n,
    d: 2n * micro,
  };
}
const toVec = ({ x, y, d }: Location) =>
  v(Number(x) / Number(d), Number(y) / Number(d));

function through(point: Location, k: bigint, vertical: boolean) {
  const { x, y, d } = point;
  return vertical
    ? integerLine(d, 0n, -x)!
    : integerLine(k * d, -micro * d, micro * y - k * x)!;
}
function chooseLine(
  input: ParabolaInput,
  q: ConicEquation,
  F: Location | null,
) {
  const { mode, vertical } = input,
    [k, h, j] = input.line.map(ticks);
  const x = mode === "free" && !vertical ? 0n : h;
  const y = mode === "free" ? (vertical ? 0n : h) : j;
  const location = mode === "focus" ? F! : { x, y, d: micro };
  const anchor = toVec(location);
  if (mode === "midpoint") {
    // Q(M+tv)−Q(M−tv)=2t(2Ah+C,2Bj+D)·v. The difference
    // vanishes for two distinct endpoints iff the dot product vanishes.
    const X = 2n * q.A * h + q.C * micro,
      Y = 2n * q.B * j + q.D * micro;
    const candidate = integerLine(X * micro, Y * micro, -X * h - Y * j);
    if (candidate) return { anchor, line: candidate, automatic: true };
  }
  return { anchor, line: through(location, k, vertical), automatic: false };
}

function focalChord(
  line: Line,
  F: Location,
  s: Extract<SectionShape, { kind: "parabola" }>,
) {
  const { a, b, c } = line;
  if (a * F.x + b * F.y + c * F.d !== 0n) return null;
  const p = ticks(s.p);
  const across = s.axis === "x" ? a : b;
  const minimum = 2 * s.p;
  if (!across)
    return { length: null, product: null, minimum, attainsMinimum: false };
  // For direction (b,−a), sin² θ is the squared component perpendicular
  // to the axis divided by the squared length of the direction vector.
  return {
    length: fraction(2n * p * (a * a + b * b), micro * across * across),
    product: fraction(-p * p, micro * micro),
    minimum,
    attainsMinimum: s.axis === "x" ? !b : !a,
  };
}

function validate(input: ParabolaInput) {
  const { kind, axis, opening, mode, vertical, values, line } = input;
  const parabola = kind === "parabola";
  if (
    !sectionKinds.includes(kind) ||
    !openings.includes(opening) ||
    !sectionModes.includes(mode) ||
    (axis !== "x" && axis !== "y") ||
    typeof vertical !== "boolean" ||
    (mode === "focus" && !parabola)
  )
    throw new RangeError("请选择有效的曲线、开口方向和直线条件。");
  if (
    values.length !== 2 ||
    !values.every(validInput) ||
    values[0] < 0 ||
    (parabola ? Math.abs(values[1]) > 4 : values[1] < 0)
  )
    throw new RangeError("长度限 0 到 100，描点参数 t 限 ±4，最多六位小数。");
  if (line.length !== 3 || !line.every(validInput))
    throw new RangeError("斜率、截距和指定点的坐标限 ±100，最多六位小数。");
}
export function solveSection(input: ParabolaInput) {
  validate(input);
  const shape = shapeOf(input);
  if (!shape.usable)
    return {
      input,
      shape,
      probe: null,
      line: null,
      anchor: null,
      automatic: false,
      result: null,
      family: null,
      focal: null,
      q: null,
    };
  const q = equation(shape);
  const F = shape.kind === "parabola" ? focus(shape) : null;
  const selected = chooseLine(input, q, F);
  const t = input.values[1];
  const probe =
    shape.kind === "parabola"
      ? {
          p: parabolaPoint(shape.opening, shape.p, t),
          focus: toVec(F!),
          foot: orientParabola(shape.opening, -shape.p / 2, shape.p * t),
          distance: (shape.p * (1 + t * t)) / 2,
        }
      : null;
  return {
    input,
    shape,
    q,
    probe,
    ...selected,
    ...sectionOf(q, selected.line),
    focal:
      shape.kind === "parabola" ? focalChord(selected.line, F!, shape) : null,
  };
}
export type ParabolaState = ReturnType<typeof solveSection>;
