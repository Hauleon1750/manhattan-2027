export type Interval = { l: number; r: number; lc: boolean; rc: boolean };
export const ops = [
  "交集",
  "并集",
  "A 差 B",
  "B 差 A",
  "A 的补集",
  "B 的补集",
] as const;
export const signs = ["A ∩ B", "A ∪ B", "A ∖ B", "B ∖ A", "ℝ ∖ A", "ℝ ∖ B"];
export function contains(i: Interval, x: number) {
  if (!Number.isFinite(x)) return false;
  return (x > i.l || (x === i.l && i.lc)) && (x < i.r || (x === i.r && i.rc));
}
export function empty(i: Interval) {
  return i.l > i.r || (i.l === i.r && !(Number.isFinite(i.l) && i.lc && i.rc));
}
export function intervalText(i: Interval) {
  return formatInterval(i, String);
}
export function formatInterval(i: Interval, format: (n: number) => string) {
  if (empty(i)) return "∅";
  if (i.l === -Infinity && i.r === Infinity) return "ℝ";
  if (i.l === i.r) return "{" + format(i.l) + "}";
  const left = i.l === -Infinity ? "(-∞" : (i.lc ? "[" : "(") + format(i.l);
  const right = i.r === Infinity ? "+∞)" : format(i.r) + (i.rc ? "]" : ")");
  return left + ", " + right;
}
// Append disjoint cells in increasing order. A shared open boundary is a gap.
export function appendCell(
  result: Interval[],
  l: number,
  r: number,
  closed: boolean,
) {
  const prev = result.at(-1);
  if (prev && prev.r === l && (prev.rc || closed)) {
    prev.r = r;
    prev.rc = closed;
  } else result.push({ l, r, lc: closed, rc: closed });
}
// Endpoints and the open cells between them form a partition.
// Membership is constant on each cell, including when endpoints coincide.
export function combine(a: Interval, b: Interval, op: number): Interval[] {
  // Partition the whole real line, including both tails for complements.
  // Infinite bounds separate cells but are never singleton elements.
  const xs = [...new Set([-Infinity, a.l, a.r, b.l, b.r, Infinity])].sort(
    (x, y) => x - y,
  );
  const result: Interval[] = [];
  function add(l: number, r: number, closed: boolean) {
    const inCell = (i: Interval) =>
      closed ? contains(i, l) : i.l <= l && i.r >= r;
    const A = inCell(a),
      B = inCell(b);
    if (![A && B, A || B, A && !B, B && !A, !A, !B][op]) return;
    appendCell(result, l, r, closed);
  }
  xs.forEach((x, i) => {
    if (i) add(xs[i - 1], x, false);
    if (Number.isFinite(x)) add(x, x, true);
  });
  return result;
}
