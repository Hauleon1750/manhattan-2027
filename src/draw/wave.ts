/** A sine arc in SVG coordinates. Signed height and sweep allow reflection.
 * Cubic Hermite interpolation over at most π/8 radians bounds the vertical
 * error on each segment by |amplitude| · (π/8)^4 / 384 pixels. */
export function wavePath(
  left: number,
  right: number,
  mid: number,
  amplitude: number,
  start = 0,
  sweep = 2 * Math.PI,
) {
  const segments = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 8)));
  const h = sweep / segments,
    dx = (right - left) / segments;
  const y = (t: number) => mid - amplitude * Math.sin(t);
  const dy = (t: number) => (amplitude * h * Math.cos(t)) / 3;
  let d = "M" + left + " " + y(start);
  for (let i = 0; i < segments; i++) {
    const a = start + i * h,
      b = start + (i + 1) * h;
    const x = left + i * dx,
      u = left + (i + 1) * dx;
    d += ` C${x + dx / 3} ${y(a) - dy(a)} ${u - dx / 3} ${y(b) + dy(b)} ${u} ${y(b)}`;
  }
  return d;
}
