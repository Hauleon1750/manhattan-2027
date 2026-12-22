import type { Interval } from "../math/sets.ts";
import { contains, empty, intervalText } from "../math/sets.ts";
import { line, dot, label, svg, blue, rust, green } from "./svg.ts";
export function scale(width: number) {
  // Leave space beyond ±10 so a short ray cannot cover the last tick.
  const left = 58;
  const unit = (width - left - 28) / 20;
  return {
    x: (value: number) => {
      if (value === -Infinity) return 34;
      if (value === Infinity) return width - 7;
      return left + (value + 10) * unit;
    },
    value: (x: number) =>
      Math.min(10, Math.max(-10, Math.round((x - left) / unit) - 10)),
    radius: Math.min(5, unit * 0.36),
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
  radius = 5,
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
      radius,
    );
  return drawing;
}

export function numberLine(
  w: number,
  a: Interval,
  b: Interval,
  out: Interval[],
) {
  const { x, radius, y: rowY } = scale(w);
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
    // Keep the endpoint labels clear of the row name, even with tall CJK fonts.
    const labelY = y - 18;
    s += `<g data-row="${title}">`;
    s +=
      label(17, y + 5, title, col, 15) +
      line(35, y, w - 7, y, "var(--grid)", 1, "3 3");
    if (!items.length || items.every(empty))
      s += label(w / 2, y + 6, "∅", col, 20);
    s += intervalRow(items, x, y, col, [], radius);
    for (const item of items) {
      if (empty(item)) continue;
      const { l, r } = item;
      const spread = r !== l && x(r) - x(l) < 32 ? 9 : 0;
      if (l === -Infinity) s += label(32, labelY, "−∞", col);
      else if (i < 2) s += label(x(l) - spread, labelY, l, col);
      if (r === Infinity) s += label(w - 14, labelY, "+∞", col);
      else if (i < 2 && r !== l) s += label(x(r) + spread, labelY, r, col);
      if (l === -Infinity && r === Infinity)
        s += label(w / 2, labelY, "ℝ", col, 15);
    }
    s += "</g>";
  }
  row([a], 0, "A", blue);
  row([b], 1, "B", rust);
  row(out, 2, "解", green);
  const result = out.map(intervalText).join(" ∪ ") || "∅";
  return svg(
    w,
    224,
    s,
    `集合 A 为 ${intervalText(a)}，集合 B 为 ${intervalText(b)}，运算结果为 ${result}`,
  );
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
