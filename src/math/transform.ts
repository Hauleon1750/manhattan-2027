import { fmt } from "./curve.ts";

export type Family = "square" | "absolute";
export type Parameters = [h: number, k: number, b: number, a: number];
export const defaults = [2, -1, 1, 1] as const;
type Point = [number, number];
export type Transform = {
  family: Family;
  h: number;
  k: number;
  b: number;
  a: number;
  vertex: Point | null;
  point: Point | null;
  coincident: boolean;
};

const unit = 1_000_000n;
function scaled(x: number) {
  const n = Math.round(x * 1e6);
  if (!Number.isFinite(x) || Math.abs(x) > 100 || n / 1e6 !== x)
    throw new RangeError("参数限 −100 到 100，最多六位小数。");
  return BigInt(n);
}

// g(x) = a f(b(x − h)) + k. Keep integer arithmetic through cancellation
// in h + 1/b and k + a, and compare the two curves before display rounding.
export function transform(
  family: Family,
  [h, k, b, a]: readonly [...Parameters],
): Transform {
  const H = scaled(h),
    K = scaled(k),
    B = scaled(b),
    A = scaled(a);
  const magnitude = B < 0n ? -B : B;
  const coincident =
    h === 0 &&
    k === 0 &&
    (family === "square"
      ? A * B * B === unit ** 3n
      : A * magnitude === unit ** 2n);
  const numerator = H * B + unit * unit;
  return {
    family,
    h,
    k,
    b,
    a,
    coincident,
    vertex: a && b ? [h, k] : null,
    // The point (1,1) has no preimage when every input to f is zero.
    point: b
      ? [
          numerator === 0n ? 0 : Number(numerator) / Number(B * unit),
          Number(K + A) / 1e6,
        ]
      : null,
  };
}

export function valueAt({ family, h, k, b, a }: Transform, x: number) {
  if (!a || !b) return k;
  const u = b * (x - h);
  return a * (family === "square" ? u * u : Math.abs(u)) + k;
}

// Reflect the complete graph, including its translation.
export function reflect([h, k, b, a]: Parameters, axis: "x" | "y"): Parameters {
  return axis === "x" ? [h, -k || 0, b, -a || 0] : [-h || 0, k, -b || 0, a];
}

export function numberText(n: number) {
  return fmt(n).replace("-", "−");
}

// A horizontal line is invariant under horizontal shifts, but its marked
// image of (1, 1) still has abscissa h + 1/b whenever b is nonzero.
export function translation({ h, k, point, vertex }: Transform) {
  const moves = [];
  if (h && point)
    moves.push(
      (vertex ? "" : "◇ ") +
        (h > 0 ? "右移 " : "左移 ") +
        numberText(Math.abs(h)),
    );
  if (k) moves.push((k > 0 ? "上移 " : "下移 ") + numberText(Math.abs(k)));
  return moves.join("，") || "不平移";
}

function offset(n: number) {
  return n === 0 ? "" : (n > 0 ? " + " : " − ") + fmt(Math.abs(n));
}
function factor(n: number) {
  return n === 1 ? "" : n === -1 ? "−" : numberText(n);
}
export function shiftedX(h: number) {
  return "x" + offset(-h);
}
export function baseFormula(family: Family) {
  return family === "square" ? "f(x) = x²" : "f(x) = |x|";
}

// Each term is a safe break unit. Never break a coefficient or a decimal.
export function formulaTerms({ family, h, k, b, a, vertex }: Transform) {
  const lhs = "g(x) = ";
  if (!vertex) return [lhs, numberText(k)];
  const absolute = family === "absolute";
  const open = absolute ? "|" : b === 1 ? "" : "[";
  const close = absolute ? "|" : b === 1 ? "²" : "]²";
  const x = shiftedX(h);
  const inner = h && (b !== 1 || !absolute) ? "(" + x + ")" : x;
  return [lhs, factor(a) + open, factor(b), inner + close, offset(k)].filter(
    Boolean,
  );
}
