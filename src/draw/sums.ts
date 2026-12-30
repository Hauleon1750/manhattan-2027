import { type Study } from "../math/sums.ts";
import { superscript } from "../math/sequences.ts";
import { frameAt, type Cell, type Proof } from "../models/sums-steps.ts";
import { blue, green, rust, svg, line, label } from "./svg.ts";

// Fit the positive and negative values to readable grid limits. Scaling
// directly by max(aₖ) made every positive multiple look identical.
function limit(magnitude: number) {
  if (!magnitude) return 0;
  const exponent = magnitude.toExponential().split("e")[1];
  return [1, 2, 5, 10]
    .map((m) => Number(m + "e" + exponent))
    .find((value) => value >= magnitude)!;
}

function axisText(value: number) {
  const [m, e] = value.toExponential().split("e");
  return (
    Number(e) >= -2 && Number(e) <= 3
      ? String(value)
      : m + "×10" + superscript(Number(e))
  ).replace("-", "−");
}

export function sumFrame(
  width: number,
  height: number,
  s: Study,
  p: Proof,
  index: number,
) {
  const f = frameAt(p, index);
  const left = 46,
    right = width - 4;
  const capacity = Math.max(
    3,
    Math.floor((right - left) / (s.n > 8 ? 54 : 41)),
  );
  const visible = Math.min(capacity, p.width);
  const pitch = (right - left) / visible;
  // Keep both sides of a diagonal cancellation in view. The detailed proof
  // has every column; this window follows the current operation.
  const first = Math.min(
    p.width - visible + 1,
    Math.max(1, f.column - Math.floor(visible / 2)),
  );
  const last = first + visible - 1;
  const rowHeight = Math.min(50, (height - 65) / 3);
  const top = 3 * rowHeight + 14,
    bottom = height - 27;
  const graphLeft = 68,
    graphRight = width - 17,
    unit = (graphRight - graphLeft) / s.n;
  const values = s.rows.map((r) => r.term.value);
  const lo = -limit(-Math.min(0, ...values)),
    hi = limit(Math.max(0, ...values));
  const scale = (bottom - top) / (hi - lo || 2);
  const zero = top + (hi - lo ? hi : 1) * scale;
  return {
    ...f,
    width,
    height,
    left,
    pitch,
    first,
    last,
    rowHeight,
    top,
    bottom,
    graphLeft,
    graphRight,
    unit,
    zero,
    scale,
    lo,
    hi,
    n: s.n,
  };
}
export type SumFrame = ReturnType<typeof sumFrame>;
export const pickTerm = (f: SumFrame, x: number) =>
  Math.max(1, Math.min(f.n, Math.floor((x - f.graphLeft) / f.unit) + 1));
export const pickColumn = (f: SumFrame, x: number) =>
  Math.max(
    f.first,
    Math.min(f.last, f.first + Math.floor((x - f.left) / f.pitch)),
  );

function tile(f: SumFrame, c: Cell) {
  const x = f.left + (c.column - f.first + 0.5) * f.pitch;
  const y = 4 + (c.row + 0.5) * f.rowHeight;
  const hot = c.tone === "hot",
    crossed = c.tone === "crossed";
  const color = hot
    ? rust
    : crossed
      ? "var(--muted)"
      : c.row === 2
        ? green
        : blue;
  const w = f.pitch - 3,
    h = f.rowHeight - 3;
  const size = Math.max(
    12,
    Math.min(
      16,
      Math.floor(f.rowHeight * 0.49),
      Math.floor(w / (0.7 * c.label.length)),
    ),
  );
  const fill = hot ? "var(--sand)" : c.row === 2 ? "var(--bg)" : "var(--paper)";
  const box = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="${hot ? rust : "var(--border)"}"/>`;
  const strike = crossed
    ? `<line class="sum-cross" x1="${x - w * 0.36}" y1="${y + h * 0.28}" x2="${x + w * 0.36}" y2="${y - h * 0.28}" stroke="${rust}" stroke-width="1.8"/>`
    : "";
  return `<g data-cell="${c.row}-${c.column}" data-row="${c.row}" data-column="${c.column}" data-tone="${c.tone}" data-x="${x}" data-y="${y}">${box}${label(x, y + size * 0.33, c.label, color, size)}${strike}</g>`;
}

const cues = {
  group: ["收集含 p 的一次项", "再收集同底数的幂"],
  telescope: ["写出每项拆分后的减项", "保留没有搭档的边界项"],
  shift: ["整行乘 q，接着右移一列", "同列用上行减下行"],
  reverse: ["把上行按相反顺序重写", "检查各列的和是否相同"],
  add: ["写出每一步减去的前项", "对照每一步增加的量"],
  multiply: ["写出每一步所用的分母", "观察连乘后得到哪一项"],
  construct: ["能否消去递推里的常数？", "再写回原数列的通项"],
  recover: ["减去前面的累计和", "每一列留下一个单项"],
};
function ledger(f: SumFrame, p: Proof) {
  let out = "";
  for (let row = 0; row < 3; row++) {
    const cells = f.cells.filter(
      (c) => c.row === row && c.column >= f.first && c.column <= f.last,
    );
    const y = 4 + (row + 0.5) * f.rowHeight;
    out += label(22, y + 4, p.labels[row], "var(--muted)", 12);
    if (!cells.length) {
      const note =
        p.labels[0] === "初值" ? ["无须递推", "直接取首项"] : cues[p.method];
      out += line(
        f.left,
        y + f.rowHeight / 2 - 2,
        f.width - 4,
        y + f.rowHeight / 2 - 2,
        "var(--border)",
        1,
        "3 3",
      );
      if (row > 0)
        out += label(
          (f.left + f.width) / 2,
          y + 4,
          note[row - 1],
          "var(--muted)",
          12,
        );
      continue;
    }
    const shift = row === 1 && f.phase === "align" ? ' class="sum-shift"' : "";
    out += "<g" + shift + ">" + cells.map((c) => tile(f, c)).join("") + "</g>";
  }
  return out;
}

function strip(f: SumFrame, s: Study) {
  const {
    zero,
    graphLeft: left,
    graphRight: right,
    height,
    width,
    scale,
    unit,
  } = f;
  let html =
    line(left, zero, right, zero) + line(left, f.top - 4, left, f.bottom + 4);
  html +=
    label(44, height - 5, "aₖ", blue, 12) +
    label(left - 7, zero + 4, "0", "var(--muted)", 11);
  for (const bound of [f.hi, f.lo]) {
    if (Math.abs(bound * scale) < 11) continue;
    const y = zero - bound * scale;
    html +=
      line(left, y, right, y, "var(--grid)", 1, "2 3") +
      line(left - 4, y, left, y) +
      label(28, y + 3, axisText(bound), "var(--muted)", 11);
  }
  const ticks = [f.at];
  const tick = (k: number) => {
    if (ticks.every((t) => Math.abs(t - k) * unit >= 23)) ticks.push(k);
  };
  tick(1);
  tick(f.n);
  for (let k = 2; k < f.n; k++) tick(k);
  for (const r of s.rows) {
    const k = r.index,
      x = left + (k - 0.5) * unit,
      y = zero - r.term.value * scale;
    const role = k === f.at ? "active" : k === f.pair ? "pair" : "other";
    const color = role === "active" ? rust : role === "pair" ? green : blue;
    html += `<g data-index="${k}" data-point="${role}">`;
    if (role !== "other") html += line(x, zero, x, y, color, 1.2, "2 3");
    html += `<circle class="sum-point" cx="${x}" cy="${y}" r="3" fill="${color}" stroke="none"/>`;
    if (role !== "other")
      html += `<circle cx="${x}" cy="${y}" r="5.2" stroke="${color}" stroke-width="1.4"/>`;
    if (ticks.includes(k)) html += label(x, height - 7, k, color, 12);
    html += "</g>";
  }
  return html + label(width - 6, height - 7, "k", "var(--muted)", 12);
}

export function sumDiagram(f: SumFrame, s: Study, p: Proof) {
  if (!s.valid)
    return svg(
      f.width,
      f.height,
      label(f.width / 2, f.height / 2 - 8, "分母为零，原式无定义", rust, 15) +
        label(
          f.width / 2,
          f.height / 2 + 20,
          s.badIndex === 1 ? "请调整 b" : "请调整 b 或缩短项数",
          "var(--muted)",
          14,
        ),
      f.detail,
    );
  const title = `${f.title}。显示第 ${f.first} 至 ${f.last} 列。下方为前 ${s.n} 项的离散图，选中第 ${f.at} 项。`;
  return svg(f.width, f.height, ledger(f, p) + strip(f, s), title);
}
