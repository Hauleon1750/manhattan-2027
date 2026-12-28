import { coordinatePlane } from "./curve.ts";
import { blue, green, rust, dot, label, line, svg } from "./svg.ts";
import {
  functionValue,
  presets,
  type DerivativeState,
} from "../math/derivative.ts";

const limits = {
  linear: [3, 5],
  square: [2.75, 5],
  cube: [2.3, 4],
  reciprocal: [3, 3],
  exp: [2.75, 3.5],
  log: [2.75, 2.25],
  sin: [4, 1.4],
  absolute: [2.5, 2.5],
};
export function viewFor(m: DerivativeState) {
  const [x, y] = limits[m.id];
  return {
    xMax: Math.max(x, Math.abs(m.x) * 1.17, Math.abs(m.q) * 1.17),
    yMax: Math.max(
      y,
      Math.abs(m.pY?.value ?? 0) * 1.15,
      Math.abs(m.qY?.value ?? 0) * 1.15,
    ),
  };
}
export type View = ReturnType<typeof viewFor>;
export function derivativePlane(
  width: number,
  height: number,
  m: DerivativeState,
  compact = false,
  view = viewFor(m),
) {
  // Put the real axis lower for nonnegative curves, keeping room below it
  // for the negative part of the tangent. The SVG clips the grid to its frame.
  const positive = m.id === "square" || m.id === "exp" || m.id === "absolute";
  const frame = coordinatePlane(
    width,
    height * (positive ? 1.44 : 1),
    view.xMax,
    view.yMax,
    compact,
    18,
    -9,
    height,
  );
  return {
    ...frame,
    view,
    width,
    height,
    compact,
    unproject: (px: number) => (px - width / 2) / frame.sx,
  };
}
export type DerivativePlane = ReturnType<typeof derivativePlane>;

function curve(f: DerivativePlane, m: DerivativeState) {
  const { X, Y, sy, width, height, unproject } = f;
  const l = unproject(0),
    r = unproject(width);
  const low = (Y(0) - height) / sy,
    high = Y(0) / sy;
  const value = (x: number) => functionValue(m.id, x)!;
  const point = (x: number) => X(x) + " " + Y(value(x));
  const path = (d: string) =>
    '<path class="dt-curve" d="' +
    d +
    '" stroke="' +
    blue +
    '" stroke-width="2.8" stroke-linejoin="round"/>';
  // Each branch is sampled in its own domain. Check the midpoint error in
  // screen pixels and limit the phase step so a sine arc cannot alias.
  function branch(a: number, b: number) {
    if (a >= b) return "";
    const sample = (a: number, b: number, depth: number): string => {
      const mid = (a + b) / 2;
      const err = Math.abs(value(mid) - (value(a) + value(b)) / 2) * sy;
      if (depth < 48 && (err > 0.16 || (m.id === "sin" && b - a > 0.2)))
        return sample(a, mid, depth + 1) + sample(mid, b, depth + 1);
      return " L" + point(b);
    };
    return path("M" + point(a) + sample(a, b, 0));
  }
  switch (m.id) {
    case "linear":
      return path("M" + point(l) + " L" + point(r));
    case "absolute":
      return path("M" + point(l) + " L" + point(0) + " L" + point(r));
    case "square": {
      const b = Math.min(r, Math.sqrt(high));
      return path(f.quadraticPath(-b, b, value));
    }
    case "cube": {
      const a = Math.max(l, Math.cbrt(low)),
        b = Math.min(r, Math.cbrt(high)),
        d = (b - a) / 3;
      return path(
        "M" +
          point(a) +
          " C" +
          X(a + d) +
          " " +
          Y(a * a * b) +
          " " +
          X(b - d) +
          " " +
          Y(a * b * b) +
          " " +
          point(b),
      );
    }
    case "reciprocal":
      return branch(l, 1 / low) + branch(1 / high, r);
    case "log":
      return branch(Math.exp(low), Math.min(r, Math.exp(high)));
    case "exp":
      return branch(l, Math.min(r, Math.log(high)));
    case "sin":
      return branch(l, r);
  }
}

function throughP(f: DerivativePlane, m: DerivativeState, tangent: boolean) {
  const slope = tangent ? m.derivative : m.secant;
  if (!slope || !m.pY) return "";
  const { width, height, X, Y, sx, sy } = f;
  const x = X(m.x),
    y = Y(m.pY.value),
    k = (-slope.value * sy) / sx;
  // Clip first instead of passing huge off-canvas coordinates to SVG.
  const end = (edge: number) => {
    const v = y + k * (edge - x);
    if (v < 0) return [x - y / k, 0];
    if (v > height) return [x + (height - y) / k, height];
    return [edge, v];
  };
  const [x1, y1] = end(0),
    [x2, y2] = end(width);
  return (
    '<g class="' +
    (tangent ? "dt-tangent" : "dt-secant") +
    '">' +
    line(
      x1,
      y1,
      x2,
      y2,
      tangent ? green : rust,
      tangent ? 2.5 : 2.3,
      tangent ? "" : "8 5",
    ) +
    "</g>"
  );
}

export function derivativeGraph(f: DerivativePlane, m: DerivativeState) {
  const { width, height, grid, labels, X, Y, compact } = f;
  const px = X(m.x),
    qx = X(m.q),
    py = Y(m.pY?.value ?? 0),
    qy = Y(m.qY?.value ?? 0);
  let s = grid + labels + curve(f, m);
  if (m.secant && !compact) {
    const xGap = Math.abs(qx - px),
      yGap = Math.abs(qy - py);
    if (xGap > 8 && yGap > 8) {
      s +=
        '<g class="dt-change">' +
        line(px, py, qx, py, rust, 1.25, "3 4") +
        line(qx, py, qx, qy, rust, 1.25, "3 4");
      if (xGap > 42) {
        // Keep the h label off the vertical axis and its tick text.
        let tx = (px + qx) / 2;
        if (tx > width / 2 - 31 && tx < width / 2 + 8) {
          tx = Math.min(Math.max(px, qx) - 10, width / 2 + 10);
          if (tx < width / 2 + 8) tx = Math.min(px, qx) + 10;
        }
        const below = py < 22 || (py > qy && py < height - 20);
        s += label(tx, py + (below ? 15 : -6), "h", rust, 14);
      }
      if (yGap > 42) {
        const right = qx < 30 || (qx > px && qx < width - 30);
        s += label(qx + (right ? 17 : -17), (py + qy) / 2 + 4, "Δy", rust, 13);
      }
      s += "</g>";
    }
  }
  s += throughP(f, m, true) + throughP(f, m, false);
  const near = Math.hypot(px - qx, py - qy) < 17;
  const mark = (p: boolean) => {
    const x = p ? px : qx,
      y = p ? py : qy,
      color = p ? green : rust;
    const ok = !!(p ? m.pY : m.qY);
    const key = p ? "P" : "Q";
    let mark = '<g data-probe="' + key + '" data-defined="' + ok + '">';
    if (!ok) {
      mark +=
        line(x - 5, y - 5, x + 5, y + 5, color, 2) +
        line(x - 5, y + 5, x + 5, y - 5, color, 2);
    } else if (p) {
      mark +=
        dot(x, y, green, false, near ? 8 : 6.8) + dot(x, y, green, true, 3.2);
    } else {
      const r = near ? 4.2 : 6;
      mark +=
        '<path d="M' +
        x +
        " " +
        (y - r) +
        "l" +
        r +
        " " +
        r +
        "-" +
        r +
        " " +
        r +
        "-" +
        r +
        "-" +
        r +
        'Z" fill="' +
        rust +
        '" stroke="var(--paper)" stroke-width="1.5"/>';
    }
    // Transparent target also gives invalid points a way back into the domain.
    mark +=
      '<circle class="dt-hit" cx="' +
      x +
      '" cy="' +
      y +
      '" r="22" stroke="none" fill="transparent"/>';
    if (!compact) {
      const sign = px <= qx === p ? -1 : 1;
      const tx = Math.max(11, Math.min(width - 11, x + sign * 15));
      const ty = y < 30 ? y + 21 : y - 11;
      mark += label(tx, ty, key, color, 15);
    }
    return mark + "</g>";
  };
  s += mark(true) + mark(false);
  return svg(
    width,
    height,
    s,
    "函数 " +
      presets[m.id].formula +
      "，蓝色曲线。" +
      (m.secant ? "棕色虚线为割线。" : "无割线。") +
      (m.derivative ? "绿色实线为切线。" : "无切线。") +
      (!m.pY || !m.qY ? "叉号表示此处函数无定义。" : ""),
  );
}
