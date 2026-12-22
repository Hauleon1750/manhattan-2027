export type Solution = {
  kind: string;
  roots: number[] | "all";
  delta?: number;
  vertex?: [number, number];
};
// Inputs are bounded to six decimal places. Determine the sign before rounding.
export function solve(a: number, b: number, c: number): Solution {
  if (a === 0) {
    if (b === 0)
      return {
        kind: c === 0 ? "零函数" : "常数函数",
        roots: c === 0 ? "all" : [],
      };
    return { kind: "一次函数", roots: [c === 0 ? 0 : -c / b] };
  }
  const [A, B, C] = [a, b, c].map((n) => BigInt(Math.round(n * 1e6)));
  const D = B * B - 4n * A * C;
  const delta = Number(D) / 1e12;
  const vertex: [number, number] = [
    B === 0n ? 0 : -Number(B) / (2 * Number(A)),
    D === 0n ? 0 : -delta / (4 * a),
  ];
  let roots: number[] = [];
  if (D === 0n) roots = [vertex[0]];
  if (D > 0n) {
    // Avoid subtracting nearly equal numbers in the smaller root.
    const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(delta));
    roots = [q / a, c === 0 ? 0 : c / q].sort((x, y) => x - y);
  }
  return { kind: a > 0 ? "开口向上" : "开口向下", delta, vertex, roots };
}
export function fmt(x: number) {
  return String(Number(x.toPrecision(12)));
}
export function equation(a: number, b: number, c: number) {
  return "y = " + polynomial(a, b, c);
}
export function polynomial(a: number, b: number, c: number) {
  let s = "";
  for (const [i, n] of [a, b, c].entries()) {
    if (!n) continue;
    s += n < 0 ? (s ? " − " : "−") : s ? " + " : "";
    s +=
      (Math.abs(n) === 1 && i !== 2 ? "" : Math.abs(n).toString()) +
      ["x²", "x", ""][i];
  }
  return s || "0";
}
