export function svg(w: number, h: number, content: string, label: string) {
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" width="100%" style="display:block" fill="none" stroke="currentColor">${content}</svg>`;
}
export const line = (
  x: number,
  y: number,
  X: number,
  Y: number,
  color = "var(--axis)",
  width = 1,
  dash = "",
) =>
  `<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash || "none"}"/>`;
export const dot = (x: number, y: number, col: string, solid = true, r = 5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke="${col}" fill="${solid ? col : "var(--paper)"}" stroke-width="2.2"/>`;
export const label = (
  x: number,
  y: number,
  str: string | number,
  col = "currentColor",
  size = 13,
) =>
  `<text x="${x}" y="${y}" stroke="none" text-anchor="middle" fill="${col}" font-size="${size}">${str}</text>`;
export const blue = "var(--blue)",
  rust = "var(--rust)",
  green = "var(--green)";
