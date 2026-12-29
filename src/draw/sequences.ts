import type { Sequence } from "../math/sequences.ts";
import { superscript } from "../math/sequences.ts";
import { blue, green, rust, line, label, svg } from "./svg.ts";

export type Chart = "dots" | "columns" | "sum";
export function sequenceFrame(
  width: number,
  height: number,
  s: Sequence,
  view: Chart,
) {
  // Scale from the whole preview once. Revealing a new term never moves the
  // preceding marks or rescales the y-axis during playback.
  const ys = s.rows.map((r) => (view === "sum" ? r.sum.value : r.term.value));
  let lo = Math.min(0, ...ys),
    hi = Math.max(0, ...ys);
  if (hi === lo) {
    lo = -1;
    hi = 1;
  }
  const exp = Math.floor(Math.log10(Math.max(-lo, hi)));
  const exponent = exp >= 3 || exp < 0 ? exp : 0;
  const multiplier = 10 ** exponent;
  // Leave room for CJK subscript fallback fonts even at fractional CSS scales.
  const top = 34,
    bottom = height - 29,
    left = 46,
    right = width - 18;
  const available = Math.max(1, Math.floor((bottom - top) / 27));
  const interval = (hi - lo) / available;
  const unit = 10 ** Math.floor(Math.log10(interval));
  const step =
    unit * ([1, 2, 2.5, 5, 10].find((v) => unit * v >= interval) ?? 10);
  const low = Math.floor(lo / step),
    high = Math.ceil(hi / step);
  const scale = (bottom - top) / ((high - low) * step);
  const zero = top + high * step * scale;
  const pitch = (right - left) / s.n;
  return {
    width,
    height,
    view,
    top,
    bottom,
    left,
    right,
    pitch,
    count: s.n,
    scale,
    zero,
    low,
    high,
    step,
    exponent,
    multiplier,
  };
}
export type SequenceFrame = ReturnType<typeof sequenceFrame>;
export function nearestTerm(f: SequenceFrame, x: number) {
  return Math.min(f.count, Math.max(1, 1 + Math.floor((x - f.left) / f.pitch)));
}
const xAt = (f: SequenceFrame, k: number) => f.left + (k - 0.5) * f.pitch;
const yAt = (f: SequenceFrame, y: number) => f.zero - y * f.scale;

function grid(f: SequenceFrame, active: number) {
  const {
    width,
    height,
    left,
    right,
    top,
    bottom,
    multiplier,
    step,
    exponent,
    pitch,
  } = f;
  const axis = f.view === "sum" ? "Sₖ" : "aₖ";
  const suffix = exponent === 0 ? "" : " × 10" + superscript(exponent);
  let html = label(left + 28, 17, axis + suffix, "var(--muted)", 12);
  const band = Math.min(44, pitch * 0.96);
  html +=
    '<rect x="' +
    (xAt(f, active) - band / 2) +
    '" y="' +
    (top - 6) +
    '" width="' +
    band +
    '" height="' +
    (bottom - top + 12) +
    '" fill="var(--sand)" stroke="none" rx="3"/>';
  for (let i = f.low; i <= f.high; i++) {
    const y = yAt(f, i * step);
    const tick = String(
      Number(((i * step) / multiplier).toPrecision(5)),
    ).replace("-", "−");
    html +=
      line(left, y, right, y, i ? "var(--grid)" : "var(--axis)") +
      label(left / 2 - 2, y + 4, tick, "var(--muted)", 12);
  }
  html += line(left, top - 5, left, bottom + 5);
  // Retain the selected index. Thin out its neighbours at narrow widths.
  const marks = [active];
  const add = (k: number) => {
    if (marks.every((v) => Math.abs(v - k) * pitch >= 24)) marks.push(k);
  };
  add(1);
  add(f.count);
  for (let k = 2; k < f.count; k++) add(k);
  for (const k of marks) {
    const x = xAt(f, k);
    if (k !== active) html += line(x, top, x, bottom, "var(--grid)");
    html += label(x, height - 7, k, k === active ? rust : "var(--muted)", 12);
  }
  return html + label(width - 6, height - 7, "k", "var(--muted)", 12);
}

export function sequenceChart(
  f: SequenceFrame,
  s: Sequence,
  active: number,
  shown: number,
) {
  const sum = f.view === "sum";
  const barWidth = Math.min(36, f.pitch * 0.58),
    radius = Math.min(4.5, f.pitch * 0.28);
  let html = grid(f, active);
  for (const row of s.rows.slice(0, shown)) {
    const { index: k } = row;
    const x = xAt(f, k);
    const current = k === active;
    const color = current ? rust : sum ? green : blue;
    const y = yAt(f, sum ? row.sum.value : row.term.value);
    const from = sum && k > 1 ? yAt(f, s.rows[k - 2].sum.value) : f.zero;
    html += '<g data-index="' + k + '" data-current="' + current + '">';
    if (f.view !== "dots") {
      html +=
        '<rect class="seq-bar" x="' +
        (x - barWidth / 2) +
        '" y="' +
        Math.min(y, from) +
        '" width="' +
        barWidth +
        '" height="' +
        Math.abs(y - from) +
        '" fill="' +
        color +
        '" fill-opacity="' +
        (current ? 0.76 : 0.43) +
        '" stroke="none"/>';
    }
    if (current && f.view === "dots")
      html += line(x, f.zero, x, y, rust, 1.4, "3 3");
    // A zero bar or a tiny addition may be shorter than a pixel. The terminal
    // dot still locates the term or the running sum without inventing height.
    html +=
      '<circle class="seq-mark" cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      radius +
      '" stroke="none" fill="' +
      color +
      '"/>';
    if (current)
      html +=
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        (radius + 2.8) +
        '" stroke="' +
        color +
        '" stroke-width="1.5"/>';
    html += "</g>";
  }
  const name =
    f.view === "dots" ? "数列散点图" : sum ? "前缀和累加图" : "数列柱状图";
  return svg(
    f.width,
    f.height,
    html,
    name + "，已显示前 " + shown + " 项，选中第 " + active + " 项",
  );
}
