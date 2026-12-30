import { conicsExamples, conicsNotes } from "../lessons/conics.ts";
import { segments } from "./controls.ts";
import { icon } from "./icons.ts";
import { parameterInputs } from "./parameters.ts";

const read = (key: string) => `<span class="readout" data-cn="${key}"></span>`;
const rows = Array.from(
  { length: 14 },
  () => '<div><dt></dt><dd class="readout"></dd></div>',
).join("");
const guide = conicsNotes
  .map(
    ([title, ...paragraphs]) =>
      `<details><summary>${title}</summary>${paragraphs.map((s) => "<p>" + s + "</p>").join("")}</details>`,
  )
  .join("");
const demos = conicsExamples
  .map(
    ({ title, example }) =>
      `<button data-cn-example="${example}"><b>例 ${example}</b><span>${title}</span>${icon("play")}</button>`,
  )
  .join("");
export function conicsMarkup(values: number[]) {
  return `<section class="board cn-board">
   <div class="toolbar">
    <div class="cn-mode" role="group" aria-label="选择曲线">${segments(["椭圆", "双曲线"], 0)}</div>
    <button class="reset">${icon("reset")}重置</button>
   </div>
   <div class="plot cn-plot"></div>
   <div class="cn-brief">
    <div>${read("d1")}${read("d2")}</div>
    <div>${read("invariant")}${read("eShort")}</div>
   </div>
   <div class="cn-playbar">
    <div class="cn-motion" role="group" aria-label="演示主题">${segments(["描点生成", "离心率变化"], 0)}</div>
    <button class="cn-play">播放</button>
   </div>
   <progress class="cn-progress" aria-label="演示进度" value="0" max="1"></progress>
  </section>
  <section class="panel cn-panel">
   <h2 class="cn-title">${read("status")}</h2>
   <div class="cn-axis" role="group" aria-label="焦点所在坐标轴">${segments(["焦点在 x 轴", "焦点在 y 轴"], 0)}</div>
   <p class="hint readout cn-hint"></p>
   <section class="cn-editor">
    ${parameterInputs(values, "abθ", ["长半轴", "短半轴", "动点"])}
    <div class="coeff-note"><p class="error readout" role="alert"></p><p class="hint readout"></p></div>
    <div class="cn-jump" role="group" aria-label="动点与半轴选项">
     <div class="cn-branch">${segments(["长轴端", "短轴端"], -1)}</div>
     <button class="cn-swap">互换半轴与方向</button>
    </div>
   </section>
   <section class="cn-part">
    <h2>分步演示</h2>
    <p class="hint readout cn-help"></p>
    <div class="cn-steps" role="group" aria-label="演示进度控制">
     <button>起点</button><button>上一步</button><button>下一步</button><button>终点</button>
    </div>
    <div class="cn-layers" role="group" aria-label="图板辅助">${segments(["两轴标记", "焦点三角形", "准线与渐近线", "全景"], 0)}</div>
    <p class="hint readout cn-view"></p>
   </section>
   <section class="cn-part">
    <h2>标准方程与焦点</h2>
    <div class="cn-equation">${read("equation")}${read("relation")}</div>
    <dl class="cn-formulas">${rows}</dl>
    <p class="hint">≈ 表示近似。图板距离最多保留八位有效数字，离心率最多七位，表中近似值最多十位。极近的点或线可能重叠，曲线类型按原始数据判断。两条焦半径的近似读数有时相同，不能直接用它们作差。请核对未舍入的距离关系与 2a。</p>
   </section>
   <section class="cn-part">
    <h2>从方程看距离关系</h2>
    <ol class="cn-proof"><li>${read("first")}</li><li>${read("second")}</li><li>${read("third")}</li></ol>
   </section>
   <section class="cn-part">
    <h2>载入例题</h2>
    <div class="cn-demos">${demos}</div>
    <div class="cn-solution" hidden></div>
   </section>
   <section class="cn-part">
    <h2>知识速查与易错点</h2>
    <div class="set-guide" aria-label="椭圆与双曲线知识速查">${guide}</div>
    <div class="cn-links"><a href="#lines">点到直线距离</a><a href="#trig">单位圆描点</a><a href="#triangle">余弦定理</a></div>
   </section>
  </section>`;
}
