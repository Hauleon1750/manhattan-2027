export type Solution = {
  kind: string;
  roots: number[] | "all";
  delta?: number;
  vertex?: [number, number];
};
// The plotted and algebraic solutions share the same six-place input grid.
export function coefficientTicks(a: number, b: number, c: number) {
  return [a, b, c].map((n) => Math.round(n * 1e6));
}
export function solve(a: number, b: number, c: number): Solution {
  // Keep the same integer scale through the root divisions. Converting
  // coefficients back to decimals first can move an open endpoint by one ulp.
  const [A, B, C] = coefficientTicks(a, b, c);
  if (A === 0) {
    if (B === 0)
      return {
        kind: C === 0 ? "零函数" : "常数函数",
        roots: C === 0 ? "all" : [],
      };
    return { kind: "一次函数", roots: [C === 0 ? 0 : -C / B] };
  }
  const D = BigInt(B) ** 2n - 4n * BigInt(A) * BigInt(C);
  const delta = Number(D) / 1e12;
  const vertex: [number, number] = [
    B === 0 ? 0 : -B / (2 * A),
    D === 0n ? 0 : -Number(D) / (4e6 * A),
  ];
  let roots: number[] = [];
  if (D === 0n) roots = [vertex[0]];
  if (D > 0n) {
    // Avoid subtracting nearly equal numbers in the smaller root.
    const q = -0.5 * (B + (B < 0 ? -1 : 1) * Math.sqrt(Number(D)));
    roots = [q / A, C === 0 ? 0 : C / q].sort((x, y) => x - y);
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
