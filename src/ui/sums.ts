import { methodInfo, sumsExamples } from "../lessons/sums.ts";
import { methods, sumLimit } from "../math/sums.ts";
import { segments, slider } from "./controls.ts";
import { coefficients, parameterInputs } from "./parameters.ts";
import { icon } from "./icons.ts";

const read = (key: string) => `<span class="readout" data-sum="${key}"></span>`;
const demos = sumsExamples
  .map(
    (e) =>
      `<button data-example="${e.example}"><b>例 ${e.example}</b><span>${e.title}</span>${icon("play")}</button>`,
  )
  .join("");
const guide = methods
  .map((m) => {
    const g = methodInfo[m];
    return `<details><summary>${g.name}</summary><p>${g.select}</p><p>${g.trap}</p><button data-guide="${m}">用此法演示 ${icon("play")}</button></details>`;
  })
  .join("");
const rows = Array.from(
  { length: sumLimit },
  (_, i) => `<button data-term="${i + 1}" hidden>
  <span>${i + 1}</span><span></span><span></span>
</button>`,
).join("");

export const sumsMarkup = `<section class="board seq-board sum-board">
  <div class="toolbar">
    <h2>${read("name")}</h2>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="sum-original">${read("formula")}</div>
  <div class="plot sum-plot" tabindex="0" role="slider" aria-label="图中项号" aria-valuemin="1"></div>
  <div class="sum-position">${read("position")}${read("title")}${read("window")}</div>
  <div class="sum-line" role="status">${read("equation")}</div>
  <div class="seq-player sum-player" role="group" aria-label="推导播放控制">
    <button>上一步</button><button>播放</button><button>下一步</button><button>完整推导</button>
  </div>
</section>
<section class="panel seq-panel sum-panel">
  <div class="sum-methods" role="group" aria-label="数列方法">
    ${segments(
      methods.map((m) => methodInfo[m].short),
      2,
    )}
  </div>
  <div class="sum-timeline">
    <label for="sum-progress">推导进度</label>${slider("推导进度", 1, 1, 2, 1)}<button>回到首步</button>
  </div>
  <div class="sum-step">${read("detail")}</div>
  <p class="hint">点选公式列或横拖下方散点，回看对应步骤。图板随当前列移动，点“完整推导”可查阅全部列与每一步。</p>
  <section class="seq-part sum-edit">
    <h2>一　改变题设</h2>
    <p class="sum-note">${read("note")}</p>
    <div class="seq-fields sum-fields">
      ${parameterInputs([1, 2], "cq", ["系数", "倍数"])}
      ${parameterInputs([4], "n", ["项数"], { ...coefficients, signed: false, range: () => [1, sumLimit, 1] })}
    </div>
    <div class="coeff-note">
      <div class="error readout" role="alert"></div>
      <p class="hint readout">参数限 ±100，可输入六位小数或分数，正分母不超过一百万。n 限 1 至 ${sumLimit} 的整数。</p>
    </div>
  </section>
  <section class="seq-part">
    <h2>二　逐项与公式对照</h2>
    <div class="sum-closed">${read("closed")}</div>
    <dl class="seq-live sum-live">
      <div><dt>${read("selectedName")}</dt><dd>${read("selected")}</dd></div>
      <div><dt>${read("goalName")}</dt><dd>${read("answer")}</dd></div>
    </dl>
    <div class="seq-head"><span>k</span><span data-sum="left"></span><span data-sum="right"></span></div>
    <div class="seq-list sum-list" role="group" aria-label="逐项与解析式对照表">
      ${rows}<p class="sum-invalid" hidden>分母为零，原式无定义。</p>
    </div>
    <p class="hint">点选一行定位步骤。≈ 为最多六位有效数字的近似值，计算使用未舍入的分数。图中小项可能不足一个像素。</p>
    <details class="seq-full">
      <summary>查看当前项与所求量的精确值</summary>
      <div tabindex="0">
        <p data-sum="exactTerm"></p><p data-sum="exactSum"></p>
        <p data-sum="exactClosed"></p><p data-sum="exactAnswer"></p>
      </div>
    </details>
  </section>
  <section class="seq-part">
    <h2>三　载入例题</h2>
    <div class="seq-demos sum-demos">${demos}</div>
    <div class="seq-solution sum-solution" hidden></div>
  </section>
  <section class="seq-part">
    <h2>选法与易错点</h2>
    <p class="hint">先看题目求前 n 项和还是求通项。∑ 表示依次相加，k 表示当前正整数下标。</p>
    <div class="set-guide sum-guide" aria-label="八种方法选择指南">${guide}</div>
    <a class="seq-related" href="#sequences">回看等差、等比与前 n 项和 ${icon("play")}</a>
  </section>
</section>
<dialog class="sum-dialog" aria-labelledby="sum-full-title">
  <div class="sum-dialog-bar"><h2 id="sum-full-title">完整推导</h2><button>关闭</button></div>
  <div class="sum-document"></div>
</dialog>`;
