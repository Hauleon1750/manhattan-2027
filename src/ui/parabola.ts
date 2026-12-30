import { parabolaExamples, parabolaNotes } from "../lessons/parabola.ts";
import { segments } from "./controls.ts";
import { parameterInputs } from "./parameters.ts";
import { icon } from "./icons.ts";

const read = (key: string) => `<span class="readout" data-pa="${key}"></span>`;
const group = (name: string, label: string, buttons: string[], initial = 0) =>
  `<div class="pa-${name}" role="group" aria-label="${label}">${segments(buttons, initial)}</div>`;
const demos = parabolaExamples
  .map(
    ({ title, example }) =>
      `<button data-pa-example="${example}"><b>例 ${example}</b><span>${title}</span>${icon("play")}</button>`,
  )
  .join("");
const notes = parabolaNotes
  .map(
    ([title, ...rows]) =>
      `<details><summary>${title}</summary>${rows.map((text) => "<p>" + text + "</p>").join("")}</details>`,
  )
  .join("");
const hint =
  '<div class="coeff-note"><p class="error readout" role="alert"></p><p class="hint readout"></p></div>';
const rows = Array.from(
  { length: 9 },
  () => '<div><dt></dt><dd class="readout"></dd></div>',
).join("");
export function parabolaMarkup(curve: number[], line: number[]) {
  return `<section class="board pa-board">
 <div class="toolbar">
  ${group("kind", "选择曲线", ["抛物线", "椭圆", "双曲线"])}
  <button class="reset">${icon("reset")}重置</button>
 </div>
 <div class="plot pa-plot"></div>
 ${group("picks", "选择拖动目标", ["P 动点", "F 焦点", "K 方向"], 1)}
 <div class="pa-brief" role="status" aria-atomic="true">${read("status")}${read("summary")}</div>
 </section>
 <section class="panel pa-panel">
  <h2>曲线与方向</h2>
  <div class="pa-direction">
   ${group("opening", "抛物线开口", ["向右", "向左", "向上", "向下"])}
   ${group("axis", "焦点所在的轴", ["焦点在 x 轴", "焦点在 y 轴"])}
  </div>
  <p class="hint readout pa-hint"></p>
  <section class="pa-editor pa-curve">
   ${parameterInputs(curve, "pt", ["焦准距", "动点"])}${hint}
  </section>
  <section class="pa-part pa-editor pa-line">
   <h2>直线与条件</h2>
   ${group("mode", "选择直线条件", ["调截距", "过定点", "中点弦", "焦点弦"], 3)}
   ${group("tilt", "直线方向", ["使用斜率", "竖直线"])}
   ${parameterInputs(line, "knj", ["斜率", "截距", "纵坐标"])}${hint}
   <p class="pa-method">${read("method")}</p>
   ${group("layers", "图板辅助", ["辅助线", "弦中点", "全景"])}
   <p class="hint readout pa-view"></p>
  </section>
  <section class="pa-part">
   <h2>从方程到交点</h2>
   <div class="pa-equations">${read("curve")}${read("linear")}${read("elimination")}${read("basis")}</div>
   <dl class="pa-rows">${rows}</dl>
   <p class="hint">联立式中的 A、B、C 是系数，图上的 A、B 是交点。</p>
   <p class="hint readout" data-pa="precision"></p>
   <ol class="pa-proof"><li>${read("first")}</li><li>${read("second")}</li><li>${read("third")}</li></ol>
  </section>
  <section class="pa-part">
   <h2>焦点与准线</h2>
   <dl class="pa-features">
    <div><dt>焦点</dt><dd>${read("focus")}</dd></div>
    <div><dt>准线</dt><dd>${read("directrix")}</dd></div>
    <div><dt class="pa-point-label">动点</dt><dd>${read("point")}</dd></div>
    <div><dt>距离关系</dt><dd>${read("relation")}</dd></div>
   </dl>
   ${read("invariant")}
  </section>
  <section class="pa-part">
   <h2>平行弦的范围与最值</h2>
   <p class="hint">先保持当前方向，再让直线平行移动。斜率存在时 n 为纵截距，竖直时 n 为横截距。这里只讨论两个端点不同的弦。</p>
   <div class="pa-bounds">${read("range")}${read("extreme")}</div>
   <button class="pa-record">保留本次精确代入</button>
   <p class="hint">长系数或界限 R 可在这里核对。保留的内容只在点按时更新，方便与新参数比较。</p>
   <div class="pa-exact" hidden></div>
  </section>
  <section class="pa-part">
   <h2>载入例题</h2>
   <div class="pa-demos">${demos}</div><div class="pa-solution" hidden></div>
  </section>
  <section class="pa-part">
   <h2>知识速查与易错点</h2>
   <div class="set-guide" aria-label="圆锥曲线综合知识速查">${notes}</div>
   <div class="pa-links"><a href="#lines">直线与距离</a><a href="#conics">椭圆与双曲线</a><a href="#curve">二次方程与零点</a></div>
  </section>
 </section>`;
}
