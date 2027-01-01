import { scale } from "./derivative.ts";

// Decimal guard digits for the few ordinates used in the tables. Never use
// these approximations for the analytic ordering, or in the plot sampler.
// Inputs a, x are integer millionths. Retain 40 decimal places through the
// subtraction and round directly from integers, not via a binary midpoint.
const S = BigInt(scale);
const places = 40;
const unit = 10n ** BigInt(places);

export function expOrdinate(a: bigint, x: bigint) {
  // |x| ≤ 5 including the stationary point. Evaluate exp(x/16) where
  // the term ratios are ≤ 5/16, then undo the reduction by four squarings.
  let sum = unit;
  let term = unit;
  for (let k = 1n; term; k++) {
    term = (term * x) / (16n * S * k);
    sum += term;
  }
  for (let i = 0; i < 4; i++) sum = (sum * sum) / unit;
  return (sum * (x - a)) / S;
}

// For 1 ≤ p/q ≤ 2, ln(p/q) = 2(z + z³/3 + …) with z=(p−q)/(p+q).
// Each power shrinks by at least a factor of nine.
function reducedLog(p: bigint, q: bigint) {
  let power = ((p - q) * unit) / (p + q);
  const square = (power * power) / unit;
  let sum = 0n;
  for (let k = 1n; power; k += 2n) {
    sum += power / k;
    power = (power * square) / unit;
  }
  return 2n * sum;
}

const logTwo = reducedLog(2n, 1n);
function logarithm(p: bigint, q: bigint) {
  if (p <= 0n || q <= 0n) throw new RangeError("对数真数须为正数。");
  let offset = 0n;
  while (p < q) {
    p *= 2n;
    offset -= logTwo;
  }
  while (p >= 2n * q) {
    q *= 2n;
    offset += logTwo;
  }
  return offset + reducedLog(p, q);
}

export function logOrdinate(a: bigint, x: bigint) {
  return logarithm(x, S) - (a * x * unit) / (S * S);
}

export function logPeak(a: bigint) {
  // x = 1/a may not lie on the decimal input grid. Keep the ratio intact.
  return logarithm(S, a) - unit;
}

export function decimalNumber(value: bigint, significant?: number) {
  if (significant === undefined) return Number(String(value) + "e-" + places);
  const magnitude = value < 0n ? -value : value;
  const remove = Math.max(0, String(magnitude).length - significant);
  const step = 10n ** BigInt(remove);
  const rounded = (magnitude + step / 2n) / step;
  const n = Number(String(rounded) + "e" + (remove - places));
  return value < 0n ? -n : n;
}
