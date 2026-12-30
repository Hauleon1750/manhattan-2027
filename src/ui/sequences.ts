import { sequencesExamples, sequencesNotes } from "../lessons/sequences.ts";
import { countLimit } from "../math/sequences.ts";
import { segments } from "./controls.ts";
import { icon } from "./icons.ts";
import { coefficients, parameterInputs } from "./parameters.ts";

const read = (key: string) => `<span class="readout" data-seq="${key}"></span>`;
const headers = ["k", "第 k 项 aₖ", "前 k 项和 Sₖ"];
const table = Array.from(
  { length: countLimit },
  (_, i) => `<button data-row="${i + 1}" hidden>
<span>${i + 1}</span><span></span><span></span></button>`,
).join("");
const demos = sequencesExamples
  .map(
    (e, i) =>
      `<button data-example="${e.example}"><b>例 ${i + 1}</b><span>${e.title}</span>${icon("play")}</button>`,
  )
  .join("");
const guide = sequencesNotes
  .map(
    (n) =>
      `<details><summary>${n.title}</summary>${n.lines.map((t) => "<p>" + t + "</p>").join("")}</details>`,
  )
  .join("");

export const sequenceMarkup = `<section class="board seq-board">
  <div class="toolbar">
    <h2>${read("formula")}</h2>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot seq-plot" tabindex="0" role="slider" aria-label="图中项号" aria-valuemin="1"></div>
  <p class="seq-legend">${read("legend")}</p>
  <dl class="seq-live" role="status" aria-atomic="true">
    <div><dt>${read("termIndex")}</dt><dd>${read("term")}</dd></div>
    <div><dt>${read("sumIndex")}</dt><dd>${read("sum")}</dd></div>
  </dl>
  <div class="seq-player" role="group" aria-label="逐项播放">
    <button>上一步</button><button>播放</button><button>下一步</button><button>全览</button>
  </div>
</section>
<section class="panel seq-panel">
  <div class="seq-kind" role="group" aria-label="数列类型">${segments(["等差数列", "等比与递推"], 0)}</div>
  <div class="seq-view" role="group" aria-label="图表类型">${segments(["散点图", "柱状图", "累加图"], 0)}</div>
  <div class="seq-fields">
    ${parameterInputs([2, 3], "ad", ["首项", "公差"])}
    ${parameterInputs([4], "n", ["项数"], { ...coefficients, signed: false, range: () => [1, countLimit, 1] })}
  </div>
  <div class="coeff-note">
    <div class="error readout" role="alert"></div>
    <p class="hint readout">参数限 ±100，最多六位小数，或输入分数如 −1/3，正分母不超过一百万。n 取 1 至 ${countLimit} 的整数。</p>
  </div>
  <p class="seq-class">${read("classification")}</p>
  <section class="seq-part">
    <h2>一　项与累计和</h2>
    <p class="hint">横拖图板或点选一行。k 为当前项号，n 为预览项数。播放时逐项生成，点“全览”看完整列表。</p>
    <div class="seq-head">${headers.map((s) => "<span>" + s + "</span>").join("")}</div>
    <div class="seq-list" role="group" aria-label="数列与前缀和列表">${table}</div>
    <div class="seq-equations">
      ${read("termRule")}${read("sumRule")}${read("addition")}
    </div>
    <p class="hint">≈ 表示最多六位有效数字。比例悬殊时小项可能不足一个像素，可查精确值。</p>
    <details class="seq-full">
      <summary>查看当前项与累计和的精确值</summary>
      <div tabindex="0"><p data-seq="exactTerm"></p><p data-seq="exactSum"></p></div>
    </details>
  </section>
  <section class="seq-part seq-inverse">
    <h2>二　由条件反求参数</h2>
    <p class="hint">沿用上方的第 n 项编号。反求等比数列要求首项和公比均不为零。输入目标值，范围 ±1000000。</p>
    <div class="seq-modes" role="group" aria-label="反求方式">${segments(["求公差", "末项求首项", "和求首项"], 0)}</div>
    <div class="seq-target">
      <label for="seq-target">aₙ</label>
      <button aria-label="目标值变号">±</button>
      <input type="text" inputmode="text" autocomplete="off" spellcheck="false" id="seq-target" aria-label="目标末项" maxlength="22" value="11">
    </div>
    <div class="seq-result" role="status">
      ${read("conditions")}${read("rule")}${read("answer")}
    </div>
    <div class="seq-apply"><button>代入解一</button><button>代入解二</button></div>
    <p class="hint">只代入参数范围内能精确输入的解。根式或过长分数可在下方核对。</p>
    <details class="seq-full">
      <summary>查看完整反求结果</summary>
      <div tabindex="0"><p data-seq="full"></p></div>
    </details>
  </section>
  <section class="seq-part">
    <h2>三　载入例题</h2>
    <div class="seq-demos">${demos}</div>
    <div class="seq-solution" hidden></div>
  </section>
  <section class="seq-part">
    <h2>数列知识与易错点</h2>
    <div class="set-guide" aria-label="数列知识速查">${guide}</div>
    <a class="seq-related" href="#exp-log">对照指数函数与等比数列的定义域 ${icon("play")}</a>
  </section>
</section>`;
