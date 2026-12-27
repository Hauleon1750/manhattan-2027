import { vectorNotes } from "../content.ts";
import type { Handle, VectorPlane } from "../draw/vectors.ts";
import { v, type Vec, type VectorMode } from "../math/vectors.ts";
import { icon } from "./icons.ts";
import { segments } from "./controls.ts";
import { parameterInputs } from "./parameters.ts";

export const defaults = [3, 1, -1, 2, 2, -1, 5, 4];
export const operations: VectorMode[] = [
  "add",
  "subtract",
  "scale",
  "translate",
  "unit",
  "combine",
];
const names = ["加法", "减法", "数乘", "平移", "单位向量", "线性组合"];
const guide = vectorNotes
  .map(
    ({ title, lines }) =>
      `<details><summary>${title}</summary>${lines.map((s) => "<p>" + s + "</p>").join("")}</details>`,
  )
  .join("");
const note = (text: string) =>
  `<div class="coeff-note"><div class="error readout" role="alert"></div><p class="hint readout">${text}</p></div>`;
const pick = ["a", "b"]
  .map(
    (k) => `<button class="v-${k}" aria-label="选择向量 ${k} 的端点和分量">
  <span class="readout"><i>${k}</i> <b></b></span><small class="readout"></small>
</button>`,
  )
  .join("");
const detail = ["a", "b", "c"]
  .map(
    (k) => `<div class="v-detail v-${k}"><i>${k}</i><div>
  <b class="readout"></b><span class="readout"></span><small class="readout"></small>
</div></div>`,
  )
  .join("");

export const vectorMarkup = `<section class="board vector-board">
  <div class="toolbar">
    <div class="v-law" role="group" aria-label="作图法则">${segments(["三角形法则", "平行四边形"], 0)}</div>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot vector-plot"></div>
  <div class="v-pick" role="group" aria-label="选择要观察的向量">${pick}</div>
  <div class="v-result">
    <p class="readout"><b class="v-c"></b><span class="v-a"></span><span></span><span class="v-b"></span><strong class="v-c"></strong></p>
    <p class="readout v-brief"></p>
  </div>
</section>
<section class="panel vector-panel">
  <div class="v-ops" role="group" aria-label="向量运算">${segments(names, 0)}</div>
  <section class="v-coords" aria-label="两个向量的坐标">
    ${parameterInputs(defaults.slice(0, 4), "xyuv", ["a", "a", "b", "b"])}
    ${note("拖动图中圆点或输入坐标。端点重合时，先点图下的 a 或 b 再拖。")}
  </section>
  <div class="v-samples" role="group" aria-label="特殊向量示例">
    <button>相等</button><button>相反</button><button>零向量</button><button>共线</button>
  </div>
  <div class="v-relation">
    <p class="readout v-det"></p>
    <p class="readout v-condition"></p>
  </div>
  <p class="hint">滑块初始范围为 −10 到 10。坐标与系数可输入 −100 到 100，最多六位小数。点 ± 变号。</p>
  <section class="v-section v-factors">
    <div class="v-heading"><h2>数乘与线性组合</h2><button>求合向量</button></div>
    ${parameterInputs(defaults.slice(4, 6), "λμ")}
    ${note("调 λ 观察数乘。选“线性组合”或调 μ，观察 λa + μb。")}
    <p class="readout v-term v-a"></p>
    <p class="readout v-term v-b"></p>
    <p class="readout v-term v-c"></p>
  </section>
  <section class="v-section v-target">
    <div class="v-heading"><h2>基底与分解</h2><button>求分解系数</button></div>
    <p class="hint">平面向量基本定理指出，若 a、b 不共线，则任一目标向量都能唯一地写成 λa + μb。</p>
    ${parameterInputs(defaults.slice(6), "st")}
    ${note("输入目标 c = (s, t)，反求 λ、μ。这里的解独立于上方手动设置的系数。")}
    <div class="v-solution">
      <p class="readout v-count"></p>
      <p class="readout v-lambda v-a"><span></span><wbr><span></span></p>
      <p class="readout v-mu v-b"><span></span><wbr><span></span></p>
      <p class="readout v-explain"></p>
    </div>
  </section>
  <section class="v-section v-proof">
    <h2>看图推导</h2>
    <ol><li class="readout"></li><li class="readout"></li><li class="readout"></li></ol>
  </section>
  <section class="v-section">
    <h2>坐标、模与方向角</h2>
    ${detail}
    <p class="hint">方向角从 x 轴正向逆时针量起。图下显示简要读数，此处保留更多有效数字。共线判断使用原始坐标。</p>
  </section>
  <section class="set-guide" aria-label="平面向量知识速查">${guide}</section>
</section>`;

// Capture on the persistent wrapper and keep the same projection until
// release. A finger can start anywhere in the 48px target without a jump.
export function bindVectorDrag(
  plot: HTMLElement,
  current: () => { focus: Handle; a: Vec; b: Vec; plane: VectorPlane },
  move: (key: Handle, p: Vec, plane: VectorPlane) => void,
  finish: (key: Handle) => void,
) {
  let drag:
    | {
        pointer: number;
        key: Handle;
        original: Vec;
        plane: VectorPlane;
        inverse: DOMMatrix;
        start: Vec;
        last?: Vec;
      }
    | undefined;
  plot.onpointerdown = (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const model = current();
    const matrix = plot.querySelector("svg")?.getScreenCTM();
    if (!matrix) return;
    const distance = (p: Vec) => {
      const { x, y } = model.plane.project(p);
      const q = new DOMPoint(x, y).matrixTransform(matrix);
      return Math.hypot(event.clientX - q.x, event.clientY - q.y);
    };
    const a = distance(model.a),
      b = distance(model.b);
    if (Math.min(a, b) > 24) return;
    const key = Math.abs(a - b) < 1 ? model.focus : a < b ? "a" : "b";
    drag = {
      pointer: event.pointerId,
      key,
      original: model[key],
      plane: model.plane,
      inverse: matrix.inverse(),
      start: v(event.clientX, event.clientY),
    };
    plot.setPointerCapture(event.pointerId);
  };
  plot.ontouchstart = (e) => {
    if (drag && e.touches.length === 1 && e.cancelable) e.preventDefault();
  };
  const update = (e: PointerEvent) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (drag.last?.x === e.clientX && drag.last.y === e.clientY) return;
    const { key, start, original, plane, inverse } = drag;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (!drag.last && Math.hypot(dx, dy) < 2) return;
    drag.last = v(e.clientX, e.clientY);
    const point = plane.project(original);
    const clamp = (n: number, max: number) =>
      Math.max(14, Math.min(max - 14, n));
    const q = plane.unproject(
      v(
        clamp(point.x + inverse.a * dx + inverse.c * dy, plane.width),
        clamp(point.y + inverse.b * dx + inverse.d * dy, plane.height),
      ),
    );
    // Snap only dragged components, preserving untouched precise inputs.
    const digits = Math.max(
      1,
      Math.min(6, Math.floor(Math.log10(plane.scale / 3))),
    );
    const factor = 10 ** digits;
    const snap = (n: number, old: number) =>
      Math.abs(n - old) * plane.scale < 0.5
        ? old
        : Math.abs(n) * plane.scale < 2
          ? 0
          : Math.max(-100, Math.min(100, Math.round(n * factor) / factor));
    move(key, v(snap(q.x, original.x), snap(q.y, original.y)), plane);
  };
  plot.onpointermove = update;
  const release = (e: PointerEvent) => {
    if (drag?.pointer !== e.pointerId) return;
    const key = drag.key;
    drag = undefined;
    finish(key);
  };
  plot.onpointerup = (e) => {
    update(e);
    release(e);
  };
  plot.onpointercancel = plot.onlostpointercapture = release;
  return () => {
    if (drag && plot.hasPointerCapture(drag.pointer))
      plot.releasePointerCapture(drag.pointer);
    drag = undefined;
  };
}
