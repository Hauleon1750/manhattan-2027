import { dotNotes } from "../content.ts";
import { polarInput } from "../math/dot-product.ts";
import { icon } from "./icons.ts";
import { segments } from "./controls.ts";
import { parameterInputs, type ParameterRules } from "./parameters.ts";

export const coordStart = [4, 0, -2, 3];
export const polarStart = [4, 3, 60];
export const samples = [
  { label: "锐角", coords: [1, 1, -1, 2] },
  { label: "垂直", coords: [2, -1, 2, 4] },
  { label: "钝角", coords: coordStart },
  { label: "同向", coords: [3, 1, 3, 1] },
  { label: "反向", coords: [3, 1, -3, -1] },
  { label: "零向量", coords: [0, 0, -2, 3] },
];
export const angleChoices = [0, 60, 90, 120, 180];
export const polarRules: ParameterRules = {
  signed: false,
  range(n, i) {
    const angle = i === 2;
    const simple = angle ? Number.isInteger(n) : Number.isInteger(n * 10);
    return [0, angle ? 180 : Math.max(10, Math.ceil(n)), simple ? (angle ? 1 : 0.1) : 0.000001];
  },
  accepts: (n, i) => polarInput(n, i ?? 0),
  error: "模限 0 到 100，角限 0° 到 180°，最多六位小数。",
};

const note = (text: string) =>
  `<div class="coeff-note"><div class="error readout" role="alert"></div><p class="hint readout">${text}</p></div>`;
const picks = ["a", "b"].map(k =>
  `<button class="v-${k}" aria-label="选择向量 ${k} 的端点">
    <span class="readout"><i>${k}</i> <b></b></span><small class="readout"></small>
  </button>`,
).join("");
const guide = dotNotes.map(({ title, lines }) =>
  `<details><summary>${title}</summary>${lines.map(s => "<p>" + s + "</p>").join("")}</details>`,
).join("");

export const dotMarkup = `<section class="board vector-board dot-board">
  <div class="toolbar">
    <div class="v-law" role="group" aria-label="选择投影方向">${segments(["b 投向 a", "a 投向 b"], 0)}</div>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot vector-plot"></div>
  <div class="v-pick" role="group" aria-label="选择要拖动的端点">${picks}</div>
  <div class="v-result" role="status" aria-atomic="true">
    <p class="readout"><i class="v-a">a</i> · <i class="v-b">b</i> <b data-dot="result"></b>　<span data-dot="relation"></span></p>
    <p class="readout v-brief"><span data-dot="shortAngle"></span> · <span data-dot="shortScalar"></span></p>
    <p class="readout v-brief v-c" data-dot="shortFoot"></p>
  </div>
</section>
<section class="panel vector-panel dot-panel">
  <div class="dot-mode" role="group" aria-label="已知条件">${segments(["按坐标", "按模与夹角"], 0)}</div>
  <div class="dot-editors">
    <section class="v-coords dot-coords" aria-label="按分量输入">
      ${parameterInputs(coordStart, "xyuv", ["a", "a", "b", "b"])}
      ${note("拖动端点或输入坐标。端点重合时，先点图下的 a 或 b 再拖。")}
    </section>
    <section class="dot-polar" aria-label="按模和夹角输入" inert aria-hidden="true">
      ${parameterInputs(polarStart, "rsθ", ["|a|", "|b|", "角"], polarRules)}
      <div class="dot-angles" role="group" aria-label="常用夹角">
        ${angleChoices.map(n => "<button>" + n + "°</button>").join("")}
      </div>
      ${note("沿 x 轴正向放置 a。若有模为 0，所填角度仅在两个模都非零时生效。")}
    </section>
  </div>
  <div class="v-samples dot-examples" role="group" aria-label="载入坐标示例">
    ${samples.map(s => "<button>" + s.label + "</button>").join("")}
  </div>
  <p class="hint">两组输入分别保留。点示例或拖动端点会切回坐标。坐标限 ±100，模限 0 到 100，夹角限 0° 到 180°，最多六位小数。点 ± 变号。</p>

  <section class="v-section dot-calc">
    <h2>同一个数量积，两种算法</h2>
    <p class="readout v-a" data-dot="pointA"></p>
    <p class="readout v-b" data-dot="pointB"></p>
    <h3>① 按坐标相乘再相加</h3>
    <p><i class="v-a">x₁</i> × <i class="v-b">x₂</i> + <i class="v-a">y₁</i> × <i class="v-b">y₂</i></p>
    <p class="readout dot-long" data-dot="multiply"></p>
    <p class="readout dot-answer" data-dot="coordinate"></p>
    <h3>② 用两模之积乘夹角的余弦</h3>
    <p><i class="v-a">|a|</i> × <i class="v-b">|b|</i> × cos θ</p>
    <p class="readout" data-dot="lengths"></p>
    <p class="readout dot-one" data-dot="angle"></p>
    <p class="readout dot-one" data-dot="cosine"></p>
    <p class="readout dot-answer" data-dot="geometry"></p>
    <div class="v-relation">
      <p class="readout" data-dot="check"></p>
      <p class="readout" data-dot="proof"></p>
    </div>
    <p class="hint">反求夹角时，先检查两模非零，再用 cos θ = (a · b) / (|a||b|)。图下为简读数，验算使用舍入前的数值。</p>
  </section>

  <section class="v-section dot-projection">
    <h2 data-dot="projectionTitle"></h2>
    <p class="hint">将来源向量的终点向目标所在直线作垂线，垂足为 H。图中棕色箭头从 O 指向 H。</p>
    <h3>标量投影 · 带符号的数</h3>
    <p class="readout" data-dot="scalar"></p>
    <p class="readout" data-dot="orientation"></p>
    <h3>投影向量 · 标量投影乘单位向量</h3>
    <p class="readout dot-one" data-dot="vector"></p>
    <p class="readout v-c dot-long" data-dot="foot"></p>
    <p class="readout" data-dot="magnitude"></p>
  </section>

  <section class="v-section dot-laws">
    <h2>运算律与模长</h2>
    <p class="hint">交换两个向量，或将和向量拆开。改变上面的数值，逐项核对等式。</p>
    <p class="readout" data-dot="commute"></p>
    <p class="readout dot-long" data-dot="distribute"></p>
    <p class="readout" data-dot="scale"></p>
    <h3>用向量自乘求模的平方</h3>
    <p class="hint">由 a · a = |a|²，展开 (a − b) · (a − b)，得到 |a − b|² = |a|² + |b|² − 2a · b。开方时取非负值。</p>
    <p class="readout dot-long" data-dot="squares"></p>
    <p class="readout dot-one" data-dot="distance"></p>
    <p class="readout dot-long" data-dot="bounds"></p>
    <p class="hint">固定两个非零向量的模，同向时数量积最大、差向量的模最小。反向时恰好相反。</p>
  </section>
  <section class="set-guide" aria-label="数量积知识速查">${guide}</section>
</section>`;
