import { angleText, period, type Trig, type AngleUnit } from "../math/trig.ts";
import { blue, dot, green, label, line, rust, svg } from "./svg.ts";

const axisText = [
  [244, 116, "x"],
  [142, 16, "y"],
  [238, 148, "1"],
  [16, 148, "−1"],
  [111, 21, "1"],
  [111, 246, "−1"],
] as const;

// Keeping the circle square makes atan2 independent of the responsive layout.
export function circleGraph(m: Trig, compact = false) {
  const O = 128,
    R = 96,
    x = O + R * m.cos,
    y = O - R * m.sin;
  let s = "";
  for (let i = 0; i < 24; i++) {
    const t = (i * Math.PI) / 12,
      c = Math.cos(t),
      b = -Math.sin(t);
    const r = R + (i % 2 ? 3 : 6);
    s += line(O + R * c, O + R * b, O + r * c, O + r * b, "var(--axis)", 1.4);
  }
  s += `<circle class="unit-rim" cx="128" cy="128" r="96" stroke="var(--ink)" stroke-width="2.2"/>`;
  s += line(9, O, 247, O) + line(O, 247, O, 9);
  s +=
    '<path d="M240 123l7 5-7 5M123 16l5-7 5 7" stroke="var(--axis)" stroke-width="1.5"/>';
  if (!compact)
    s +=
      '<g class="ticks">' +
      axisText.map(([u, v, t]) => label(u, v, t, "currentColor", 16)).join("") +
      "</g>";
  s += `<path d="M128 128H${x}V${y}Z" fill="${green}" opacity=".085" stroke="none"/>`;
  s += line(O, y, x, y, "var(--axis)", 1.4, "3 4");
  // The horizontal and vertical legs match the two curves' line styles.
  s += line(O, O, x, O, blue, 4.2, "7 3") + line(x, O, x, y, green, 4.2);
  if (Math.abs(x - O) > 16 && Math.abs(y - O) > 16) {
    const dx = Math.sign(O - x) * 9,
      dy = Math.sign(y - O) * 9;
    s += `<path d="M${x + dx} 128v${dy}h${-dx}" stroke="var(--muted)" stroke-width="1.3"/>`;
  }
  if (m.degrees) {
    const arc = m.degrees % 360,
      sweep = +(m.degrees < 0);
    const endX = O + 32 * m.cos,
      endY = O - 32 * m.sin;
    // Split long arcs so a near-full turn cannot collapse when the browser
    // rounds both SVG endpoints to the same screen coordinate.
    const half =
      !arc || Math.abs(arc) > 180 ? `A32 32 0 0 ${sweep} 96 128` : "";
    const d = `M160 128${half} A32 32 0 0 ${sweep} ${endX} ${endY}`;
    s += `<path class="angle-arc" d="${d}" stroke="${rust}" stroke-width="2.2"/>`;
    if (!arc || Math.abs(arc) > 24) {
      const rotation = (sweep ? 90 : -90) - m.normalized;
      s += `<path d="M0 0l-10 4v-8Z" transform="translate(${endX} ${endY}) rotate(${rotation})" fill="${rust}" stroke="none"/>`;
    }
  }
  s += line(O, O, x, y, rust, 2.9) + dot(O, O, "var(--ink)", true, 2.4);
  s += `<g class="unit-point">${dot(x, y, "var(--paper)", true, 9)}${dot(x, y, rust, true, 6)}</g>`;
  if (!compact) {
    // Keep P away from the four axis labels when the terminal side is axial.
    for (const delta of [0, 8, -8, 14, -14, 19, -19]) {
      const t = ((m.normalized + delta) * Math.PI) / 180;
      const u = O + 114 * Math.cos(t),
        v = O - 114 * Math.sin(t);
      if (
        Math.abs(u - O) < 9 ||
        Math.abs(v - O) < 10 ||
        axisText.some(
          ([a, b]) => Math.abs(a - u) < 19 && Math.abs(b - v - 5) < 20,
        )
      )
        continue;
      s += '<g class="ticks">' + label(u, v + 5, "P", rust, 18) + "</g>";
      break;
    }
  }
  return svg(
    256,
    256,
    s,
    `单位圆，点 P 位于${m.location}，横坐标为余弦，纵坐标为正弦`,
  );
}

export function wavePlane(width: number) {
  const height = Math.min(172, Math.max(111, width * 0.34));
  const amplitude = (height - 38) / 2;
  const X = (degrees: number) => 26 + ((width - 49) * degrees) / 360;
  const Y = (y: number) => 11 + amplitude * (1 - y);
  return { X, Y, height, amplitude };
}

export function waveGraph(width: number, m: Trig, unit: AngleUnit) {
  const { X, Y, height, amplitude } = wavePlane(width);
  const start = period(m.degrees),
    cursor = X(m.degrees - start);
  let s = "";
  for (const y of [-1, 0, 1]) {
    s += line(X(0), Y(y), X(360), Y(y), y ? "var(--grid)" : "var(--axis)", 1.2);
    s += label(11, Y(y) + 4, y === -1 ? "−1" : y, "var(--muted)", 12);
  }
  for (let d = 0; d <= 360; d += 90) {
    s += line(
      X(d),
      Y(1) - 3,
      X(d),
      Y(-1) + 3,
      d + start === 0 ? "var(--axis)" : "var(--grid)",
    );
    s += label(
      X(d),
      height - 5,
      angleText(start + d, unit).text,
      "var(--muted)",
      width < 295 ? 12 : 13,
    );
  }
  // Cubic Hermite interpolation with exact end slopes. Over π/8 the
  // maximum vertical error is bounded by amplitude * (π/8)^4 / 384.
  function path(f: (r: number) => number, df: (r: number) => number) {
    const h = Math.PI / 8,
      dx = (X(360) - X(0)) / 48,
      dy = (amplitude * h) / 3;
    let d = `M${X(0)} ${Y(f(0))}`;
    for (let i = 0; i < 16; i++) {
      const a = i * h,
        b = (i + 1) * h,
        x = X(22.5 * i),
        u = X(22.5 * (i + 1));
      d += ` C${x + dx} ${Y(f(a)) - dy * df(a)} ${u - dx} ${Y(f(b)) + dy * df(b)} ${u} ${Y(f(b))}`;
    }
    return d;
  }
  s += `<path class="cos-wave" d="${path(Math.cos, (r) => -Math.sin(r))}" stroke="${blue}" stroke-width="2.6" stroke-dasharray="6 4"/>`;
  s += `<path class="sin-wave" d="${path(Math.sin, Math.cos)}" stroke="${green}" stroke-width="2.6"/>`;
  s += line(cursor, Y(1) - 5, cursor, Y(-1) + 5, rust, 1.7, "3 3");
  // The filled point fits inside the hollow one at an intersection.
  s += `<g class="cos-point">${dot(cursor, Y(m.cos), blue, false, 6.3)}</g>`;
  s += `<g class="sin-point">${dot(cursor, Y(m.sin), green, true, 3)}</g>`;
  return svg(
    width,
    height,
    s,
    "正弦为绿色实线，余弦为蓝色虚线，竖线标出当前角",
  );
}
