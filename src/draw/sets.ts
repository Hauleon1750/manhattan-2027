import type { Interval } from "../math/sets.ts";
import { contains, empty } from "../math/sets.ts";
import { line, dot, label, svg, blue, rust, green } from "./svg.ts";
export function scale(width: number) {
  const unit = (width - 64) / 20;
  return {
    x: (value: number) => 46 + (value + 10) * unit,
    value: (x: number) =>
      Math.min(10, Math.max(-10, Math.round((x - 46) / unit) - 10)),
    y: (row: number) => 38 + row * 59,
  };
}
// The numeric scale belongs to the caller. Finite endpoints use the same
// open/closed markers on the draggable axis and the inequality sign chart.
export function intervalRow(
  items: Interval[],
  x: (value: number) => number,
  y: number,
  color: string,
  marks: number[] = [],
) {
  const points = new Set(marks);
  let drawing = "";
  for (const item of items) {
    if (empty(item)) continue;
    const { l, r } = item;
    if (l < r) drawing += line(x(l), y, x(r), y, color, 4);
    for (const end of [l, r]) {
      if (Number.isFinite(end)) points.add(end);
      else {
        const dx = end < 0 ? 7 : -7;
        drawing += `<path class="ray" d="M${x(end) + dx} ${y - 5}L${x(end)} ${y}l${dx} 5" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/>`;
      }
    }
  }
  for (const end of points)
    drawing += dot(
      x(end),
      y,
      color,
      items.some((item) => contains(item, end)),
    );
  return drawing;
}

export function numberLine(
  w: number,
  a: Interval,
  b: Interval,
  out: Interval[],
) {
  const { x, y: rowY } = scale(w);
  let s = "";
  for (let k = -10; k <= 10; k++) {
    const tick = k % (w < 520 ? 2 : 1) === 0;
    s +=
      line(x(k), 21, x(k), 189, "var(--grid)") +
      line(x(k), 186, x(k), tick ? 195 : 192);
    if (tick) s += label(x(k), 213, k);
  }
  s +=
    line(28, 189, w - 6, 189) +
    '<path d="M' +
    (w - 11) +
    ' 185l5 4-5 4" stroke="var(--axis)"/>';
  function row(items: Interval[], i: number, title: string, col: string) {
    const y = rowY(i);
    s +=
      label(17, y + 5, title, col, 15) +
      line(35, y, w - 7, y, "var(--grid)", 1, "3 3");
    if (!items.length || items.every(empty))
      s += label(w / 2, y + 6, "∅", col, 20);
    s += intervalRow(items, x, y, col);
    if (i < 2) {
      for (const item of items) {
        if (empty(item)) continue;
        const { l, r } = item;
        const spread = r !== l && x(r) - x(l) < 32 ? 7 : 0;
        s += label(x(l) - spread, y - 13, l, col);
        if (r !== l) s += label(x(r) + spread, y - 13, r, col);
      }
    }
  }
  row([a], 0, "A", blue);
  row([b], 1, "B", rust);
  row(out, 2, "解", green);
  return svg(w, 224, s, "集合 A、集合 B 与运算结果的数轴");
}
export function setPreview() {
  let s = line(10, 112, 233, 112) + '<path d="M227 108l6 4-6 4"/>';
  for (let i = -4; i <= 4; i++)
    s +=
      line(118 + i * 23, 107, 118 + i * 23, 113) + label(118 + i * 23, 130, i);
  for (const [l, r, y, col, title] of [
    [49, 141, 45, blue, "A"],
    [95, 187, 81, rust, "B"],
  ] as const) {
    s +=
      line(l, y, r, y, col, 3) +
      line(l, y, l, 111, col, 1, "3 3") +
      line(r, y, r, 111, col, 1, "3 3") +
      dot(l, y, col, title === "A") +
      dot(r, y, col, title === "B") +
      label((l + r) / 2 + (title === "B" ? 14 : 0), y - 10, title, col, 17);
  }
  return svg(242, 154, s, "两个区间在数轴上的投影");
}
