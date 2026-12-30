import {
  add3,
  sub3,
  mul3,
  dot3,
  cross3,
  unit3,
  norm3,
  mean3,
  projector3,
  type Camera3,
  type V3,
  type Projector3,
} from "../math/space.ts";
import type {
  SpatialMode,
  PointName,
  SpatialState,
  Operation3,
  SpaceAngle,
} from "../math/spatial.ts";
import { labels3, segment3, path3, px3, type Label3 } from "./space.ts";
import { svg, blue, green, rust, line, dot } from "./svg.ts";

export const pointGroups = {
  vectors: ["A", "B", "C"],
  lines: ["A", "B", "P", "Q"],
  linePlane: ["A", "B", "C", "P", "Q"],
  planes: ["A", "B", "C", "P", "Q", "R"],
  dihedral: ["A", "B", "C", "P"],
  distance: ["A", "B", "C", "P"],
} as const satisfies Record<SpatialMode, readonly PointName[]>;
const zero: V3 = [0, 0, 0];
const axes: V3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const ink = "var(--ink)",
  axis = "var(--axis)";
interface Segment3 {
  key: string;
  from: V3;
  to: V3;
  color: string;
  arrow: boolean;
  dash: boolean;
  thin: boolean;
}
interface Plane3 {
  points: V3[];
  color: string;
}
interface Spot3 extends Label3 {
  name?: PointName;
}
const along = (a: V3, u: V3, d: number) => add3(a, mul3(unit3(u), d));
const pair = (a: V3, u: V3, t: number, v: V3, s: number) =>
  add3(a, add3(mul3(u, t), mul3(v, s)));

// A plane is infinite. Fit the display patch in a true orthonormal
// coordinate system of that plane, including relevant feet and witnesses.
function patch(a: V3, u: V3, n: V3, points: V3[], span: number) {
  const x = unit3(u),
    y = unit3(cross3(n, x));
  const coords = (v: V3) => points.map((p) => dot3(sub3(p, a), v));
  const xs = coords(x),
    ys = coords(y),
    m = 0.09 * span;
  const left = Math.min(...xs) - m,
    right = Math.max(...xs) + m,
    bottom = Math.min(...ys) - m,
    top = Math.max(...ys) + m;
  return [
    pair(a, x, left, y, bottom),
    pair(a, x, right, y, bottom),
    pair(a, x, right, y, top),
    pair(a, x, left, y, top),
  ];
}
function halfPlane(a: V3, u: V3, arm: V3, v: V3, span: number) {
  const x = unit3(u),
    y = unit3(arm),
    m = 0.08 * span;
  const left = Math.min(0, dot3(x, v)) - m,
    right = Math.max(norm3(u), dot3(x, v)) + m;
  const length = Math.max(0.52 * span, norm3(arm) + m);
  return [
    pair(a, x, left, y, 0),
    pair(a, x, right, y, 0),
    pair(a, x, right, y, length),
    pair(a, x, left, y, length),
  ];
}
function arcPoints(
  origin: V3,
  a: V3,
  b: V3,
  theta: SpaceAngle,
  radius: number,
  axis?: V3,
) {
  if (theta.kind === "same") return [];
  const x = unit3(a);
  // Near 180° the cross product of rounded unit vectors can even point
  // out of the intended plane. Prefer the oriented axis from the solver.
  let k = axis;
  if (!k) {
    const plane = cross3(x, unit3(b));
    k =
      norm3(plane) > 0 && theta.kind !== "opposite"
        ? plane
        : cross3(x, Math.abs(x[2]) < 0.7 ? axes[2] : axes[1]);
  }
  const y = unit3(cross3(k, x));
  return Array.from({ length: 37 }, (_, i) => {
    const angle = (((theta.degrees * Math.PI) / 180) * i) / 36;
    return pair(
      origin,
      x,
      radius * Math.cos(angle),
      y,
      radius * Math.sin(angle),
    );
  });
}

export function spatialScene(
  s: SpatialState,
  mode: SpatialMode,
  operation: Operation3 = "add",
  auxiliary = true,
  probe = false,
) {
  const {
    points: { A, B, C, P, Q, R },
    u,
    v,
    w,
    distances,
    normals,
  } = s;
  const names: readonly PointName[] = pointGroups[mode];
  const span = Math.max(...names.map((k) => norm3(s.points[k]))) || 1;
  const near = (v: V3 | null) => v !== null && norm3(v) < 1.65 * span;
  const lines: Segment3[] = [],
    faces: Plane3[] = [],
    spots: Spot3[] = [];
  let arc: V3[] = [];
  const draw = (
    key: string,
    from: V3,
    to: V3,
    color: string,
    arrow = true,
    dash = false,
    thin = false,
  ) => {
    lines.push({ key, from, to, color, arrow, dash, thin });
  };
  const helper = (key: string, from: V3, to: V3, color = rust, arrow = false) =>
    draw(key, from, to, color, arrow, true, true);
  const mark = (point: V3, text: string, color = ink) =>
    spots.push({ point, text, color });
  const base = (n: V3 | null, extra: V3[] = []) => {
    if (n)
      faces.push({
        color: blue,
        points: patch(A, u, n, [A, B, C, ...extra], span),
      });
    draw("u", A, B, blue);
    draw("v", A, C, blue, false, false, true);
    if (n && auxiliary) {
      const end = along(A, n, 0.4 * span);
      draw("n", A, end, green);
      mark(end, "n", green);
    }
  };
  const right = (p: V3, u: V3, v: V3) => {
    const d = Math.min(0.05 * span, 0.3 * norm3(u), 0.3 * norm3(v));
    if (!d) return;
    const a = along(p, u, d),
      b = along(p, v, d),
      c = along(a, v, d);
    draw("corner", a, c, ink, false, false, true);
    draw("corner", c, b, ink, false, false, true);
  };
  const cornerAtH = (projection: typeof distances.line, source: V3) => {
    if (!projection || projection.distance === 0) return;
    // AB is only drawn as far as H. Turn the right-angle marker towards
    // the farther endpoint, also when H is exactly at A or B.
    const { foot: H, ratio } = projection;
    right(H, sub3(ratio < 0.5 ? B : A, H), sub3(source, H));
  };
  const angle = (p: V3, a: V3, b: V3, theta: SpaceAngle | null, k?: V3) => {
    if (!theta) return;
    const radius = Math.min(0.17 * span, 0.48 * norm3(a), 0.48 * norm3(b));
    if (!radius) return;
    arc = arcPoints(p, a, b, theta, radius, k);
    if (theta.kind === "right") right(p, a, b);
  };
  const infinite = (
    key: string,
    a: V3,
    b: V3,
    d: V3,
    color: string,
    endpoints: V3[] = [],
  ) => {
    if (norm3(d) > 0 && auxiliary) {
      const x = unit3(d),
        m = 0.09 * span,
        ext = endpoints.map((p) => dot3(sub3(p, a), x));
      helper(key + "Left", a, add3(a, mul3(x, Math.min(0, ...ext) - m)), color);
      helper(
        key + "Right",
        b,
        add3(a, mul3(x, Math.max(norm3(d), ...ext) + m)),
        color,
      );
    }
    draw(key, a, b, color);
  };

  if (mode === "vectors") {
    draw("u", A, B, blue);
    draw("v", A, C, green);
    if (operation === "dot") {
      const H = s.vectors.footV?.foot;
      if (H && auxiliary) {
        draw("projection", A, H, rust);
        helper("altitude", C, H);
        mark(H, "H", rust);
        if (!s.vectors.perpendicular) cornerAtH(s.vectors.footV, C);
      }
    } else {
      const delta =
        operation === "add"
          ? s.vectors.sum
          : operation === "subtract"
            ? s.vectors.difference
            : s.vectors.multiple;
      const end = add3(A, delta);
      if (auxiliary && operation === "add") {
        helper("copyV", B, end, green, true);
        helper("copyU", C, end, blue, true);
      }
      if (auxiliary && operation === "subtract") {
        helper("copyDiff", C, B, rust, true);
        helper("minusV", B, end, green, true);
      }
      draw("result", A, end, rust, true, operation === "scale");
      mark(end, "D", rust);
    }
    angle(A, u, v, s.vectors.angle, normals.alpha ?? undefined);
  }
  if (mode === "lines") {
    const I = s.lines.intersection;
    const extra = I && near(I) ? [I] : [];
    infinite("u", A, B, u, blue, extra);
    infinite("w", P, Q, w, rust, extra);
    if (extra.length) mark(extra[0], "I");
    if (s.lines.angle && auxiliary) {
      const ray = mul3(unit3(w), (s.exact.lineDot < 0n ? -1 : 1) * 0.55 * span);
      helper("parallelW", A, add3(A, ray), rust, true);
      angle(A, u, ray, s.lines.angle);
    }
  }
  if (mode === "linePlane") {
    const I = s.linePlane.intersection,
      K = distances.plane?.foot,
      L = distances.qPlane?.foot;
    const extra = I && near(I) ? [I] : [];
    base(normals.alpha, [...extra, ...(K && L ? [K, L] : [])]);
    infinite("w", P, Q, w, rust, extra);
    if (extra.length) mark(extra[0], "I");
    if (K && L && auxiliary) {
      helper("planeFoot", P, K);
      helper("secondFoot", Q, L);
      mark(K, "K", green);
      mark(L, "L", green);
      draw("projection", K, L, green);
      if (s.linePlane.angle) {
        const projection = s.linePlane.projection!;
        const ray = mul3(
          unit3(norm3(projection) ? projection : u),
          0.45 * span,
        );
        helper("translated", P, add3(P, ray), green, true);
        angle(P, w, ray, s.linePlane.angle);
      }
    }
  }
  if (mode === "planes") {
    base(normals.alpha);
    const n = normals.alpha,
      m = normals.beta;
    if (m) faces.push({ color: rust, points: patch(P, w, m, [P, Q, R], span) });
    draw("w", P, Q, rust);
    draw("pr", P, R, rust, false, false, true);
    if (m && auxiliary) {
      const end = along(P, m, 0.4 * span);
      draw("m", P, end, rust);
      mark(end, "m", rust);
      if (n && s.planes.angle) {
        const a = mul3(unit3(n), 0.4 * span);
        const b = mul3(unit3(m), (s.planes.dot! < 0n ? -1 : 1) * 0.4 * span);
        helper("foldedM", A, add3(A, b), rust, true);
        angle(A, a, b, s.planes.angle);
      }
    }
  }
  if (mode === "dihedral") {
    const { armC, armP } = s.dihedral,
      M = mean3([A, B]);
    const onEdge: V3[] = [];
    const wing = (key: string, point: V3, arm: V3 | null, color: string) => {
      if (!arm) return;
      const d = sub3(point, A),
        foot = sub3(point, arm);
      faces.push({ color, points: halfPlane(A, u, arm, d, span) });
      onEdge.push(foot);
      draw(key, M, along(M, arm, 0.45 * span), color);
      if (auxiliary) helper("wingFoot", point, foot, color);
    };
    wing("armC", C, armC, blue);
    wing("armP", P, armP, rust);
    infinite("u", A, B, u, ink, onEdge);
    if (armC && armP) {
      mark(M, "M");
      // offset has the exact sign of (AB × AC) · AP. Removing components
      // parallel to AB from AC and AP preserves this orientation.
      angle(
        M,
        mul3(unit3(armC), 0.45 * span),
        mul3(unit3(armP), 0.45 * span),
        s.dihedral.angle,
        (s.exact.offset ?? 0n) < 0n ? mul3(u, -1) : u,
      );
    }
  }
  if (mode === "distance") {
    const H = distances.line?.foot,
      K = distances.plane?.foot;
    const extra = H && K ? [H, K] : [];
    base(normals.alpha, extra);
    if (H) {
      if (distances.line?.outside && auxiliary)
        helper("extend", distances.line.ratio < 0 ? A : B, H, blue);
      draw("lineFoot", P, H, rust, false);
      mark(H, "H", rust);
      if (auxiliary) cornerAtH(distances.line, P);
    }
    if (K) {
      draw("planeFoot", P, K, green, false);
      mark(K, "K", green);
      if (auxiliary) {
        const ray = mul3(unit3(u), 0.15 * span);
        helper("parallel", K, add3(K, ray), blue);
        if (distances.plane?.distance) right(K, ray, sub3(P, K));
        if (H) helper("inPlane", K, H);
      }
    }
  }
  if (mode !== "vectors" && probe) {
    draw("probe", A, s.probe, green, true, true);
    mark(s.probe, "T", green);
  }
  for (const name of names)
    spots.push({
      name,
      point: s.points[name],
      text: name,
      color:
        name === "A" ? ink : name === "B" ? blue : name === "C" ? green : rust,
    });
  const all = [
    zero,
    ...spots.map((k) => k.point),
    ...faces.flatMap((f) => f.points),
    ...lines.flatMap((l) => [l.from, l.to]),
    ...arc,
  ];
  const axisEnds = axes.map((e) => {
    const positions = all.map((v) => dot3(e, v));
    const min = Math.min(-0.16 * span, ...positions) - 0.07 * span;
    const max = Math.max(0.42 * span, ...positions) + 0.13 * span;
    return [mul3(e, min), mul3(e, max)] as const;
  });
  const framePoints = [...all, ...axisEnds.flat()];
  const mid = (i: number) => {
    const values = framePoints.map((v) => v[i]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const center: V3 = [mid(0), mid(1), mid(2)];
  const raw =
    Math.max(...axisEnds.map(([from, to]) => norm3(sub3(to, from)))) / 7;
  const unit = 10 ** Math.floor(Math.log10(raw));
  const axisStep = +(
    ([1, 2, 5, 10].find((k) => k * unit >= raw) ?? 10) * unit
  ).toPrecision(5);
  const radius = Math.max(...framePoints.map((p) => norm3(sub3(p, center))));
  return {
    mode,
    names,
    lines,
    faces,
    spots,
    arc,
    framePoints,
    axisEnds,
    axisStep,
    center,
    radius,
  };
}
export type SpatialScene = ReturnType<typeof spatialScene>;
export function spatialFrame(
  width: number,
  height: number,
  scene: SpatialScene,
  camera: Camera3,
) {
  // In a shallow landscape viewport the circumsphere alone would
  // shrink a nearly horizontal scene to a few dozen pixels. Fit the
  // true projected endpoints with a single scale for both axes.
  const base = projector3(
    width,
    height,
    scene.center,
    scene.radius,
    { ...camera, zoom: 1 },
    18,
  );
  const fit = scene.framePoints.reduce((k, v) => {
    const { x, y } = base.project(v);
    return Math.min(
      k,
      (width / 2 - 18) / Math.abs(x - width / 2),
      (height / 2 - 18) / Math.abs(y - height / 2),
    );
  }, 1.75);
  return projector3(
    width,
    height,
    scene.center,
    scene.radius,
    { ...camera, zoom: camera.zoom * Math.max(1, fit) },
    18,
  );
}

// Convert a dragged screen point back into the plane through its start
// position parallel to the screen. In an orthogonal view the unobservable
// coordinate stays exactly as typed, including its sixth decimal.
export function movePoint(p: Projector3, start: V3, x: number, y: number): V3 {
  const fresh = p.unproject(x, y, p.project(start).depth);
  // An ordinary scene snaps to hundredths. A scene expressed in tiny
  // units must not collapse all nonzero points on the first pointer move.
  const ticks = 10 ** Math.min(6, Math.max(2, Math.ceil(Math.log10(p.scale))));
  const value = (i: number) =>
    Math.abs(p.sight[i]) > 1 - 1e-12
      ? start[i]
      : Math.min(100, Math.max(-100, Math.round(fresh[i] * ticks) / ticks)) ||
        0;
  return [value(0), value(1), value(2)];
}

function arrow(p: Projector3, l: Segment3) {
  const { from, to, color, thin } = l,
    a = p.project(from),
    b = p.project(to);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  let shape = segment3(
    p,
    from,
    to,
    color,
    thin ? 1.4 : 2.5,
    l.dash ? "5 4" : "",
  );
  if (l.arrow && d > 5) {
    const x = (b.x - a.x) / d,
      y = (b.y - a.y) / d,
      s = Math.min(d * 0.55, thin ? 8 : 11);
    const back = (m: number) =>
      px3(b.x - x * s + m * y * s * 0.43) +
      " " +
      px3(b.y - y * s - m * x * s * 0.43);
    shape +=
      '<path d="M' +
      px3(b.x) +
      " " +
      px3(b.y) +
      "L" +
      back(1) +
      "L" +
      back(-1) +
      'Z" stroke="none" fill="' +
      color +
      '"/>';
  }
  return '<g data-sv-line="' + l.key + '">' + shape + "</g>";
}
export function spatialPlot(
  scene: SpatialScene,
  p: Projector3,
  selected: PointName,
  showAxes = true,
  showNames = true,
) {
  // While dragging, the locked view may put a large scaled result behind
  // the eye. Leave out only off-camera guides until the automatic refit.
  const safe = (v: V3) =>
    !p.perspective || dot3(sub3(v, p.center), p.sight) < 0.95 * p.distance;
  const names: Label3[] = [];
  let content = "";
  if (showAxes) {
    // Place grid lines on a real coordinate plane. In a standard front
    // or side view the horizontal plane would collapse to a line.
    const [i, j] =
      Math.abs(p.sight[1]) > 1 - 1e-12
        ? [0, 2]
        : Math.abs(p.sight[0]) > 1 - 1e-12
          ? [1, 2]
          : [0, 1];
    content += '<g data-sv-grid="' + "xyz"[i] + "xyz"[j] + '">';
    for (const [a, b] of [
      [i, j],
      [j, i],
    ]) {
      const [low, high] = scene.axisEnds[a];
      for (let k = -7; k <= 7; k++) {
        const d = k * scene.axisStep;
        if (k === 0 || d <= low[a] || d >= high[a]) continue;
        const offset = mul3(axes[a], d);
        const [v, w] = scene.axisEnds[b].map((base) => add3(base, offset));
        if (safe(v) && safe(w)) content += segment3(p, v, w, "var(--grid)", 1);
      }
    }
    content += "</g>";
    for (const [i, [from, to]] of scene.axisEnds.entries()) {
      if (!safe(from) || !safe(to)) continue;
      content += arrow(p, {
        from,
        to,
        key: "xyz"[i],
        color: axis,
        thin: true,
        dash: false,
        arrow: true,
      });
      const a = p.project(from),
        b = p.project(to),
        length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length > 12) {
        const tx = (-(b.y - a.y) / length) * 2.3,
          ty = ((b.x - a.x) / length) * 2.3;
        const step = scene.axisStep;
        for (let j = -7; j <= 7; j++) {
          if (j === 0 || j * step <= from[i] || j * step >= to[i]) continue;
          const v = p.project(mul3(axes[i], j * step));
          content += line(v.x - tx, v.y - ty, v.x + tx, v.y + ty, axis, 1);
        }
      }
      names.push({ point: to, text: "xyz"[i], color: "var(--muted)" });
    }
    if (safe(zero))
      names.push({ point: zero, text: "O", color: "var(--muted)" });
  }
  for (const { points, color } of scene.faces) {
    if (points.every(safe))
      content +=
        '<path data-sv-plane="" d="' +
        path3(p, points, true) +
        '" fill="' +
        color +
        '" fill-opacity=".115" stroke="' +
        color +
        '" stroke-opacity=".65" stroke-width="1.25"/>';
  }
  for (const l of scene.lines)
    if (safe(l.from) && safe(l.to)) content += arrow(p, l);
  if (scene.arc.length && scene.arc.every(safe))
    content +=
      '<path data-sv-angle="" d="' +
      path3(p, scene.arc) +
      '" stroke="' +
      rust +
      '" stroke-width="2.2"/>';
  const spots = scene.spots
    .filter((k) => safe(k.point))
    .sort((a, b) => Number(a.name === selected) - Number(b.name === selected));
  for (const k of spots) {
    const { x, y } = p.project(k.point);
    names.push(k);
    if (k.name) {
      content +=
        '<g data-sv-point="' +
        k.name +
        '">' +
        dot(x, y, k.color!, true, 3.4) +
        (k.name === selected
          ? '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="9.5" stroke="' +
            rust +
            '" stroke-width="1.8" fill="none"/>'
          : "") +
        "</g>";
    } else content += dot(x, y, k.color!, false, 2.2);
  }
  if (showNames) content += labels3(p, names);
  return svg(
    p.width,
    p.height,
    content,
    "空间直角坐标图，当前选中点 " + selected,
  );
}
