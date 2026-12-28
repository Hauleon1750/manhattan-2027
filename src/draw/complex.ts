import { determinant, isZero, origin, v, type Vec } from "../math/vectors.ts";
import type { ComplexState } from "../math/complex.ts";
import type { VectorPlane, VectorSketch } from "./vectors.ts";
import { svg, line, label, dot, blue, green, rust } from "./svg.ts";

const names = {
  add: "和",
  subtract: "差",
  multiply: "积",
  divide: "商",
  conjugate: "共轭",
  power: "旋转",
};

// Screen y grows downward. Use the mathematical direction for the sweep,
// with a separate flag for three counterclockwise quarter turns.
function rotationArc(m: ComplexState, plane: VectorPlane) {
  if (!m.rotation?.degrees || !m.c || isZero(m.source) || isZero(m.c))
    return "";
  const { degrees } = m.rotation;
  const o = plane.project(origin);
  const radius = Math.min(
    33,
    plane.scale * 0.55 * Math.min(m.selected.modulus, Math.hypot(m.c.x, m.c.y)),
  );
  if (radius < 4) return "";
  const onArc = (p: Vec) => {
    const s = radius / Math.hypot(p.x, p.y);
    return v(o.x + s * p.x, o.y - s * p.y);
  };
  const a = onArc(m.source),
    b = onArc(m.c);
  const flags = (Math.abs(degrees) > 180 ? 1 : 0) + " " + (degrees > 0 ? 0 : 1);
  const path =
    "M" +
    a.x +
    "," +
    a.y +
    " A" +
    radius +
    " " +
    radius +
    " 0 " +
    flags +
    " " +
    b.x +
    "," +
    b.y;
  let ink =
    '<path class="complex-arc" d="' +
    path +
    '" fill="none" stroke="' +
    rust +
    '" stroke-width="2"/>';
  const arcLength = (radius * Math.abs(degrees) * Math.PI) / 180;
  if (arcLength > 8) {
    const angle =
      (Math.atan2(b.y - o.y, b.x - o.x) * 180) / Math.PI +
      (degrees > 0 ? -90 : 90);
    ink +=
      '<path class="complex-turn" d="M0,0 L-7,-3 L-7,3 Z" transform="translate(' +
      b.x +
      " " +
      b.y +
      ") rotate(" +
      angle +
      ')" fill="' +
      rust +
      '" stroke="none"/>';
  }
  return ink;
}

function guides(m: ComplexState, plane: VectorPlane) {
  if (!m.c) return "";
  const { project } = plane;
  const a = project(m.source),
    b = project(m.c);
  let ink = rotationArc(m, plane);
  if (m.op === "conjugate" && m.source.y !== 0) {
    ink +=
      '<g class="complex-mirror">' + line(a.x, a.y, b.x, b.y, rust, 1.7, "4 3");
    if (Math.abs(b.y - a.y) > 28) {
      const y = plane.height / 2;
      ink +=
        '<path d="M' +
        a.x +
        " " +
        (y - 7) +
        'h7v7" stroke="' +
        rust +
        '" stroke-width="1.4"/>';
    }
    ink += "</g>";
  }
  if (!isZero(m.c))
    ink +=
      '<g class="complex-result-point">' +
      dot(b.x, b.y, rust, false, 4) +
      "</g>";
  return ink;
}

export function complexSketch(
  m: ComplexState,
  inputsOnly = false,
): VectorSketch {
  const { a, b, c, op } = m;
  const name = inputsOnly
    ? "只显示原数与所选点的分量"
    : c
      ? "棕色表示" + names[op] + "的结果"
      : "除数为零，商无定义";
  const scene: VectorSketch = {
    state: { a, b, c: inputsOnly ? null : c, mode: "complex" },
    axisNames: ["实轴", "虚轴"],
    avoidArrowLabels: true,
    arrows: [],
    corners: [],
    name: "等比例复平面，蓝色为 z₁，绿色为 z₂。" + name + "。",
  };
  const { arrows } = scene;
  if (c && !inputsOnly) {
    scene.guides = (plane) => guides(m, plane);
    if (op === "add" && !isZero(a) && !isZero(b)) {
      arrows.push(
        { id: "shift-b", start: a, end: c, tag: "", tone: "b", dashed: true },
        { id: "shift-a", start: b, end: c, tag: "", tone: "a", dashed: true },
      );
      if (determinant(a, b)) scene.corners = [origin, a, c, b];
    }
    if (op === "subtract" && !m.equal)
      arrows.push({
        id: "difference",
        start: b,
        end: a,
        tag: "",
        tone: "c",
        dashed: true,
      });
  }
  arrows.push(
    { id: "a", start: origin, end: a, tag: "z₁", tone: "a", dashed: false },
    { id: "b", start: origin, end: b, tag: "z₂", tone: "b", dashed: false },
  );
  if (c && !inputsOnly)
    arrows.push({
      id: "c",
      start: origin,
      end: c,
      tag: names[op],
      tone: "c",
      dashed: false,
    });
  return scene;
}

export function powerDiagram(power: ComplexState["power"]) {
  const axis = "var(--axis)",
    ink = "var(--ink)";
  let marks = line(20, 76, 152, 76, axis) + line(86, 13, 86, 139, axis);
  marks +=
    '<circle cx="86" cy="76" r="49" stroke="' + blue + '" stroke-width="1.6"/>';
  const names = ["1", "i", "−1", "−i"];
  const positions = [
    [135, 76, 155, 81],
    [86, 27, 86, 15],
    [37, 76, 15, 81],
    [86, 125, 86, 146],
  ];
  for (const [index, [x, y, lx, ly]] of positions.entries()) {
    const active = power.remainder === index;
    const color = active ? rust : green;
    marks +=
      '<g data-residue="' +
      index +
      '" class="' +
      (active ? "cycle-active" : "cycle-step") +
      '">' +
      dot(x, y, color, active, active ? 6 : 4) +
      label(lx, ly, names[index], active ? rust : ink, 16) +
      "</g>";
  }
  marks +=
    '<path d="M112 76 A26 26 0 0 0 86 50 M86 50 l7 -3 M86 50 l6 5" fill="none" stroke="' +
    rust +
    '" stroke-width="2"/>';
  return svg(
    172,
    152,
    marks,
    "虚数单位的幂每四次循环，当前值为 " + names[power.remainder],
  );
}
