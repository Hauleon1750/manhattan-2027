export type Vec = Readonly<{ x: number; y: number }>;
export type VectorMode =
  "add" | "subtract" | "scale" | "translate" | "unit" | "combine" | "decompose";
export const v = (x: number, y: number): Vec => ({
  x: x === 0 ? 0 : x,
  y: y === 0 ? 0 : y,
});
export const origin = v(0, 0);
export const isZero = (p: Vec) => p.x === 0 && p.y === 0;
export const negative = (p: Vec) => v(-p.x, -p.y);
const ticks = 1_000_000;
const integer = (n: number) => BigInt(Math.round(n * ticks));
const decimal = (n: bigint) => Number(n) / (ticks * ticks);
export const validInput = (n: number) =>
  Number.isFinite(n) &&
  Math.abs(n) <= 100 &&
  Math.round(n * ticks) / ticks === n;

export function measure(p: Vec) {
  const norm = Math.hypot(p.x, p.y);
  const angle = (Math.atan2(p.y, p.x) * 180) / Math.PI;
  return {
    norm,
    // A tiny negative angle can round to 360 after adding a full turn.
    direction: isZero(p)
      ? null
      : angle < 0
        ? Math.min(360 - Number.EPSILON * 360, angle + 360)
        : angle,
    signs: [Math.sign(p.x), Math.sign(p.y)],
  };
}
export function unitVector(p: Vec) {
  const { norm } = measure(p);
  return norm ? v(p.x / norm, p.y / norm) : null;
}

// Use original six-place inputs for equality of products. The last unit of
// the determinant represents 10⁻¹² and can affect whether a basis exists.
export function determinant(a: Vec, b: Vec) {
  return integer(a.x) * integer(b.y) - integer(a.y) * integer(b.x);
}
export function relation(a: Vec, b: Vec) {
  const det = determinant(a, b);
  const classify = () => {
    if (det !== 0n) return "independent";
    if (isZero(a) && isZero(b)) return "bothZero";
    if (isZero(a) || isZero(b)) return "oneZero";
    if (a.x === b.x && a.y === b.y) return "equal";
    if (a.x === -b.x && a.y === -b.y) return "opposite";
    return (
      a.x !== 0
        ? Math.sign(a.x) === Math.sign(b.x)
        : Math.sign(a.y) === Math.sign(b.y)
    )
      ? "same"
      : "reverse";
  };
  return { kind: classify(), collinear: det === 0n, det } as const;
}

export function fraction(num: bigint, den: bigint) {
  if (den === 0n) throw new RangeError("分母不能为零。");
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  let u = num < 0n ? -num : num,
    w = den;
  while (w) {
    [u, w] = [w, u % w];
  }
  num /= u;
  den /= u;
  return { num, den, value: Number(num) / Number(den) };
}
export type Fraction = ReturnType<typeof fraction>;
export function decompose(a: Vec, b: Vec, target: Vec) {
  const det = determinant(a, b);
  if (det === 0n) {
    const nonzero = isZero(a) ? b : a;
    const possible = isZero(nonzero)
      ? isZero(target)
      : determinant(nonzero, target) === 0n;
    if (!possible) return { kind: "none" as const };
    // One witness, not a unique decomposition. Fix the free coefficient
    // to zero and divide only by a known nonzero component.
    const index = nonzero.x ? "x" : "y";
    const zero = fraction(0n, 1n);
    const k = isZero(nonzero)
      ? zero
      : fraction(integer(target[index]), integer(nonzero[index]));
    return {
      kind: "many" as const,
      lambda: isZero(a) ? zero : k,
      mu: isZero(a) ? k : zero,
    };
  }
  return {
    kind: "unique" as const,
    lambda: fraction(determinant(target, b), det),
    mu: fraction(determinant(a, target), det),
  };
}

export function combination(a: Vec, b: Vec, lambda: number, mu: number) {
  const l = integer(lambda),
    m = integer(mu);
  const ax = l * integer(a.x),
    ay = l * integer(a.y),
    bx = m * integer(b.x),
    by = m * integer(b.y);
  // Add before converting to floating point. Do not cancel rounded products.
  return {
    first: v(decimal(ax), decimal(ay)),
    second: v(decimal(bx), decimal(by)),
    c: v(decimal(ax + bx), decimal(ay + by)),
    // Preserve 10⁻¹² units for equality signs. Above 2⁵³ the values used
    // for plotting may have already lost the last decimal digit.
    units: {
      first: { x: ax, y: ay },
      second: { x: bx, y: by },
      c: { x: ax + bx, y: ay + by },
    },
  };
}
function byFraction(p: Vec, q: Fraction) {
  const component = (n: number) =>
    Number(integer(n) * q.num) / Number(q.den) / ticks;
  return v(component(p.x), component(p.y));
}

export function solveVectors(mode: VectorMode, values: readonly number[]) {
  if (values.length !== 8 || !values.every(validInput))
    throw new RangeError("请输入八个 −100 到 100 的数，最多六位小数。");
  const [x, y, u, w, lambda, mu, s, t] = values;
  const a = v(x, y),
    b = v(u, w),
    target = v(s, t);
  const basis = decompose(a, b, target),
    rel = relation(a, b);
  const sum = combination(a, b, 1, 1);
  function operation() {
    switch (mode) {
      case "add":
        return sum;
      case "subtract":
        return combination(a, b, 1, -1);
      case "scale":
        return combination(a, b, lambda, 0);
      case "combine":
        return combination(a, b, lambda, mu);
      case "translate":
        return { first: a, second: b, c: a };
      case "unit":
        return { first: a, second: origin, c: unitVector(a) };
      case "decompose":
        // The entered target is authoritative even for ill-conditioned bases.
        return basis.kind === "unique"
          ? {
              first: byFraction(a, basis.lambda),
              second: byFraction(b, basis.mu),
              c: target,
            }
          : { first: null, second: null, c: target };
    }
  }
  return {
    mode,
    a,
    b,
    lambda,
    mu,
    target,
    basis,
    rel,
    destination: sum.c,
    ...operation(),
  };
}
export type VectorState = ReturnType<typeof solveVectors>;
