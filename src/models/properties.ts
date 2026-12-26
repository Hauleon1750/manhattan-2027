import { propertyNotes, propertyProofs } from "../content.ts";
import { propertyGraph, propertyPlane } from "../draw/properties.ts";
import {
  analyze,
  numberText,
  presets,
  valueText,
  type Preset,
  type Properties,
} from "../math/properties.ts";
import { formatInterval, type Interval } from "../math/sets.ts";
import { segments, slider, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";

const ids = Object.keys(presets) as Preset[];
const defaults = [-1.5, -0.5];
const symbols = ["x₁", "x₂"];
const interval = (i: Interval) =>
  formatInterval(i, numberText).replace("-∞", "−∞");
const compare = (a: number, b: number) =>
  a < b ? " < " : a > b ? " > " : " = ";
const reasons = {
  rising: "同一递增区间，向右看函数值增大",
  falling: "同一递减区间，向右看函数值减小",
  turn: "两点分居顶点两侧，须分段讨论",
  gap: "跨过 0，不能合并两个递减区间",
  same: "两点重合，不能检验单调性",
  undefined: "x = 0 处无定义，不能比较",
};
function extremeText(m: Properties, end: Properties["max"]) {
  if (!end) return m.domain.length ? "不存在" : "无定义";
  return (
    valueText(m.id, end.xs[0]) +
    "（x = " +
    end.xs.map(numberText).join("、") +
    "）"
  );
}

function parityProof(m: Properties) {
  if (!m.parity) return "没有可取的自变量，无法判断奇偶性。";
  if (!m.symmetric) {
    const [a, b] = m.points;
    const x = Math.abs(a.x) > Math.abs(b.x) ? a.x : b.x;
    return `${numberText(x)} ∈ D，但 ${numberText(-x)} ∉ D。定义域不关于原点对称。`;
  }
  if (!m.pieces.length)
    return m.points[0].y === 0
      ? "定义域只有 0，且 f(0) = 0，两个恒等式都成立。"
      : "定义域只有 0，f(0) = 2，只满足偶函数的定义。";
  return "定义域关于原点对称。" + propertyProofs[m.id][1];
}

export const properties: Model = {
  id: "properties",
  chapter: 2,
  topic: "函数",
  title: "函数性质实验室",
  description: "移动两点，比较函数值，探究单调性、最值与奇偶性。",
  preview: () => propertyGraph(242, analyze("down", -1, 1), true),
  mount(root) {
    let id: Preset = "square",
      limited = false,
      linked = false;
    const xs = [...defaults];
    let model = analyze(id, xs[0], xs[1]);
    root.innerHTML = `<section class="board property-board">
      <div class="toolbar"><h2 class="property-formula readout"></h2><button class="reset">${icon("reset")}重置</button></div>
      <div class="plot draggable"></div>
      <div class="legend"><span>↗ 递增</span><span>↘ 递减</span><span>◇ 最值点</span></div>
      <output class="readout property-result"><span class="comparison"></span><span class="comparison-note"></span></output>
    </section>
    <section class="panel property-panel">
      <div class="presets" role="group" aria-label="函数预设">${segments(
        ids.map((k) => presets[k].formula),
        0,
      )}</div>
      <div class="probes">${symbols.map((name, i) => `<div class="probe-row"><span class="probe-x readout"></span>${slider(name, xs[i], -2, 2, 0.1)}<span class="probe-y readout"></span></div>`).join("")}</div>
      <div class="scope" role="group" aria-label="研究范围">${segments(["自然定义域", "限定两点间"], 0)}</div>
      <button class="link-probes" aria-pressed="false">相反数联动 <span>x₂ = −x₁</span></button>
      <p class="hint">拖动图上的圆点、方点或滑块。限定两点间时，只保留两点之间及端点处有定义的部分。</p>
      <section class="property-values">
        <h2>单调区间与最值</h2>
        <dl>
          <div><dt>定义域 D</dt><dd class="domain readout"></dd></div>
          <div><dt>递增区间</dt><dd class="increasing-set readout"></dd></div>
          <div><dt>递减区间</dt><dd class="decreasing-set readout"></dd></div>
          <div><dt>最大值</dt><dd class="maximum readout"></dd></div>
          <div><dt>最小值</dt><dd class="minimum readout"></dd></div>
        </dl>
      </section>
      <section class="parity-test">
        <h2>奇偶性 <span class="parity readout"></span></h2>
        <p class="sample-x readout"></p>
        <div class="mirror-values"><span class="positive-x readout"></span><span class="negative-x readout"></span></div>
        <p class="parity-proof readout"></p>
      </section>
      <section class="set-guide" aria-label="函数性质知识速查">
        <details open><summary>单调性推导</summary>
          <p class="deduction readout"></p>
        </details>
        ${propertyNotes.map(({ title, lines }) => `<details><summary>${title}</summary>${lines.map((s) => "<p>" + s + "</p>").join("")}</details>`).join("")}
      </section>
    </section>`;
    const buttons = root.querySelectorAll<HTMLButtonElement>(".presets button");
    const modes = root.querySelectorAll<HTMLButtonElement>(".scope button");
    const inputs = root.querySelectorAll<HTMLInputElement>(".probes input");
    const link = root.querySelector<HTMLButtonElement>(".link-probes")!;
    const target = root.querySelector<HTMLElement>(".plot")!;
    const plot = watchPlot(target, (w) => propertyGraph(w, model));
    function write(selector: string, text: string) {
      root.querySelector(selector)!.textContent = text;
    }
    function update() {
      model = analyze(id, xs[0], xs[1], limited);
      const { domain, comparison, points, pieces, parity, reflected } = model;
      const [a, b] = points;
      buttons.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(id === ids[i])),
      );
      modes.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === Number(limited))),
      );
      link.setAttribute("aria-pressed", String(linked));
      write(".property-formula", "f(x) = " + presets[id].formula);
      inputs.forEach((input, i) => {
        const name = symbols[i];
        const x = numberText(xs[i]),
          y = valueText(id, xs[i]);
        const fx =
          `f(${name})` + (points[i].y === null ? " 无定义" : " = " + y);
        input.value = String(xs[i]);
        input.setAttribute("aria-valuetext", x + "，" + fx);
        input.previousElementSibling!.textContent = name + " = " + x;
        input.nextElementSibling!.textContent = fx;
      });
      const xOrder = "x₁" + compare(a.x, b.x) + "x₂";
      write(
        ".comparison",
        a.y === null || b.y === null
          ? domain.length
            ? "函数值无定义"
            : "定义域为空"
          : xOrder + "，f(x₁)" + compare(a.y, b.y) + "f(x₂)",
      );
      write(".comparison-note", reasons[comparison]);
      write(".domain", domain.map(interval).join(" ∪ ") || "∅");
      for (const rising of [true, false]) {
        const parts = pieces.filter((p) => p.rising === rising);
        write(
          rising ? ".increasing-set" : ".decreasing-set",
          parts.map((p) => interval(p.interval)).join("、") || "无",
        );
      }
      write(".maximum", extremeText(model, model.max));
      write(".minimum", extremeText(model, model.min));
      write(".parity", parity ?? "无法判断");
      write(".sample-x", "取 x = x₁ = " + numberText(a.x));
      write(
        ".positive-x",
        "f(x)" + (a.y === null ? " 无定义" : " = " + valueText(id, a.x)),
      );
      write(
        ".negative-x",
        "f(−x)" +
          (reflected === null ? " 无定义" : " = " + valueText(id, -a.x)),
      );
      write(".parity-proof", parityProof(model));
      write(
        ".deduction",
        pieces.length
          ? "在定义域内任取 u < v。" + propertyProofs[id][0]
          : domain.length
            ? "只有一个点，无法取出 u < v 的两个自变量。"
            : "两点都取 0，原函数在此无定义。请移动任意一点。",
      );
      plot.render();
    }
    function move(i: number, x: number) {
      xs[i] = x;
      if (linked) xs[1 - i] = -x;
      update();
    }
    buttons.forEach((button, i) => {
      button.title = presets[ids[i]].name;
      button.onclick = () => {
        id = ids[i];
        update();
      };
    });
    modes.forEach(
      (button, i) =>
        (button.onclick = () => {
          limited = i === 1;
          update();
        }),
    );
    link.onclick = () => {
      linked = !linked;
      move(0, xs[0]);
    };
    inputs.forEach(
      (input, i) => (input.oninput = () => move(i, input.valueAsNumber)),
    );

    // The SVG is redrawn while dragging. Keep capture on the plot wrapper,
    // and convert client coordinates through the actual SVG letterboxing.
    let drag:
      { pointer: number; i: number; offset: number; step: number } | undefined;
    target.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const svg = target.querySelector("svg")!;
      const rects = target.querySelectorAll("[data-probe]");
      const probes = Array.from(rects, (el, i) => {
        const box = el.getBoundingClientRect();
        const dx = e.clientX - (box.left + box.width / 2);
        const dy = e.clientY - (box.top + box.height / 2);
        return { i, dist: Math.hypot(dx, dy) };
      });
      const nearest = probes[0].dist <= probes[1].dist ? probes[0] : probes[1];
      if (nearest.dist > 22) return;
      const i = nearest.i;
      const scale =
        propertyPlane(svg.viewBox.baseVal.width, id).sx * svg.getScreenCTM()!.a;
      drag = {
        pointer: e.pointerId,
        i,
        offset: e.clientX - xs[i] * scale,
        step: scale,
      };
      target.setPointerCapture(e.pointerId);
    };
    target.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.pointer) return;
      const x = Math.max(
        -2,
        Math.min(
          2,
          Math.round((10 * (e.clientX - drag.offset)) / drag.step) / 10,
        ),
      );
      if (x !== xs[drag.i]) move(drag.i, x);
    };
    target.onpointercancel =
      target.onpointerup =
      target.onlostpointercapture =
        () => {
          drag = undefined;
        };
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      drag = undefined;
      linked = limited = false;
      id = "square";
      xs[0] = defaults[0];
      xs[1] = defaults[1];
      update();
    };
    update();
    return plot.dispose;
  },
};
