import {
  circumcenter,
  foot,
  indices,
  triple,
  type Point,
  type Triangle,
  type Triple,
  type Vertices,
} from "../math/triangle.ts";
import { trig } from "../math/trig.ts";
import { blue, dot, green, label, line, rust, svg } from "./svg.ts";

export type Guide = "height" | "circle" | "none";
export type Scene = {
  active?: Triangle;
  other?: Triangle;
  sketch?: Vertices;
  miss?: Triple;
  selected: number;
  focus: number;
  guide: Guide;
};
export type Plane = ReturnType<typeof trianglePlane>;
const ORIGIN = { x: 0, y: 0 };
const mid = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const at = (a: Point, d: number, r: number) => ({
  x: a.x + Math.cos(d) * r,
  y: a.y + Math.sin(d) * r,
});
const pair = (p: Point) => p.x + " " + p.y;
const segment = (a: Point, b: Point, color: string, w: number, dash = "") =>
  line(a.x, a.y, b.x, b.y, color, w, dash);

export function largeCircle(t: Triangle) {
  return t.radius > 1.6 * Math.max(...t.sides);
}

function construction([a, b, A]: Triple) {
  const { sin, cos } = trig(A);
  const c = { x: b * cos, y: b * sin };
  return { c, end: { x: Math.max(b, c.x + a) * 1.12, y: 0 }, radius: a };
}

export function trianglePlane(
  width: number,
  scene: Scene,
  compact = false,
  available = Infinity,
) {
  const height = compact
    ? 154
    : Math.min(available, Math.max(188, Math.min(350, width * 0.67)));
  const { active: t, other, guide, focus, miss, sketch } = scene;
  const fit: Point[] = [...(t?.points ?? sketch ?? [])];
  function circle(o: Point, r: number) {
    fit.push({ x: o.x - r, y: o.y - r }, { x: o.x + r, y: o.y + r });
  }
  if (t) {
    // Switching the active solution must not move A and C, even when
    // the selected altitude is exterior or the two circumcentres differ.
    for (const candidate of other ? [t, other] : [t]) {
      fit.push(candidate.points[1]);
      if (guide === "height") fit.push(foot(candidate, focus));
      if (guide === "circle" && !largeCircle(candidate))
        circle(circumcenter(candidate), candidate.radius);
    }
    if (other && guide !== "circle")
      fit.push({ x: t.points[2].x, y: t.points[2].y - t.sides[0] });
  } else if (miss) {
    const { c, end, radius } = construction(miss);
    fit.push(ORIGIN, end);
    circle(c, radius);
  }
  if (!fit.length) fit.push(ORIGIN, { x: 1, y: 1 });
  const xs = fit.map((p) => p.x),
    ys = fit.map((p) => p.y);
  const l = Math.min(...xs),
    r = Math.max(...xs),
    bottom = Math.min(...ys),
    top = Math.max(...ys);
  const margin = compact ? 15 : height < 160 ? 22 : 28;
  const ratio = Math.min(
    (width - 2 * margin) / (r - l),
    (height - 2 * margin) / (top - bottom),
  );
  const scale = Number.isFinite(ratio) ? ratio : 1;
  const cx = (l + r) / 2,
    cy = (bottom + top) / 2;
  function project(p: Point) {
    return {
      x: width / 2 + (p.x - cx) * scale,
      y: height / 2 - (p.y - cy) * scale,
    };
  }
  function unproject(p: Point) {
    return {
      x: cx + (p.x - width / 2) / scale,
      y: cy - (p.y - height / 2) / scale,
    };
  }
  return { width, height, scale, project, unproject };
}

// Draw the interior angle on either side of AB, including mirrored drags.
function angle(
  p: Point,
  u: Point,
  v: Point,
  degrees: number,
  color: string,
  active: boolean,
) {
  const r = Math.min(
    active ? 24 : 15,
    0.27 * length(p, u),
    0.27 * length(p, v),
  );
  if (r < 2) return "";
  const start = at(p, direction(p, u), r),
    end = at(p, direction(p, v), r);
  const sweep = +(Math.sin(direction(p, v) - direction(p, u)) > 0);
  const corner = { x: start.x + end.x - p.x, y: start.y + end.y - p.y };
  const path =
    degrees === 90
      ? "L" + pair(corner) + " L" + pair(end)
      : "A" + r + " " + r + " 0 0 " + sweep + " " + pair(end);
  return `<path d="M${pair(p)} L${pair(start)} ${path} Z" fill="${color}" stroke="none" opacity="${active ? 0.16 : 0.06}"/><path class="${degrees === 90 ? "right-angle" : "angle-arc"}" d="M${pair(start)} ${path}" stroke="${color}" stroke-width="${active ? 2.2 : 1.3}"/>`;
}

export function triangleGraph(scene: Scene, plane: Plane, compact = false) {
  const { width, height, scale, project } = plane;
  const { active: t, other, selected, focus, guide, sketch, miss } = scene;
  let s = "",
    text = "";
  const reserved: Point[] = [];
  // Prefer outward normals. Keep labels inside the viewport and leave
  // space for the other intersection when two SSA solutions nearly meet.
  function tag(name: string, p: Point, d: number, color: string, size = 15) {
    if (compact) return;
    for (const r of [17, 26, 36])
      for (const offset of [
        0,
        0.55,
        -0.55,
        1.1,
        -1.1,
        1.65,
        -1.65,
        2.2,
        -2.2,
        Math.PI,
      ]) {
        const q = at(p, d + offset, r);
        if (
          q.x < 13 ||
          q.x > width - 13 ||
          q.y < 10 ||
          q.y > height - 10 ||
          reserved.some((w) => length(w, q) < 16)
        )
          continue;
        reserved.push(q);
        text += label(q.x, q.y + size * 0.32, name, color, size);
        return;
      }
  }
  const finish = (name: string) =>
    svg(width, height, s + '<g class="ticks">' + text + "</g>", name);
  if (!t && !sketch) {
    if (!miss) {
      s =
        label(width / 2, height / 2 - 6, "无法确定三角形", rust, 17) +
        label(
          width / 2,
          height / 2 + 22,
          "请检查下方的已知条件",
          "var(--muted)",
          14,
        );
      return finish("无法确定三角形，请检查已知条件");
    }
    const { c, end, radius } = construction(miss);
    const A = project(ORIGIN),
      C = project(c),
      E = project(end),
      H = project({ x: c.x, y: 0 });
    reserved.push(A, C, H);
    s += `<circle class="search-circle" cx="${C.x}" cy="${C.y}" r="${radius * scale}" stroke="${blue}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
    if (H.x < A.x) s += segment(H, A, "var(--axis)", 1, "3 3");
    s +=
      segment(A, E, green, 2.4) +
      `<path d="M${E.x - 7} ${E.y - 4}l7 4 -7 4" stroke="${green}" stroke-width="2"/>`;
    s += segment(C, H, rust, 1.6, "4 4") + segment(A, C, green, 2.5);
    s += dot(A.x, A.y, green) + dot(C.x, C.y, green);
    tag("A", A, Math.PI, green);
    tag("C", C, -Math.PI / 2, green);
    if (length(A, H) > 14) tag("H", H, Math.PI / 2, rust);
    return finish("以 C 为圆心、a 为半径的圆在射线 AB 上没有满足条件的交点");
  }
  const data = t?.points ?? sketch!;
  const ps = triple((i) => project(data[i]));
  const centroid = {
    x: (ps[0].x + ps[1].x + ps[2].x) / 3,
    y: (ps[0].y + ps[1].y + ps[2].y) / 3,
  };
  const second = other ? project(other.points[1]) : null;
  reserved.push(...ps);
  if (second) reserved.push(second);
  if (t && guide === "circle") {
    if (other && !largeCircle(other)) {
      const c = project(circumcenter(other));
      s += `<circle class="other-circumcircle" cx="${c.x}" cy="${c.y}" r="${other.radius * scale}" stroke="${blue}" stroke-width="1.4" stroke-dasharray="5 4" opacity=".65"/>`;
    }
    const o = project(circumcenter(t)),
      r = t.radius * scale;
    if (largeCircle(t)) {
      // Only the minor arc fits. Drawing the chord's arc avoids a huge SVG
      // bounding box when a triangle is nearly collinear.
      const i = t.sides.indexOf(Math.max(...t.sides));
      const p = ps[(i + 1) % 3],
        q = ps[(i + 2) % 3];
      const sweep = +((q.x - p.x) * (o.y - p.y) > (q.y - p.y) * (o.x - p.x));
      s += `<path class="outer-arc" d="M${pair(p)} A${r} ${r} 0 0 ${sweep} ${pair(q)}" stroke="${blue}" stroke-width="1.5"/>`;
    } else {
      s += `<circle class="circumcircle" cx="${o.x}" cy="${o.y}" r="${r}" stroke="${blue}" stroke-width="1.7"/>`;
      s +=
        segment(o, ps[focus], blue, 1.6, "4 4") + dot(o.x, o.y, blue, true, 3);
      reserved.push(o);
      tag("O", o, direction(centroid, o), blue);
      tag(
        "R",
        mid(o, ps[focus]),
        direction(o, ps[focus]) + Math.PI / 2,
        blue,
        14,
      );
    }
  }
  if (second && t) {
    s += `<g class="other-triangle"><polygon points="${[ps[0], second, ps[2]].map(pair).join(" ")}" fill="${blue}" fill-opacity=".085" stroke="${blue}" stroke-width="2.1" stroke-dasharray="6 4"/>`;
    if (guide !== "circle") {
      const r = t.sides[0] * scale;
      s += `<path d="M${pair(ps[1])} A${r} ${r} 0 0 ${+(ps[1].x > second.x)} ${pair(second)}" stroke="${blue}" stroke-width="1.3" stroke-dasharray="3 4"/>`;
    }
    s += "</g>";
  }
  if (t) {
    s += `<polygon class="triangle-face" points="${ps.map(pair).join(" ")}" fill="${green}" fill-opacity=".065" stroke="none"/>`;
    if (guide === "height") {
      const f = project(foot(t, focus)),
        u = ps[(focus + 1) % 3],
        v = ps[(focus + 2) % 3],
        p = ps[focus];
      reserved.push(f);
      if (length(u, f) + length(v, f) > length(u, v) + 1e-6)
        s += segment(
          length(u, f) < length(v, f) ? u : v,
          f,
          "var(--axis)",
          1.4,
          "4 4",
        );
      s += '<g class="altitude">' + segment(p, f, rust, 1.8, "5 4");
      const towards = length(u, f) > length(v, f) ? u : v;
      if (length(p, f) > 14 && length(towards, f) > 14) {
        const l = at(f, direction(f, p), 7),
          r = at(f, direction(f, towards), 7);
        s += `<path d="M${pair(l)} l${r.x - f.x} ${r.y - f.y} L${pair(r)}" stroke="${rust}" stroke-width="1.4"/>`;
      }
      s += dot(f.x, f.y, rust, true, 2.3) + "</g>";
      if (ps.every((q) => length(f, q) > 16))
        tag("H", f, direction(p, f), rust, 13);
    }
    for (const i of indices) {
      const u = ps[(i + 1) % 3],
        v = ps[(i + 2) % 3],
        active = i === focus,
        col = active ? rust : green;
      s += `<g class="edge${active ? " highlighted" : ""}" data-side="${"abc"[i]}">${segment(u, v, col, active ? 3.6 : 2.6)}</g>`;
      s += `<g class="angle${active ? " highlighted" : ""}" data-angle="${"ABC"[i]}">${angle(ps[i], u, v, t.angles[i], col, active)}</g>`;
    }
  } else {
    s += `<polyline points="${[...ps, ps[0]].map(pair).join(" ")}" stroke="${rust}" stroke-width="2" stroke-dasharray="5 4"/>`;
  }
  if (second) {
    s +=
      '<g class="alternate-vertex">' +
      dot(second.x, second.y, blue, false, 5.2) +
      "</g>";
    tag(selected ? "B₁" : "B₂", second, Math.PI / 2, blue);
  }
  for (const i of indices) {
    const p = ps[i],
      color = i === focus ? rust : green;
    const name = second && i === 1 ? (selected ? "B₂" : "B₁") : "ABC"[i];
    tag(name, p, direction(centroid, p), color, 16);
    s += `<g class="vertex" data-index="${i}">${dot(p.x, p.y, "var(--paper)", true, compact ? 4 : 7)}${dot(p.x, p.y, color, true, compact ? 2.6 : 4.6)}</g>`;
  }
  if (t)
    for (const i of indices) {
      const u = ps[(i + 1) % 3],
        v = ps[(i + 2) % 3],
        m = mid(u, v);
      if (length(u, v) < 36) continue;
      const normal = direction(u, v) + Math.PI / 2;
      const sign = Math.cos(normal - direction(ps[i], m)) >= 0 ? 1 : -1;
      tag(
        "abc"[i],
        m,
        normal + (sign < 0 ? Math.PI : 0),
        i === focus ? rust : green,
      );
    }
  return finish(
    t
      ? "三角形 ABC，突出显示边 " +
          "abc"[focus] +
          " 与对角 " +
          "ABC"[focus] +
          (second ? "，蓝色虚线为另一解" : "")
      : "三点共线或重合，请继续移动顶点",
  );
}
