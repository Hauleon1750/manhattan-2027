// Input coefficients and decimal angles are exact millionths. Keep 48 places
// through cancellation and convert only the final sum to a plotting number.
const input = 1_000_000n;
const scale = 10n ** 48n;
const pi = 3141592653589793238462643383279502884197169399375n;
const ticks = (value: number) => BigInt(Math.round(value * 1e6));
const unscale = (n: bigint) => Number(String(n) + "e-54");

// sin(π p/q), q > 0. Reduce in integers before multiplying by π so that
// multiples of π, π/2 and π/6 with rational sine are represented exactly.
function sinPi(p: bigint, q: bigint) {
  let r = p % (2n * q);
  if (r > q) r -= 2n * q;
  if (r < -q) r += 2n * q;
  const sign = r < 0n ? -1n : 1n;
  r *= sign;
  if (2n * r > q) r = q - r;
  if (!r) return 0n;
  if (2n * r === q) return sign * scale;
  if (6n * r === q) return sign * (scale / 2n);

  // The terms decrease on [0, π/2]. Stop when the next term is smaller
  // than the fixed-point unit, not when the final answer looks small.
  const x = (r * pi) / q;
  const square = (x * x) / scale;
  let term = x;
  let sum = x;
  for (let k = 2n; term; k += 2n) {
    term = (-term * square) / (scale * k * (k + 1n));
    sum += term;
  }
  return sign * sum;
}

// offset + c cos θ + s sin θ with θ in degrees.
export function angleSum(theta: number, offset: number, c: number, s = 0) {
  const p = ticks(theta);
  const q = 180n * input;
  let sum = ticks(offset) * scale;
  if (c) sum += ticks(c) * sinPi(q / 2n - p, q);
  if (s) sum += ticks(s) * sinPi(p, q);
  return unscale(sum);
}

// A phase is either a decimal in radians or the symbolic fraction pπ/q.
export function constantSine(
  a: number,
  phase: number | { p: number; q: number },
  k: number,
) {
  if (!a || !phase) return { value: k || 0, exact: true };
  if (typeof phase === "number") {
    const value = a * Math.sin(phase) + k;
    // Use the native decimal-radian path when the conditioning leaves
    // at least 12 significant digits. This switches precision only; it
    // never classifies a small number as zero or as an exact value.
    const error =
      Number.EPSILON * (Math.abs(k) + Math.abs(a) * (2 + Math.abs(phase)));
    if (Math.abs(value) > 1e12 * error) return { value, exact: false };
  }
  const sin =
    typeof phase === "number"
      ? sinPi(ticks(phase) * (scale / input), pi)
      : sinPi(BigInt(phase.p), BigInt(phase.q));
  return {
    value: unscale(ticks(k) * scale + ticks(a) * sin),
    exact: typeof phase !== "number" && (2n * sin) % scale === 0n,
  };
}
