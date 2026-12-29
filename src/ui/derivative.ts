import { derivativeNotes } from "../content.ts";
import {
  presets,
  validParameter,
  type DerivativeId,
} from "../math/derivative.ts";
import { icon } from "./icons.ts";
import { segments } from "./controls.ts";
import { parameterInputs, type ParameterRules } from "./parameters.ts";

export const choices = Object.keys(presets) as DerivativeId[];
export const parameterRules: ParameterRules = {
  signed: true,
  range: (n, i) => {
    const max = i === 0 ? 4 : 8;
    return [-max, max, Number.isInteger(n * 10) ? 0.1 : 0.000001];
  },
  accepts: validParameter,
  error: "x₀ 限 ±4，h 限 ±8，最多六位小数。",
};
const read = (key: string) =>
  '<span class="readout" data-dt="' + key + '"></span>';
const guide = derivativeNotes
  .map(
    ({ title, lines }) =>
      "<details><summary>" +
      title +
      "</summary>" +
      lines.map((s) => "<p>" + s + "</p>").join("") +
      "</details>",
  )
  .join("");
const rows = ["0.1", "0.01", "0.000001"]
  .map(
    (h) =>
      '<tr><th scope="row">' +
      h +
      '</th><td><span class="readout"></span></td><td><span class="readout"></span></td></tr>',
  )
  .join("");

export const derivativeMarkup = `<section class="board dt-board">
  <div class="toolbar">
    <h2 class="dt-formula"></h2>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot dt-plot"></div>
  <div class="dt-slopes" role="status" aria-atomic="true">
    <div><span>割线斜率</span>${read("briefSecant")}</div>
    <div><span>导数 f′(x₀)</span>${read("briefDerivative")}</div>
  </div>
  <div class="dt-line"><b>切线</b>${read("equation")}</div>
</section>
<section class="panel dt-panel">
  <div class="dt-presets" role="group" aria-label="函数预设">${segments(
    choices.map((k) => presets[k].formula),
    choices.indexOf("square"),
  )}</div>
  ${parameterInputs([...presets.square.initial], "xh", undefined, parameterRules)}
  <div class="dt-approach" role="group" aria-label="割线趋近切线">
    <button data-side="-1" aria-pressed="false">左侧趋近</button>
    <button data-zero>令 h = 0</button>
    <button data-side="1" aria-pressed="false">右侧趋近</button>
  </div>
  <div class="coeff-note">
    <div role="alert" class="error readout"></div>
    <p class="hint readout" data-dt="notice"></p>
  </div>
  <section class="dt-part">
    <h2>两点与增量</h2>
    <div class="dt-data">
      <div class="dt-p"><b>P</b><span>x₀ ${read("x")}</span><span>f(x₀) ${read("pY")}</span></div>
      <div class="dt-q"><b>Q</b><span>x₀ + h ${read("q")}</span><span>f(x₀ + h) ${read("qY")}</span></div>
      <div><b>Δ</b><span>Δx = h ${read("h")}</span><span>Δy ${read("delta")}</span></div>
    </div>
    <p class="hint">x₀ 限 ±4，h 限 ±8，最多六位小数。Δy = f(x₀ + h) − f(x₀)。精确值用 = 标记，近似值用 ≈ 标记。图下的简读数不参与运算。</p>
  </section>
  <section class="dt-part dt-steps">
    <h2>从割线到切线</h2>
    <h3>一　求差商</h3>
    ${read("quotient")}
    <div class="dt-ratio">Δy/h ${read("secant")}</div>
    <h3>二　求解析导数</h3>
    ${read("rule")}
    ${read("at")}
    ${read("reason")}
    <h3>三　代入点斜式</h3>
    <p>y − f(x₀) = f′(x₀)(x − x₀)</p>
    ${read("line")}
  </section>
  <section class="dt-part">
    <h2>左右差商对照</h2>
    <p class="hint">固定 P，比较同样距离下的两条割线。两侧差商趋于同一有限值时，这个极限才是导数。</p>
    <table class="dt-table" aria-label="左右两侧的差商">
      <thead><tr><th>|h|</th><th>左侧 h &lt; 0</th><th>右侧 h &gt; 0</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    ${read("limit")}
    <p class="hint">遇到无定义点或跨过反比例函数的断点，用“—”表示该侧不取样。</p>
  </section>
  <section class="dt-part">
    <h2>公式、法则与例题</h2>
    <p class="hint">第三章第一节 · 教材第 62—66 页</p>
    <div class="set-guide" aria-label="导数知识速查">${guide}</div>
  </section>
</section>`;
