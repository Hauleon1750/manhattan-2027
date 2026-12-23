import { transformNotes } from "../content.ts";
import { transformGraph } from "../draw/transform.ts";
import {
  baseFormula,
  defaults,
  formulaTerms,
  numberText,
  reflect,
  shiftedX,
  transform,
  type Family,
  type Parameters,
  type Transform,
} from "../math/transform.ts";
import { segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import {
  parameterInputs,
  parameterNote,
  bindParameters,
} from "../ui/parameters.ts";

const families: Family[] = ["square", "absolute"];
const names = ["水平平移", "垂直平移", "水平伸缩", "垂直伸缩"];
function coordinates(point: [number, number]) {
  return "(" + point.map(numberText).join(", ") + ")";
}

function horizontalRule({ h, a, b, coincident }: Transform) {
  if (!b) return "b = 0，原函数只取 f(0) = 0";
  if (!a) return "a = 0，函数值只由 k 决定";
  if (coincident) return "两图重合，虚实线相叠";
  if (!h) return "h = 0，不作水平平移";
  return shiftedX(h) + (h > 0 ? " = 0，向右平移" : " = 0，向左平移");
}

function scaleRule(n: number, horizontal: boolean) {
  if (!n) return horizontal ? "输入恒为 0" : "纵坐标归零";
  const magnitude = Math.abs(n);
  const ratio = horizontal ? 1 / magnitude : magnitude;
  // Show an exact reciprocal when the decimal would be recurring.
  const factor =
    horizontal && Number(numberText(ratio)) !== ratio
      ? "1/" + numberText(magnitude)
      : numberText(ratio);
  const stretch =
    ratio === 1
      ? "长度不变"
      : (ratio > 1 ? "伸长到 " : "压缩到 ") + factor + " 倍";
  return stretch + (n < 0 ? (horizontal ? "，左右翻转" : "，上下翻转") : "");
}
function translation({ h, k, vertex }: Transform) {
  const moves = [];
  if (h && vertex)
    moves.push((h > 0 ? "右移 " : "左移 ") + numberText(Math.abs(h)));
  if (k) moves.push((k > 0 ? "上移 " : "下移 ") + numberText(Math.abs(k)));
  return moves.join("，") || "不平移";
}

export const transformation: Model = {
  id: "transform",
  topic: "函数",
  chapter: 2,
  title: "函数图像变换实验室",
  description: "对照两条曲线，看懂平移、伸缩和对称。",
  preview: () => transformGraph(242, transform("square", defaults), true),
  mount(root) {
    const values: Parameters = [...defaults];
    let family: Family = "square";
    let model = transform(family, values);
    root.innerHTML = `<section class="board transform-board">
      <div class="toolbar"><h2 class="equation-line original"><span class="base-formula"></span></h2>
        <button class="reset">${icon("reset")}重置</button></div>
      <div class="equation-line transformed"><h2 class="formula readout"></h2></div>
      <div class="plot"></div>
      <output class="transform-result readout"><span class="feature"></span><span class="shift-rule"></span></output>
    </section>
    <section class="panel transform-panel">
      ${segments(["二次函数", "绝对值函数"], 0)}
      ${parameterInputs(values, "hkba", names)}
      <div class="reflections"><button>关于 x 轴对称</button><button>关于 y 轴对称</button></div>
      ${parameterNote}
      <section class="transform-rules">
        <h2>变换规则</h2>
        <p class="mapping">g(x) = a f(b(x − h)) + k</p>
        <dl>
          <div><dt class="horizontal-label"></dt><dd class="readout horizontal"></dd></div>
          <div><dt>纵向 |a|</dt><dd class="readout vertical"></dd></div>
          <div><dt>再平移</dt><dd class="readout translation"></dd></div>
          <div><dt>对称轴</dt><dd class="readout symmetry"></dd></div>
          <div><dt>◇ (1, 1) →</dt><dd class="readout point"></dd></div>
        </dl>
        <p class="hint">圆点标出顶点，菱形标出一对对应点。空心标记在原图上，实心标记在变换图上。两轴会自动调整刻度，坐标最多显示 12 位有效数字。</p>
      </section>
      <section class="set-guide" aria-label="图像变换知识速查">${transformNotes.map(({ title, lines }) => `<details><summary>${title}</summary>${lines.map((line) => "<p>" + line + "</p>").join("")}</details>`).join("")}</section>
    </section>`;
    const buttons =
      root.querySelectorAll<HTMLButtonElement>(".segments button");
    const formula = root.querySelector(".formula")!;
    const plot = watchPlot(root.querySelector(".plot")!, (w) =>
      transformGraph(w, model),
    );
    function write(selector: string, text: string) {
      root.querySelector(selector)!.textContent = text;
    }
    function update() {
      model = transform(family, values);
      const { vertex, point, h, k, b, a } = model;
      buttons.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(family === families[i])),
      );
      write(".base-formula", baseFormula(family));
      formula.replaceChildren(
        ...formulaTerms(model).map((term) => {
          const span = document.createElement("span");
          span.textContent = term;
          return span;
        }),
      );
      write(
        ".feature",
        vertex
          ? "顶点 " + coordinates(vertex)
          : "水平直线 y = " + numberText(k),
      );
      write(".shift-rule", horizontalRule(model));
      write(".horizontal-label", b ? "横向 1/|b|" : "横向 b = 0");
      write(".horizontal", scaleRule(b, true));
      write(".vertical", scaleRule(a, false));
      write(".translation", translation(model));
      write(".symmetry", vertex ? "x = " + numberText(h) : "任意竖直直线");
      write(".point", point ? coordinates(point) : "无对应点");
      plot.render();
    }
    const replace = bindParameters(root, values, update);
    buttons.forEach(
      (button, i) =>
        (button.onclick = () => {
          family = families[i];
          update();
        }),
    );
    root
      .querySelectorAll<HTMLButtonElement>(".reflections button")
      .forEach((button, i) => {
        button.onclick = () => replace(reflect(values, i === 0 ? "x" : "y"));
      });
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      family = "square";
      replace();
    };
    update();
    return plot.dispose;
  },
};
