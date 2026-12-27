import { triangleNotes } from "../content.ts";
import {
  indices,
  known,
  projectOnLine,
  triple,
  type Mode,
  type Vertices,
  type Point,
} from "../math/triangle.ts";
import type { Plane } from "../draw/triangle.ts";
import { segments, slider } from "./controls.ts";
import { icon } from "./icons.ts";

export const modes = Object.keys(known) as Mode[];
export const rows = [
  "面积 S",
  "周长 L",
  "底 a 的高",
  "底 b 的高",
  "底 c 的高",
  "半径 R",
  "边 a",
  "边 b",
  "边 c",
  "角 A",
  "角 B",
  "角 C",
];

const guide = triangleNotes
  .map(
    ({ title, lines }) =>
      `<details><summary>${title}</summary>${lines.map((s) => "<p>" + s + "</p>").join("")}</details>`,
  )
  .join("");

const inputRows = indices
  .map(
    (i) => `<div class="coeff">
  <label for="tri-field-${i}"><span></span><i></i></label>
  ${slider("已知量", 1, 0, 20, 0.1)}
  <div class="tri-field"><input id="tri-field-${i}" type="text" inputmode="decimal" maxlength="14" autocomplete="off" spellcheck="false" aria-describedby="tri-condition"><span aria-hidden="true"></span></div>
</div>`,
  )
  .join("");

const pairs = indices
  .map(
    (i) => `<button aria-label="突出显示边 ${"abc"[i]} 和角 ${"ABC"[i]}">
 <span><i>${"abc"[i]}</i><b class="readout"></b></span>
 <span><i>${"ABC"[i]}</i><b class="readout"></b></span>
</button>`,
  )
  .join("");

const sine = indices
  .map((i) => `<span>${"abc"[i]} / sin ${"ABC"[i]}</span>`)
  .join(" = ");

export const triangleMarkup = `<section class="board triangle-board">
  <div class="toolbar">
    <div class="tri-guides" role="group" aria-label="图形辅助">
      <button class="show-height">高线</button><button class="show-circle">外接圆</button><button class="overlay">两解叠图</button>
    </div>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot triangle-plot"></div>
  <div role="group" aria-label="边与对角联动" class="tri-pairs">${pairs}</div>
  <div class="tri-quick"><span>面积 <b class="readout"></b></span><span>周长 <b class="readout"></b></span><span><span class="base-label"></span> <b class="readout"></b></span></div>
  <div class="tri-equations">
    <p class="tri-sine readout">${sine} = 2R</p>
    <p class="tri-cosine readout"><span></span> = <b></b> cos <span></span></p>
  </div>
</section>
<section class="panel triangle-panel">
  <div class="tri-modes" role="group" aria-label="已知条件">${segments(modes, 4)}</div>
  <p class="tri-known readout"></p>
  <div class="coeffs">${inputRows}</div>
  <div class="solutions">
    <output class="readout count"></output>
    ${segments(["解一", "解二"], 0)}
  </div>
  <p class="readout condition" id="tri-condition"></p>
  <div class="tri-samples" role="group" aria-label="载入例题">
    <button>无解</button><button>相切</button><button>双解</button><button>直角</button>
  </div>
  <p class="hint">拖动任一顶点进入三边测量。点选图下的边和对角，切换底边、高线与公式。蓝色虚线三角形表示另一解。</p>
  <p class="hint">输入边长大于 0 且不超过 100，内角在 0° 和 180° 之间，最多六位小数。选择条件可载入例题。</p>
  <section class="tri-section tri-proof">
    <h2>怎样解这道题</h2>
    <ol>${indices.map(() => '<li class="readout"></li>').join("")}</ol>
  </section>
  <section class="tri-section">
    <h2>代入定理验证</h2>
    <div class="tri-laws">
      <h3>正弦定理</h3>
      <p class="readout" data-law="substitution"></p>
      <p class="readout" data-law="sine"></p>
      <p class="readout" data-law="radius"></p>
      <p class="hint readout circle-note"></p>
      <h3>余弦定理与勾股定理</h3>
      <p class="readout" data-law="cosine"></p>
      <p class="readout" data-law="correction"></p>
      <p class="readout" data-law="comparison"></p>
      <p class="readout" data-law="reason"></p>
      <h3>三角形面积</h3>
      <p class="readout" data-law="area"></p>
      <p class="readout" data-law="base"></p>
      <p class="readout" data-law="height"></p>
      <p class="hint">面积公式中的夹角是底边的对角。求高时，用一条邻边乘它与底边夹角的正弦，垂足也可以在底边的延长线上。</p>
    </div>
  </section>
  <section class="tri-section">
    <h2>几何量对照</h2>
    <table class="tri-table" aria-label="两解的边角及几何量"><thead><tr><th>几何量</th><th>解一</th><th>解二</th></tr></thead>
    <tbody>${rows.map((name) => `<tr><th scope="row">${name}</th><td><span class="readout"></span></td><td><span class="readout"></span></td></tr>`).join("")}</tbody></table>
    <p class="hint">图下为简明读数，表内保留更多有效数字。所有推导使用未舍入的计算值。“—”表示该项不适用。</p>
  </section>
  <section class="set-guide" aria-label="解三角形知识速查">${guide}</section>
</section>`;

// Capture on the persistent wrapper. The child SVG is replaced on every
// move, but its viewBox and projection stay fixed for the whole gesture.
export function bindVertices(
  target: HTMLElement,
  current: () => { points?: Vertices; plane: Plane },
  move: (points: Vertices, plane: Plane) => void,
  select: (index: number) => void,
) {
  let drag:
    | {
        pointer: number;
        index: number;
        points: Vertices;
        plane: Plane;
        matrix: DOMMatrix;
        start: Point;
        last?: Point;
        moved: boolean;
      }
    | undefined;
  target.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const { points, plane } = current();
    const matrix = target.querySelector("svg")?.getScreenCTM();
    if (!points || !matrix) return;
    const distance = triple((i) => {
      const p = plane.project(points[i]);
      const q = new DOMPoint(p.x, p.y).matrixTransform(matrix);
      return Math.hypot(q.x - e.clientX, q.y - e.clientY);
    });
    const d = Math.min(...distance);
    if (d > 24) return;
    drag = {
      pointer: e.pointerId,
      index: distance.indexOf(d),
      points,
      plane,
      matrix: matrix.inverse(),
      start: { x: e.clientX, y: e.clientY },
      moved: false,
    };
    target.setPointerCapture(e.pointerId);
  };
  // A captured drag belongs to the drawing. Otherwise Chromium can
  // interpret a fast release as a fling and suppress the very next tap.
  target.ontouchstart = (e) => {
    if (drag && e.touches.length === 1 && e.cancelable) e.preventDefault();
  };
  const update = (e: PointerEvent) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (drag.last?.x === e.clientX && drag.last.y === e.clientY) return;
    const { index: i, points, plane, matrix, start } = drag;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 2) return;
    drag.moved = true;
    drag.last = { x: e.clientX, y: e.clientY };
    const p = plane.project(points[i]);
    const clamp = (x: number, size: number) =>
      Math.max(23, Math.min(size - 23, x));
    const q = plane.unproject({
      x: clamp(p.x + matrix.a * dx + matrix.c * dy, plane.width),
      y: clamp(p.y + matrix.b * dx + matrix.d * dy, plane.height),
    });
    // A one-pixel snap makes exact collinearity reachable with a finger.
    // Sliders and numerical entry never pass through this gesture rule.
    const f = projectOnLine(q, points[(i + 1) % 3], points[(i + 2) % 3]);
    const next: Vertices = [...points];
    next[i] = Math.hypot(q.x - f.x, q.y - f.y) * plane.scale <= 1 ? f : q;
    move(next, plane);
  };
  target.onpointermove = update;
  target.onpointerup = (e) => {
    if (drag?.pointer !== e.pointerId) return;
    // The release may carry a newer position than the last delivered move.
    update(e);
    const { moved, index } = drag;
    drag = undefined;
    if (!moved) select(index);
  };
  target.onlostpointercapture = target.onpointercancel = (e) => {
    if (drag?.pointer === e.pointerId) drag = undefined;
  };
  return () => {
    if (drag && target.hasPointerCapture(drag.pointer))
      target.releasePointerCapture(drag.pointer);
    drag = undefined;
  };
}
