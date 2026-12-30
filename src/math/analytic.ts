import { fraction, validInput, v, type Vec } from "./vectors.ts";

// Coordinates use the same six-place grid as plane vectors. Squared
// distances need twelve places. All predicates stay on the integer grid.
export const micro = 1_000_000n;
const unit2 = micro * micro;
function coords(p: Vec) {
  if (!validInput(p.x) || !validInput(p.y))
    throw new RangeError("坐标限 −100 到 100，最多六位小数。");
  return [
    BigInt(Math.round(p.x * 1e6)),
    BigInt(Math.round(p.y * 1e6)),
  ] as const;
}
const sq = (n: bigint) => n * n;
const abs = (n: bigint) => (n < 0n ? -n : n);
function gcd(a: bigint, b: bigint) {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
const ratio = (n: bigint, d: bigint) => Number(n) / Number(d);
const length = (square: bigint) => Math.sqrt(ratio(square, unit2));

// Evaluate (n + m√r)/d without losing the smaller root when the two
// terms have opposite signs. The conjugate numerator remains exact.
export function surdValue(n: bigint, m: bigint, r: bigint, d: bigint) {
  if (r < 0n || !d) throw new RangeError("根号内必须非负，分母不能为零。");
  const u = Number(n),
    w = Number(m) * Math.sqrt(Number(r));
  if (n * m < 0n) return ratio(sq(n) - sq(m) * r, d) / (u - w) || 0;
  return (u + w) / Number(d) || 0;
}

// Primitive integer coefficients, with the first non-zero one positive.
// a x + b y + c = 0. A missing intercept also covers a coincident axis.
export function integerLine(a: bigint, b: bigint, c: bigint) {
  if (!a && !b) return null;
  const factor = gcd(gcd(a, b), c) * ((a || b) < 0n ? -1n : 1n);
  a /= factor;
  b /= factor;
  c /= factor;
  const angle =
    a === 0n ? 0 : (Math.atan2(Number(a), -Number(b)) * 180) / Math.PI;
  return {
    a,
    b,
    c,
    angle,
    slope: b ? fraction(-a, b) : null,
    xIntercept: a ? fraction(-c, a) : null,
    yIntercept: b ? fraction(-c, b) : null,
  };
}
export type Line = NonNullable<ReturnType<typeof integerLine>>;
export function lineThrough(p: Vec, q: Vec) {
  const [x, y] = coords(p),
    [u, w] = coords(q);
  return integerLine((y - w) * micro, (u - x) * micro, x * w - u * y);
}

export function projectPoint(line: Line, p: Vec) {
  const { a, b, c } = line;
  const [x, y] = coords(p),
    norm2 = sq(a) + sq(b);
  const delta = a * x + b * y + c * micro;
  const nx = x * norm2 - a * delta,
    ny = y * norm2 - b * delta,
    den = micro * norm2;
  return {
    foot: v(ratio(nx, den), ratio(ny, den)),
    distance: Math.sqrt(ratio(sq(delta), unit2 * norm2)),
    delta,
    norm2,
    nx,
    ny,
    den,
  };
}

export function intersectLines(l: Line | null, m: Line | null) {
  const none: Vec[] = [];
  if (!l || !m)
    return { kind: "invalid" as const, points: none, distance: null };
  const det = l.a * m.b - l.b * m.a;
  const x = l.b * m.c - l.c * m.b,
    y = l.c * m.a - l.a * m.c;
  if (!det) {
    if (!x && !y)
      return { kind: "coincident" as const, points: none, distance: 0 };
    const distance =
      Math.abs(ratio(m.a ? y : x, m.a || m.b)) /
      Math.hypot(Number(l.a), Number(l.b));
    return { kind: "parallel" as const, points: none, distance };
  }
  const normalDot = l.a * m.a + l.b * m.b;
  return {
    kind:
      normalDot === 0n ? ("perpendicular" as const) : ("intersect" as const),
    points: [v(ratio(x, det), ratio(y, det))],
    distance: 0,
    det,
    normalDot,
  };
}

export function radiusSquare(r: number) {
  if (!validInput(r) || r < 0 || r > 10)
    throw new RangeError("半径限 0 到 10，最多六位小数。");
  return Math.round(r * 1e6) ** 2 / 1e12;
}
export const validSquare = (n: number) =>
  Number.isFinite(n) && Math.abs(n) <= 100 && Math.round(n * 1e12) / 1e12 === n;

export function circleAt(center: Vec, square: number) {
  const [x, y] = coords(center);
  if (!validSquare(square))
    throw new RangeError("半径平方限 −100 到 100，最多十二位小数。");
  const q = BigInt(Math.round(square * 1e12));
  return {
    center,
    square,
    q,
    kind:
      q < 0n
        ? ("empty" as const)
        : q === 0n
          ? ("point" as const)
          : ("circle" as const),
    radius: q < 0n ? null : length(q),
    // x² + y² + D x + E y + F = 0; D and E are in millionths, F in trillionths.
    general: [-2n * x, -2n * y, sq(x) + sq(y) - q] as const,
  };
}
export type Circle = ReturnType<typeof circleAt>;

interface Cut {
  points: Vec[];
  foot: Vec | null;
  distance: number | null;
  chord: number | null;
}
function uncut(): Cut {
  return { points: [], foot: null, distance: null, chord: null };
}

export function intersectLineCircle(l: Line | null, c: Circle) {
  if (!l) return { ...uncut(), kind: "invalid" as const };
  if (c.q < 0n) return { ...uncut(), kind: "empty" as const };
  const h = projectPoint(l, c.center);
  const { foot, distance, delta, norm2, nx, ny, den } = h;
  const info = { ...uncut(), foot, distance };
  if (c.q === 0n)
    return {
      ...info,
      kind: delta ? ("pointOff" as const) : ("pointOn" as const),
      points: delta ? [] : [c.center],
    };
  // gap / (10¹² (a² + b²)) is the squared half-chord.
  const gap = c.q * norm2 - sq(delta);
  if (gap < 0n) return { ...info, kind: "separate" as const };
  if (!gap) return { ...info, kind: "tangent" as const, points: [foot] };
  const points = [1n, -1n].map((s) =>
    v(surdValue(nx, -s * l.b, gap, den), surdValue(ny, s * l.a, gap, den)),
  );
  return {
    ...info,
    kind: "secant" as const,
    points,
    chord: 2 * Math.sqrt(ratio(gap, unit2 * norm2)),
  };
}

function displacement(p: Vec, o: Vec) {
  const [x, y] = coords(p),
    [u, w] = coords(o);
  const dx = x - u,
    dy = y - w;
  return { dx, dy, d2: sq(dx) + sq(dy), cx: u, cy: w };
}

export function intersectCircles(c: Circle, t: Circle) {
  const { d2 } = displacement(t.center, c.center);
  const info = { ...uncut(), distance: length(d2), axis: null };
  if (c.q < 0n || t.q < 0n) return { ...info, kind: "empty" as const };
  if (c.q === 0n || t.q === 0n) {
    const point = c.q ? t.center : c.center;
    // This includes the case of two point sets, equal or distinct.
    const on = d2 === c.q + t.q;
    return {
      ...info,
      kind: on ? ("pointOn" as const) : ("pointOff" as const),
      points: on ? [point] : [],
    };
  }
  if (!d2)
    return {
      ...info,
      kind: c.q === t.q ? ("coincident" as const) : ("concentric" as const),
    };
  // Squaring once compares d²−r₁²−r₂² to ±2r₁r₂. The sign is
  // essential to distinguish inner and outer tangency.
  const u = d2 - c.q - t.q;
  const gap = 4n * c.q * t.q - sq(u);
  if (gap < 0n)
    return {
      ...info,
      kind: u > 0n ? ("separate" as const) : ("contained" as const),
    };
  const [a, b, h] = c.general,
    [e, f, k] = t.general;
  const axis = integerLine((a - e) * micro, (b - f) * micro, h - k)!;
  const { points, foot, chord } = intersectLineCircle(axis, c);
  return {
    ...info,
    axis,
    points,
    foot,
    chord,
    kind:
      gap > 0n
        ? ("secant" as const)
        : u > 0n
          ? ("external" as const)
          : ("internal" as const),
  };
}

// Exact rational contact equations are available when the radical is
// integral. Do not promote a rounded floating square root to a perfect square.
export function perfectRoot(n: bigint) {
  if (n < 0n) return null;
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  while (true) {
    const y = (x + n / x) / 2n;
    if (y >= x) return x * x === n ? x : null;
    x = y;
  }
}

// The radius to a point of contact T is normal to the desired line.
// Solve (A−C)·(T−C) = r² together with |T−C|² = r². Evaluate
// T and T−C separately to preserve small components near the axes.
export function tangentLines(p: Vec, c: Circle) {
  const { dx, dy, d2, cx, cy } = displacement(p, c.center);
  const points: Vec[] = [],
    lines: { normal: Vec; through: Vec; exact: Line | null }[] = [];
  const info = {
    points,
    lines,
    length: null,
    distance: length(d2),
    contact: null,
    d2,
  };
  if (c.q < 0n) return { ...info, kind: "empty" as const };
  if (!c.q) return { ...info, kind: "point" as const };
  const diff = d2 - c.q;
  if (diff < 0n) return { ...info, kind: "inside" as const };
  const root = c.q * diff,
    den = micro * d2;
  const radical = perfectRoot(root);
  const contact = integerLine(
    dx * micro,
    dy * micro,
    -(dx * cx + dy * cy + c.q),
  );
  for (const sign of diff === 0n ? [1n] : [1n, -1n]) {
    const at = (z: bigint, x: bigint, y: bigint) =>
      surdValue(z * d2 + c.q * x, sign * y, root, den);
    const normal = v(at(0n, dx, -dy), at(0n, dy, dx));
    points.push(v(at(cx, dx, -dy), at(cy, dy, dx)));
    let exact: Line | null = null;
    if (radical !== null) {
      const nx = c.q * dx - sign * dy * radical,
        ny = c.q * dy + sign * dx * radical;
      exact = integerLine(
        nx * micro,
        ny * micro,
        -nx * (cx + dx) - ny * (cy + dy),
      );
    }
    lines.push({ normal, through: p, exact });
  }
  return {
    ...info,
    kind: diff ? ("outside" as const) : ("on" as const),
    length: length(diff),
    contact,
  };
}
