import { expLogNotes } from "../content.ts";
import { expLogGraph, type View } from "../draw/exp-log.ts";
import { expLog, validBase } from "../math/exp-log.ts";
import { segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import {
  bindParameters,
  parameterInputs,
  type ParameterRules,
} from "../ui/parameters.ts";

const baseRules: ParameterRules = {
  signed: false,
  range(a) {
    const step = Math.round(a * 100) / 100 === a ? 0.01 : 0.000001;
    return [step, Math.max(4, Math.ceil(a)), step];
  },
  accepts: (a) => validBase(a) && a <= 100,
  error: "底数须大于 0 且不等于 1，上限 100，最多六位小数。",
};
const views: View[] = ["both", "exp", "log"];
const presets = [0.5, 0.99, 1.01, 2];

export const exponentialLogarithm: Model = {
  id: "exp-log",
  title: "指数函数与对数函数实验室",
  topic: "函数",
  chapter: 2,
  description: "调节底数，观察两条曲线如何关于直线 y = x 对称。",
  preview: () => expLogGraph(242, expLog(2), "both", true),
  mount(root) {
    const values = [2];
    let view: View = "both";
    let model = expLog(values[0]);
    root.innerHTML = `<section class="board exp-log-board">
      <div class="toolbar"><div class="base-formulas">
        <h2 class="equation-line original"><span class="readout">y = <span class="power-base"></span><sup>x</sup></span></h2>
        <h2 class="equation-line transformed"><span class="readout">y = log<sub class="log-base"></sub> x</span></h2>
        <h2 class="equation-line asymptote-key" hidden><span class="readout"></span></h2>
      </div><button class="reset">${icon("reset")}重置</button></div>
      <div class="plot"></div>
      <output class="inverse-result readout"><span class="pair"></span><span class="relation"></span></output>
    </section>
    <section class="panel exp-log-panel">
      ${segments(["同屏对照", "指数函数", "对数函数"], 0)}
      ${parameterInputs(values, "a", ["底数"], baseRules)}
      <div class="coeff-note" id="base-note">
        <div class="error" role="alert"></div>
        <p class="hint">底数必须大于 0 且不等于 1。输入上限为 100，最多六位小数。滑块会跳过 1。</p>
      </div>
      <div class="base-presets" role="group" aria-label="常用底数"><span>试一试</span>
        ${presets.map((a) => `<button>${a}</button>`).join("")}
      </div>
      <section class="base-properties">
        <h2>函数性质</h2>
        <p class="base-insight readout"></p>
        <table aria-label="指数函数和对数函数的性质对照">
          <thead><tr><th scope="col">性质</th><th scope="col">指数函数</th><th scope="col">对数函数</th></tr></thead>
          <tbody>
            <tr><th scope="row">定义域</th><td>ℝ</td><td>(0, +∞)</td></tr>
            <tr><th scope="row">值域</th><td>(0, +∞)</td><td>ℝ</td></tr>
            <tr><th scope="row">单调性</th><td class="trend"></td><td class="trend"></td></tr>
            <tr><th scope="row">定点</th><td>(0, 1)</td><td>(1, 0)</td></tr>
            <tr><th scope="row">渐近线</th><td>y = 0</td><td>x = 0</td></tr>
          </tbody>
        </table>
      </section>
      <section class="set-guide" aria-label="指数与对数知识速查">${expLogNotes.map(({ title, lines }) => `<details><summary>${title}</summary>${lines.map((line) => "<p>" + line + "</p>").join("")}</details>`).join("")}</section>
    </section>`;
    const buttons =
      root.querySelectorAll<HTMLButtonElement>(".segments button");
    const examples = root.querySelectorAll<HTMLButtonElement>(
      ".base-presets button",
    );
    root
      .querySelectorAll("input")
      .forEach((input) => input.setAttribute("aria-describedby", "base-note"));
    const plot = watchPlot(root.querySelector(".plot")!, (w) =>
      expLogGraph(w, model, view),
    );
    function write(selector: string, text: string) {
      root.querySelector(selector)!.textContent = text;
    }
    function update() {
      model = expLog(values[0]);
      const { a, increasing } = model;
      const trend = increasing ? "递增" : "递减";
      buttons.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(views[i] === view)),
      );
      examples.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(presets[i] === a)),
      );
      root.querySelector<HTMLElement>(".original")!.hidden = view === "log";
      root.querySelector<HTMLElement>(".transformed")!.hidden = view === "exp";
      root.querySelector<HTMLElement>(".asymptote-key")!.hidden =
        view === "both";
      write(".power-base", String(a));
      write(".log-base", String(a));
      write(
        ".asymptote-key span",
        view === "exp" ? "渐近线 y = 0" : "渐近线 x = 0",
      );
      write(
        ".pair",
        view === "both"
          ? `(1, ${a}) ↔ (${a}, 1)`
          : view === "exp"
            ? `过 (0, 1) 和 (1, ${a})`
            : `过 (1, 0) 和 (${a}, 1)`,
      );
      write(
        ".relation",
        view === "both"
          ? "互为反函数，关于 y = x 对称"
          : (view === "exp" ? "在 ℝ 上" : "在 (0, +∞) 上") + "严格" + trend,
      );
      root
        .querySelectorAll(".trend")
        .forEach((el) => (el.textContent = "严格" + trend));
      const condition = increasing ? "a > 1" : "0 < a < 1";
      const tip =
        a >= 0.95 && a <= 1.05
          ? "底数接近 1，指数曲线近乎水平，对数曲线近乎竖直。"
          : "真数越大，对数" + (increasing ? "越大。" : "越小。");
      write(".base-insight", condition + "，两函数都" + trend + "。\n" + tip);
      plot.render();
    }
    const replace = bindParameters(root, values, update, baseRules);
    buttons.forEach(
      (button, i) =>
        (button.onclick = () => {
          view = views[i];
          update();
        }),
    );
    examples.forEach(
      (button, i) => (button.onclick = () => replace([presets[i]])),
    );
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      view = "both";
      replace();
    };
    update();
    return plot.dispose;
  },
};
