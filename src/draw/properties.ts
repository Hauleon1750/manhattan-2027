import {
  presets,
  valueAt,
  type Preset,
  type Properties,
} from "../math/properties.ts";
import { coordinatePlane } from "./curve.ts";
import { blue, dot, green, label, line, rust, svg } from "./svg.ts";

const heights = {
  square: 5,
  down: 3,
  shift: 9,
  cube: 9,
  absolute: 2.5,
  reciprocal: 11,
};

export function propertyPlane(width: number, id: Preset, compact = false) {
  // All selectable points fit. Moving a point never changes the scale.
  const height = compact ? 154 : Math.min(375, Math.max(196, width * 0.67));
  const ticks: { x: number; y: number; half: number }[] = [];
  const plane = coordinatePlane(
    width,
    height,
    2.5,
    heights[id],
    compact,
    // At five ticks per half-axis the outer labels become ±2.5.
    // Reserve four wide glyphs plus the outline, keeping the grid and
    // both draggable probes on this same mapping. Keep narrow plots intact.
    !compact && width >= 5 * 86 ? 20 : 12,
    undefined,
    (x, y, value) => {
      ticks.push({ x, y, half: 4 * String(value).length });
      return label(x, y, value);
    },
  );
  return { height, ...plane, ticks };
}

export function propertyGraph(width: number, m: Properties, compact = false) {
  const { id, points, pieces } = m;
  const { height, X, Y, grid, labels, sx, sy, quadraticPath, ticks } =
    propertyPlane(width, id, compact);
  const edge = height / (2 * sy);
  const f = (x: number) => valueAt(id, x)!;
  const point = (x: number) => X(x) + " " + Y(f(x));
  function path(l: number, r: number) {
    if (id === "absolute") return "M" + point(l) + " L" + point(r);
    if (id === "cube") {
      // The two tangent controls of the exact cubic over [l,r].
      const d = (r - l) / 3;
      return `M${point(l)} C${X(l + d)} ${Y(l * l * r)} ${X(r - d)} ${Y(r * r * l)} ${point(r)}`;
    }
    if (id !== "reciprocal") return quadraticPath(l, r, f);
    // Each branch stays strictly to one side of the pole. Bound the
    // interpolation error using max |f''| = 2 / min |x|³.
    function arc(a: number, b: number): string {
      const radius = Math.min(Math.abs(a), Math.abs(b));
      if (sy * (b - a) ** 2 <= 0.72 * radius ** 3) return " L" + point(b);
      const mid = (a + b) / 2;
      return arc(a, mid) + arc(mid, b);
    }
    return "M" + point(l) + arc(l, r);
  }
  let s = grid;
  const [a, b] = points;
  if (!compact) {
    for (const { x, y } of points)
      if (y !== null) {
        s += line(X(x), Y(0), X(x), Y(y), "var(--axis)", 1.1, "3 4");
      }
    if (
      a.x === -b.x &&
      a.x !== 0 &&
      a.y !== null &&
      b.y !== null &&
      (m.parity === "偶函数" || m.parity === "奇函数")
    ) {
      s +=
        '<g class="symmetry-guide">' +
        line(X(a.x), Y(a.y), X(b.x), Y(b.y), rust, 1.4, "2 4") +
        "</g>";
    }
  }
  for (const { interval, rising } of pieces) {
    let l = Math.max(interval.l, -width / (2 * sx)),
      r = Math.min(interval.r, width / (2 * sx));
    if (id === "reciprocal") {
      if (l < 0) r = Math.min(r, -1 / edge);
      else l = Math.max(l, 1 / edge);
    } else if (id === "cube") {
      l = Math.max(l, -Math.cbrt(edge));
      r = Math.min(r, Math.cbrt(edge));
    } else {
      const h = presets[id].turn;
      const radius =
        id === "absolute" ? edge : Math.sqrt(edge + Math.abs(f(h)));
      l = Math.max(l, h - radius);
      r = Math.min(r, h + radius);
    }
    if (l >= r) continue;
    const color = rising ? green : blue;
    s += `<path class="trend-curve ${rising ? "increasing" : "decreasing"}" d="${path(l, r)}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
    // Point the arrow in the direction of increasing x, away from the probes.
    for (const t of [0.68, 0.32, 0.5, 0.82, 0.18]) {
      const x = l + (r - l) * t;
      const dist = (u: number, v: number) =>
        Math.hypot((u - x) * sx, (v - f(x)) * sy);
      if (
        dist(l, f(l)) < 18 ||
        dist(r, f(r)) < 18 ||
        points.some((p) => p.y !== null && dist(p.x, p.y) < 20)
      )
        continue;
      const d = (r - l) / 1000;
      const angle =
        (Math.atan2((f(x - d) - f(x + d)) * sy, 2 * d * sx) * 180) / Math.PI;
      s += `<path d="M-5 -5 L6 0 L-5 5 Z" transform="translate(${point(x)}) rotate(${angle})" fill="${color}" stroke="${color}" stroke-linejoin="round"/>`;
      break;
    }
  }
  s += '<g class="ticks">' + labels + "</g>";
  const extrema = new Set([...(m.min?.xs ?? []), ...(m.max?.xs ?? [])]);
  for (const x of extrema) {
    const r = compact ? 5 : points.some((p) => p.x === x) ? 11 : 7;
    s += `<path class="extreme" d="M${X(x)} ${Y(f(x)) - r}l${r} ${r} -${r} ${r} -${r} -${r}Z" fill="var(--paper)" stroke="${rust}" stroke-width="2.4"/>`;
  }
  if (!compact) {
    if (!m.domain.length) s += label(X(0), Y(0) - 38, "定义域为空", rust, 15);
    points.forEach(({ x, y }, i) => {
      const px = X(x),
        py = Y(y ?? 0);
      const color = i ? "var(--ink)" : rust;
      const marker =
        y === null
          ? line(px - 4, py - 4, px + 4, py + 4, rust, 2) +
            line(px - 4, py + 4, px + 4, py - 4, rust, 2)
          : i
            ? `<rect x="${px - 4}" y="${py - 4}" width="8" height="8" fill="${color}" stroke="var(--paper)" stroke-width="1.4"/>`
            : dot(px, py, color, true, 5.3);
      const left = i ? a.x > b.x : a.x <= b.x;
      // Separate nearby probes. When far apart, allow a label directly above
      // its probe rather than moving the name across the vertical axis.
      const spread = Math.abs(a.x - b.x) * sx;
      const offsets =
        spread > 44 ? [16, 8, 0, -8, 24, 32, 40, 48] : [16, 24, 32, 40, 48];
      let tx = 0,
        ty = 0,
        best = Infinity;
      // Tick positions come from the same unrounded coordinates as the grid.
      for (const d of offsets) {
        const dx = left ? -d : d,
          cx = px + dx;
        if (cx < 10 || cx > width - 10) continue;
        const near = [-7, 0, 7].map((k) => valueAt(id, x + (dx + k) / sx));
        for (const dy of [-16, 16, -24, 24, -32, 32, -40, 40, -48, 48]) {
          const cy = py + dy;
          if (cy < 10 || cy > height - 10) continue;
          const clash = ticks.some(
            (t) =>
              Math.abs(t.x - cx) < t.half + 10 && Math.abs(t.y - (cy + 4)) < 20,
          );
          const onCurve = near.some(
            (v) => v !== null && Math.abs(Y(v) - cy) < 11,
          );
          const onAxis = Math.abs(cy - Y(0)) < 10 || Math.abs(cx - X(0)) < 9;
          const cost =
            Math.hypot(dx, dy) +
            (clash ? 1000 : 0) +
            (onCurve ? 90 : 0) +
            (onAxis ? 36 : 0) +
            (x * (cx - X(0)) < 0 ? 28 : 0);
          if (cost < best) {
            tx = cx;
            ty = cy + 4;
            best = cost;
          }
        }
      }
      const dx = tx - px,
        dy = ty - 4 - py,
        dist = Math.hypot(dx, dy);
      if (dist > 28) {
        s +=
          '<g opacity=".64">' +
          line(
            px + (dx * 7) / dist,
            py + (dy * 7) / dist,
            tx - (dx * 10) / dist,
            ty - 4 - (dy * 10) / dist,
            color,
            1.2,
            "2 3",
          ) +
          "</g>";
      }
      s += `<g data-probe="${i}">${marker}</g>`;
      s +=
        '<g class="ticks">' +
        label(tx, ty, i ? "x₂" : "x₁", color, 14) +
        "</g>";
    });
  }
  return svg(
    width,
    height,
    s,
    `${presets[id].name} f(x) = ${presets[id].formula}，绿色段递增，蓝色段递减，菱形标出取到最值的点`,
  );
}
