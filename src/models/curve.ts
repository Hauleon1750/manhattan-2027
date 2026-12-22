import { solve, equation, fmt } from "../math/curve.ts";
import { graph } from "../draw/curve.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import {
  defaults,
  coefficientInputs,
  bindCoefficients,
  displayRoots,
  rootValues,
  type Coefficients,
} from "../ui/quadratic.ts";

export const curve: Model = {
  id: "curve",
  topic: "函数",
  chapter: 2,
  title: "二次函数与零点",
  description: "改变函数系数，探索图像与零点的关系。",
  preview: () => graph(242, 1, -2, -3, solve(1, -2, -3), true),
  mount(root) {
    const values: Coefficients = [...defaults];
    let fixed = false;
    let solution = solve(...values);
    root.innerHTML = `<section class="board"><div class="toolbar"><h2 class="formula readout"></h2><button class="reset">${icon("reset")}重置</button></div>
<div class="plot"></div><div class="toolbar"><span class="kind"></span><button class="view" aria-pressed="false">固定视野</button></div>
<output class="roots readout">${rootValues}</output></section>
<section class="panel"><h2>函数系数</h2>${coefficientInputs(values)}
<dl class="properties">
<div><dt>判别式 Δ</dt><dd class="readout"></dd></div>
<div><dt>顶点</dt><dd class="vertex readout"></dd></div>
<div><dt>对称轴</dt><dd class="readout"></dd></div>
</dl><p class="hint">数值最多显示 12 位有效数字。自动视野下两轴刻度可能不同。</p></section>`;
    const [discriminant, point, axis] = root.querySelectorAll("dd");
    const view = root.querySelector<HTMLButtonElement>(".view")!;
    const plot = watchPlot(root.querySelector(".plot")!, (w) =>
      graph(w, ...values, solution, false, fixed),
    );
    function update() {
      const [a, b, c] = values;
      solution = solve(a, b, c);
      const { kind, delta, vertex } = solution;
      root.querySelector(".formula")!.textContent = equation(a, b, c);
      root.querySelector(".kind")!.textContent = kind;
      displayRoots(root, solution);
      discriminant.textContent = delta === undefined ? "不适用" : fmt(delta);
      point.textContent = vertex
        ? "(" + vertex.map(fmt).join(", ") + ")"
        : "不适用";
      axis.textContent = vertex
        ? "x = " + fmt(vertex[0])
        : b
          ? "无"
          : "任意竖直直线";
      view.textContent = fixed ? "自动视野" : "固定视野";
      view.title = fixed ? "恢复自动缩放" : "切换到固定坐标范围";
      view.setAttribute("aria-pressed", String(fixed));
      plot.render();
    }
    const reset = bindCoefficients(root, values, update);
    view.onclick = () => {
      fixed = !fixed;
      update();
    };
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      fixed = false;
      reset();
    };
    update();
    return plot.dispose;
  },
};
