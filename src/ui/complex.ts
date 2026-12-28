import { complexNotes } from "../content.ts";
import { maxExponent } from "../math/complex.ts";
import { icon } from "./icons.ts";
import { segments } from "./controls.ts";
import { parameterInputs, type ParameterRules } from "./parameters.ts";

export const initial = [3, 1, -1, 2];
export const exponentRules: ParameterRules = {
  signed: false,
  range: (n) => [0, Math.max(12, n), 1],
  accepts: (n) => Number.isInteger(n) && n >= 0 && n <= maxExponent,
  error: "指数限 0 到 999999 的整数。",
};

const note = (s: string) => `<div class="coeff-note">
  <div class="error readout" role="alert"></div><p class="hint readout">${s}</p>
</div>`;
const points = ["z₁", "z₂"]
  .map(
    (z, i) =>
      `<button class="v-${i ? "b" : "a"}" aria-label="选择复数 ${z}">
    <span class="readout"><i>${z}</i> <b></b></span>
    <small class="readout"></small>
  </button>`,
  )
  .join("");
const detail = ["a", "b"]
  .map(
    (k) => `
  <div class="cx-detail cx-${k}">
    <p class="readout v-${k}" data-part="algebra"></p>
    <p class="readout" data-part="components"></p>
    <p class="readout" data-part="coords"></p>
    <p class="readout" data-part="kind"></p>
    <p class="readout" data-part="modulus"></p>
    <p class="readout" data-part="conjugate"></p>
    <p class="readout" data-part="identity"></p>
  </div>`,
  )
  .join("");
const guide = complexNotes
  .map(
    ({ title, lines }) =>
      `<details><summary>${title}</summary>${lines.map((s) => "<p>" + s + "</p>").join("")}</details>`,
  )
  .join("");

export const complexMarkup = `<section class="board vector-board complex-board">
  <div class="toolbar">
    <div class="v-law" role="group" aria-label="复平面视野">${segments(["运算图", "只看原数"], 0)}</div>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot vector-plot complex-plot"></div>
  <div class="v-pick" role="group" aria-label="选择要观察的复数">${points}</div>
  <div class="v-result" role="status" aria-atomic="true">
    <p class="readout v-c"><span data-cx="result"></span></p>
    <p class="readout v-brief" data-cx="summary"></p>
  </div>
</section>
<section class="panel vector-panel complex-panel">
  <div class="cx-ops" role="group" aria-label="复数运算">${segments(["加法", "减法", "乘法", "除法", "共轭", "乘 iⁿ"], 0)}</div>
  <div class="cx-editors">
    <section class="v-coords cx-coords" aria-label="实部与虚部">
      ${parameterInputs(initial, "abcd", ["z₁", "z₁", "z₂", "z₂"])}
      ${note("拖动圆点或输入实部和虚部。重合时先选图下的 z₁ 或 z₂。共轭取所选的数。")}
    </section>
    <section class="cx-power" aria-label="虚数单位的幂次循环" inert aria-hidden="true">
      ${parameterInputs([1], "n", ["指数"], exponentRules)}
      <div class="cx-cycle">
        <div class="cx-dial"></div>
        <div class="cx-cycle-controls">
          <p class="readout v-c" data-cx="powerValue"></p>
          <p class="readout" data-cx="powerRule"></p>
          <div class="cx-stepper">
            <button class="cx-prev" aria-label="指数减一">−1</button><button class="cx-next" aria-label="指数加一">+1</button>
            <button class="cx-year">2027</button><button class="cx-play">连播</button>
          </div>
        </div>
      </div>
      ${note("点图下的 z₁ 或 z₂ 选择原数。指数每加一，点绕原点逆时针转 90°，模不变。")}
    </section>
  </div>
  <div class="v-samples cx-samples" role="group" aria-label="复数示例">
    <button>相等</button><button>纯虚数</button><button>共轭对</button>
    <button>乘 i</button><button>零除数</button><button>除法例题</button>
  </div>
  <div class="v-relation">
    <p class="readout cx-equal" data-cx="equality"></p>
  </div>
  <p class="hint">实部和虚部均可输入 −100 到 100，最多六位小数。点 ± 变号。棕色表示结果，若尺度相差很大，可切到“只看原数”再拖动。</p>
  <section class="v-section v-proof cx-proof">
    <h2>分步运算</h2>
    <p class="cx-expression readout" data-cx="expression"></p>
    <ol><li class="readout"></li><li class="readout"></li><li class="readout"></li></ol>
    <div class="v-solution">
      <p class="readout v-c" data-cx="answer"></p>
      <p class="readout" data-cx="point"></p>
    </div>
    <h3>在复平面上看</h3>
    <p class="readout" data-cx="geometry"></p>
    <p class="hint">图下读数便于比较。这里保留代数运算的精确结果，商的非整数分量用分数表示。</p>
  </section>
  <section class="v-section cx-values">
    <h2>坐标、分类与共轭</h2>
    <p class="hint">z = a + bi 对应点 (a, b)。实轴横向，虚轴纵向。模是该点到原点的距离。</p>
    ${detail}
  </section>
  <section class="set-guide" aria-label="复数知识速查">${guide}</section>
</section>`;
