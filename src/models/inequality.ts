import "./quadratic.css";
import { inequalityPitfalls } from "../content.ts";
import { graph } from "../draw/curve.ts";
import { signLine } from "../draw/inequality.ts";
import { polynomial } from "../math/curve.ts";
import {
  relations,
  solveInequality,
  solutionText,
  type InequalitySolution,
  type Relation,
} from "../math/inequality.ts";
import { segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import {
  defaults,
  coefficientInputs,
  bindCoefficients,
  displayRoots,
  displayPrecision,
  precisionPanel,
  rootValues,
  type Coefficients,
} from "../ui/quadratic.ts";

function steps([a, b, c]: Coefficients, op: Relation, s: InequalitySolution) {
  if (a === 0 && b === 0)
    return [
      "a 和 b 都为 0，左边与 x 无关。",
      "直接判断 " + c + " " + op + " 0 是否成立。",
      s.intervals.length ? "恒成立，取全体实数。" : "恒不成立，解集为空集。",
    ];
  const boundary = s.inclusive ? "包含零点。" : "不含零点。";
  if (s.delta === undefined)
    return [
      "a = 0，按一次不等式处理。",
      b < 0
        ? "b < 0，两边除以 b 时不等号反向。"
        : "b > 0，两边除以 b 时不等号方向不变。",
      (s.intervals[0].r === Infinity ? "取零点右侧，" : "取零点左侧，") +
        boundary,
    ];
  if (s.delta < 0)
    return [
      "Δ < 0，图像与 x 轴没有交点。",
      a > 0 ? "开口向上，函数值恒为正。" : "开口向下，函数值恒为负。",
      s.intervals.length
        ? "条件恒成立，取全体实数。"
        : "条件恒不成立，解集为空集。",
    ];
  const outside = s.positive ? a > 0 : a < 0;
  if (s.delta === 0) {
    return [
      "Δ = 0，图像与 x 轴相切。",
      a > 0 ? "重根两侧都为正。" : "重根两侧都为负。",
      outside
        ? s.inclusive
          ? "两侧和重根都满足，取全体实数。"
          : "取两侧，排除重根。"
        : s.inclusive
          ? "仅重根满足等号，解集为单点。"
          : "没有符合条件的点，解集为空集。",
    ];
  }
  return [
    "Δ > 0，两个实零点按 x₁ < x₂ 排列。",
    a > 0 ? "两根外侧为正，内侧为负。" : "两根外侧为负，内侧为正。",
    (outside ? "取两根外侧，" : "取两根之间，") + boundary,
  ];
}

export const inequality: Model = {
  id: "inequality",
  topic: "不等式",
  chapter: 1,
  title: "一元二次不等式",
  description: "切换不等号，从图像和数轴读出解集。",
  preview: () => {
    const s = solveInequality(...defaults, relations[0]);
    return graph(242, ...defaults, s, true) + signLine(242, s);
  },
  mount(root) {
    const values: Coefficients = [...defaults];
    let op: Relation = relations[0];
    let solution = solveInequality(...values, op);
    root.innerHTML = `<section class="board inequality-board">
      <div class="toolbar"><h2 class="formula readout"></h2><button class="reset">${icon("reset")}重置</button></div>
      <div class="plot"></div>
      <div class="ineq-facts"><span class="kind"></span><span class="readout discriminant"></span></div>
      <div class="sign-line"></div>
      <output class="readout inequality-result"><span class="answer-title">解集</span> <span class="answer"></span></output>
    </section>
    <section class="panel inequality-panel">
      <h2>不等号</h2>
      ${segments(
        relations.map((r) => r + " 0"),
        0,
      )}
      <h2>函数系数</h2>
      ${coefficientInputs(values)}
      <div class="roots readout">${rootValues}</div>
      <p class="hint">绿色粗线标出解集，实心点包含，空心点不含。数轴按零点顺序分段，不按距离绘制。上方的正负号表示函数值的符号。</p>
      ${precisionPanel(true)}
      <section class="set-guide" aria-label="不等式解题指导">
        <details class="working" open><summary>本题解法</summary><ol>
          <li><span class="readout"></span></li><li><span class="readout"></span></li><li><span class="readout"></span></li>
        </ol></details>
        <details class="pitfalls"><summary>高考易错点</summary>${inequalityPitfalls.map((t) => "<p>" + t + "</p>").join("")}</details>
      </section>
    </section>`;
    const buttons =
      root.querySelectorAll<HTMLButtonElement>(".segments button");
    const lines = root.querySelectorAll(".working li span");
    const result = root.querySelector(".answer")!;
    const chart = watchPlot(root.querySelector(".plot")!, (w) =>
      graph(w, ...values, solution),
    );
    const axis = watchPlot(root.querySelector(".sign-line")!, (w) =>
      signLine(w, solution),
    );

    function update() {
      solution = solveInequality(...values, op);
      const { intervals, kind } = solution;
      root.querySelector(".formula")!.textContent =
        polynomial(...values) + " " + op + " 0";
      root.querySelector(".kind")!.textContent = kind;
      const readings = displayRoots(root, solution, values);
      const delta = readings.delta;
      root.querySelector(".discriminant")!.textContent = delta
        ? (delta.exact === delta.decimal ? "判别式 Δ = " : "判别式 Δ ≈ ") +
          delta.decimal
        : "判别式不适用";
      const indexed = solutionText(intervals, solution, "indexed");
      displayPrecision(root, solution, readings, indexed);
      const brief = solutionText(intervals, solution, "short");
      const approximate = brief !== solutionText(intervals, solution);
      // A rounded singleton might not satisfy the inequality at all.
      const useName =
        approximate &&
        intervals.length === 1 &&
        intervals[0].l === intervals[0].r;
      const answer = useName ? indexed : brief;
      root.querySelector(".answer-title")!.textContent =
        approximate && !useName ? "解集≈" : "解集";
      const text =
        answer === "ℝ"
          ? "ℝ（全体实数）"
          : answer === "∅"
            ? "∅（空集）"
            : answer;
      // Break between endpoints, never inside a decimal or an exponent.
      result.replaceChildren();
      for (const token of text.split(" ")) {
        const span = document.createElement("span");
        span.textContent = token;
        if (result.childNodes.length) result.append(" ");
        result.append(span);
      }
      buttons.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(op === relations[i])),
      );
      steps(values, op, solution).forEach(
        (text, i) => (lines[i].textContent = text),
      );
      chart.render();
      axis.render();
    }

    const reset = bindCoefficients(root, values, update);
    buttons.forEach((btn, i) => {
      btn.setAttribute(
        "aria-label",
        ["大于零", "大于等于零", "小于零", "小于等于零"][i],
      );
      btn.onclick = () => {
        op = relations[i];
        update();
      };
    });
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      op = relations[0];
      reset();
    };
    update();
    return () => {
      chart.dispose();
      axis.dispose();
    };
  },
};
