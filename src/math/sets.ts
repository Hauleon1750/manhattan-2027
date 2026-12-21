export type Interval = { l: number; r: number; lc: boolean; rc: boolean };
export const ops = ["交集", "并集", "A 差 B", "B 差 A"] as const;
export const signs = ["A ∩ B", "A ∪ B", "A ∖ B", "B ∖ A"];
export function contains(i: Interval, x: number) {
  return (x > i.l || (x === i.l && i.lc)) && (x < i.r || (x === i.r && i.rc));
}
export function empty(i: Interval) {
  return i.l > i.r || (i.l === i.r && !(i.lc && i.rc));
}
export function intervalText(i: Interval) {
  if (empty(i)) return "∅";
  if (i.l === i.r) return "{" + i.l + "}";
  return (i.lc ? "[" : "(") + i.l + ", " + i.r + (i.rc ? "]" : ")");
}
// Endpoints and the open cells between them form a partition.
// Membership is constant on each cell, including when endpoints coincide.
export function combine(a: Interval, b: Interval, op: number): Interval[] {
  const xs = [...new Set([a.l, a.r, b.l, b.r])].sort((x, y) => x - y);
  const result: Interval[] = [];
  function add(l: number, r: number, closed: boolean) {
    const inCell = (i: Interval) =>
      closed ? contains(i, l) : i.l <= l && i.r >= r;
    const A = inCell(a),
      B = inCell(b);
    if (![A && B, A || B, A && !B, B && !A][op]) return;
    const prev = result.at(-1);
    if (prev && prev.r === l && (prev.rc || closed)) {
      prev.r = r;
      prev.rc = closed;
    } else result.push({ l, r, lc: closed, rc: closed });
  }
  xs.forEach((x, i) => {
    if (i) add(xs[i - 1], x, false);
    add(x, x, true);
  });
  return result;
}
