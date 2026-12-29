import { trig } from "./trig.ts";
import { v, validInput, type Vec } from "./vectors.ts";

export type ConicKind = "ellipse" | "hyperbola";
export type ConicAxis = "x" | "y";
export type Branch = 1 | -1;
export type ConicMotion = "trace" | "eccentricity";
export const traceLimit = 2;
export const orient = (axis: ConicAxis, u: number, w: number) =>
  axis === "x" ? v(u, w) : v(w, u);
export const localCoordinates = (axis: ConicAxis, p: Vec) =>
  orient(axis, p.x, p.y);
const ticks = (n: number) => BigInt(Math.round(n * 1e6));
const pairs = (axis: ConicAxis, u: number, w: number) =>
  [orient(axis, -u, -w), orient(axis, u, w)] as const;
export const onGrid = (n: number) => Math.round(n * 1e6) / 1e6 || 0;

export function conicShape(
  kind: ConicKind,
  axis: ConicAxis,
  a: number,
  b: number,
) {
  if (
    (kind !== "ellipse" && kind !== "hyperbola") ||
    (axis !== "x" && axis !== "y")
  )
    throw new RangeError("请选择曲线及焦点所在的坐标轴。");
  if (![a, b].every((n) => validInput(n) && n >= 0))
    throw new RangeError("半轴限 0 到 100，最多六位小数。");
  const ellipse = kind === "ellipse";
  const a2 = ticks(a) ** 2n,
    b2 = ticks(b) ** 2n;
  const c2 = a2 + (ellipse ? -b2 : b2);
  const base = {
    kind,
    axis,
    a,
    b,
    a2,
    b2,
    c2,
    vertices: pairs(axis, a, 0),
    secondary: pairs(axis, 0, b),
  };
  // The standard equation never divides by an axis of length zero.
  // The corresponding focal loci are shown separately in the lesson.
  if (!a || !b || c2 < 0n) {
    const status =
      !a && !b
        ? ellipse
          ? ("origin" as const)
          : ("undetermined" as const)
        : c2 < 0n
          ? ("swapped" as const)
          : !a
            ? ("bisector" as const)
            : ellipse
              ? ("segment" as const)
              : ("rays" as const);
    return {
      ...base,
      status,
      usable: false as const,
      c: null,
      foci: null,
      focalLength: null,
      e: null,
      eSide: null,
      gapToOne: null,
      directrix: null,
    };
  }
  const c = Math.sqrt(Number(c2)) / 1e6;
  // |a − c| = b²/(a + c). When the two inputs have very different
  // scales, c/a may round to 1 even though the curve is nondegenerate.
  const gap = (b * b) / (a + c);
  return {
    ...base,
    usable: true as const,
    status: c2 === 0n ? ("circle" as const) : kind,
    c,
    foci: pairs(axis, c, 0),
    focalLength: 2 * c,
    e: c / a,
    eSide: !c
      ? ("zero" as const)
      : ellipse
        ? ("below" as const)
        : ("above" as const),
    gapToOne: gap / a,
    gap,
    directrix: c === 0 ? null : (a * a) / c,
  };
}
export type ConicShape = ReturnType<typeof conicShape>;
export type UsableShape = Extract<ConicShape, { usable: true }>;

function parameterAt(s: UsableShape, t: number, branch: Branch) {
  if (s.kind === "ellipse") {
    const { cos, sin } = trig(t);
    return {
      u: s.a * cos,
      w: s.b * sin,
      axisFactor: Math.abs(cos),
      offset: (sin * sin) / (1 + Math.abs(cos)),
    };
  }
  const h = Math.hypot(1, t);
  return {
    u: branch * s.a * h,
    w: s.b * t,
    axisFactor: h,
    offset: (t * t) / (h + 1),
  };
}
// Drawing may use a larger parameter interval than the mobile editor.
export function curvePoint(s: UsableShape, t: number, branch: Branch) {
  const { u, w } = parameterAt(s, t, branch);
  return orient(s.axis, u, w);
}

function focusPoint(s: UsableShape, t: number, branch: Branch) {
  const { u, w, axisFactor, offset } = parameterAt(s, t, branch);
  const { a, b, c, axis } = s,
    ellipse = s.kind === "ellipse";
  // For an ellipse, the nearer distance is a−c|cos θ|. For a hyperbola,
  // it is c√(1+t²)−a. Both are sums of nonnegative terms below.
  const near = s.gap + c * offset;
  const far = a + c * axisFactor;
  const d1 = u < 0 ? near : far,
    d2 = u < 0 ? far : near;
  const side = u < 0 ? -1 : 1;
  const foot =
    s.directrix === null ? null : orient(axis, side * s.directrix, w);
  const directrixDistance = c ? (a * s.gap) / c + a * offset : null;
  // Triangle area and angle are derived independently from the height
  // and dot product. Do not give a collinear triple a triangle angle.
  const area = c * Math.abs(w);
  const z = ellipse ? w / b : t;
  const dot = (ellipse ? 1 : -1) * (b * b - (c * z) ** 2);
  const triangle =
    area > 0
      ? {
          area,
          perimeter: d1 + d2 + 2 * c,
          angle: (Math.atan2(2 * area, dot) * 180) / Math.PI,
        }
      : null;
  return {
    p: orient(axis, u, w),
    u,
    w,
    d1,
    d2,
    focusDistance: near,
    side,
    invariant: 2 * a,
    triangle,
    foot,
    directrixDistance,
  };
}

export function validConicParameter(kind: ConicKind, t: number) {
  return (
    Number.isFinite(t) &&
    onGrid(t) === t &&
    Math.abs(t) <= (kind === "ellipse" ? 360 : 4)
  );
}
export function solveConic(
  kind: ConicKind,
  axis: ConicAxis,
  values: readonly number[],
  branch: Branch = 1,
) {
  if (
    values.length !== 3 ||
    !validConicParameter(kind, values[2]) ||
    (branch !== -1 && branch !== 1)
  )
    throw new RangeError("请检查半轴、动点参数和双曲线分支。");
  const [a, b, parameter] = values;
  const shape = conicShape(kind, axis, a, b);
  return {
    shape,
    parameter,
    branch,
    point: shape.usable ? focusPoint(shape, parameter, branch) : null,
  };
}
export type ConicState = ReturnType<typeof solveConic>;

// A drag is converted back to a curve parameter, never to independent x/y
// coordinates. The ellipse uses the direction in its scaled unit circle.
export function projectConic(state: ConicState, target: Vec) {
  const { shape: s } = state;
  if (!s.usable || !Number.isFinite(target.x) || !Number.isFinite(target.y))
    return null;
  const { x: u, y: w } = localCoordinates(s.axis, target);
  if (s.kind === "ellipse") {
    if (!u && !w) return { parameter: state.parameter, branch: state.branch };
    const angle = (Math.atan2(w / s.b, u / s.a) * 180) / Math.PI;
    const nearest = angle + 360 * Math.round((state.parameter - angle) / 360);
    return {
      parameter: onGrid(Math.abs(nearest) > 360 ? angle : nearest),
      branch: state.branch,
    };
  }
  // On the nearer branch minimise the squared distance to the pointer.
  // For t ≥ 0 the derivative has the sign of
  // t(a²+b²−a|u|/√(1+t²)) − b|w|. The bracket is increasing, so
  // after it reaches zero there is at most one positive crossing.
  const branch: Branch = u === 0 ? state.branch : u < 0 ? -1 : 1;
  const { a, b } = s;
  let l = 0,
    r = 4;
  for (let i = 0; i < 48; i++) {
    const t = (l + r) / 2;
    if (
      t * (a * a + b * b - (a * Math.abs(u)) / Math.hypot(1, t)) <
      b * Math.abs(w)
    )
      l = t;
    else r = t;
  }
  return {
    parameter: onGrid(
      ((w < 0 || (w === 0 && state.parameter < 0) ? -1 : 1) * (l + r)) / 2,
    ),
    branch,
  };
}

export function sweepBounds(s: ConicShape) {
  if (!s.usable) return null;
  const low = Math.max(0.000001, onGrid(0.1 * s.a));
  const high = s.kind === "ellipse" ? s.a : Math.min(100, onGrid(2 * s.a));
  if (high <= low) return null;
  return s.kind === "ellipse"
    ? { from: high, to: low }
    : { from: low, to: high };
}
export function motionFrame(
  s: ConicState,
  mode: ConicMotion,
  progress: number,
) {
  if (!s.shape.usable || !(progress >= 0 && progress <= 1))
    throw new RangeError("请先设置有效半轴，演示进度必须在 0 与 1 之间。");
  const { shape, parameter, branch } = s;
  const ellipse = shape.kind === "ellipse";
  if (mode === "eccentricity") {
    const bounds = sweepBounds(shape);
    if (!bounds)
      throw new RangeError("当前刻度下没有第二个正半轴值，请增大 a。");
    // With a fixed, e² varies linearly with b². Only the six-place
    // length submitted to the normal solver is used for a displayed frame.
    const b = onGrid(
      Math.sqrt((1 - progress) * bounds.from ** 2 + progress * bounds.to ** 2),
    );
    return { b, branch, parameter };
  }
  if (ellipse) return { b: shape.b, branch, parameter: onGrid(progress * 360) };
  const opposite: Branch = branch === 1 ? -1 : 1;
  const first = progress <= 0.5;
  const local = 2 * progress - (first ? 0 : 1);
  return {
    b: shape.b,
    branch: first ? branch : opposite,
    parameter: onGrid((2 * local - 1) * traceLimit),
  };
}
