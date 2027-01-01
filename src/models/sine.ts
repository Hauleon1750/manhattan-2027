import { sineNotes } from "../content.ts";
import { initialView, sineGraph, sinePlane } from "../draw/sine.ts";
import {
  defaults,
  formulaTerms,
  phaseInput,
  radianText,
  sine,
  type Sine,
  type SineParameters,
} from "../math/sine.ts";
import { numberText } from "../math/transform.ts";
import { numberText as valueText } from "./vector-lesson.ts";
import { segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import {
  bindParameters,
  coefficients,
  parameterInputs,
  type ParameterRules,
} from "../ui/parameters.ts";

const rules: ParameterRules = {
  ...coefficients,
  range(n) {
    const [lo, hi, step] = coefficients.range(n);
    return [lo, hi, Math.round(n * 1e6) / 1e6 === n ? step : "any"];
  },
  parseSymbol: (s, i) => (i === 2 ? phaseInput(s) : null),
  fieldText: (n, i) => (i === 2 ? radianText(n).replace("−", "-") : String(n)),
  error: "限 ±100，最多六位小数。φ 可填 π/2。",
};
const presets = ["0", "π/6", "π/4", "π/3", "π/2"];
const phases = ["0", "π/2", "π", "3π/2", "2π"];

function movement(h: number | null) {
  if (h === null) return "常函数，无需平移";
  return h ? (h > 0 ? "右移 " : "左移 ") + radianText(Math.abs(h)) : "不平移";
}

function axes({ axis, period }: Sine) {
  if (!period || axis === null) return "任意竖直直线";
  const spacing = radianText(period / 2);
  const offset = axis ? radianText(axis) + " + " : "";
  return "x = " + offset + (spacing === "1" ? "n" : "n·" + spacing);
}

function summary(m: Sine, dense: boolean) {
  if (m.period === null)
    return "常函数 y " + (m.constantExact ? "= " : "≈ ") + valueText(m.minimum);
  if (dense) return "原函数过密，蓝色带表示其值域";
  return "初相 " + radianText(m.phi) + " · " + movement(m.shift);
}

function coordinate(row: HTMLButtonElement, point?: { x: number; y: number }) {
  const box = row.querySelector(".coordinate")!;
  if (!point) {
    box.textContent = "—";
    return;
  }
  const x = document.createElement("span"),
    y = document.createElement("span");
  x.textContent = "(" + radianText(point.x) + ",";
  y.textContent = numberText(point.y) + ")";
  box.replaceChildren(x, " ", y);
}

export const sineTransformation: Model = {
  id: "sine",
  title: "正弦型函数图像变换实验室",
  chapter: 4,
  topic: "三角函数",
  section: "第五节",
  description: "用五点法画正弦曲线，分清初相和水平平移量。",
  preview: () => sineGraph(242, sine(defaults), initialView, true),
  mount(root) {
    const values: SineParameters = [...defaults],
      view = { ...initialView };
    let m = sine(values);
    root.innerHTML = `<section class="board sine-board">
      <div class="toolbar"><h2>y = A sin(ωx + φ) + k</h2><button class="reset">${icon("reset")}重置</button></div>
      <div class="plot"></div>
      <div class="curve-options" role="group" aria-label="曲线显示">
        <button class="equation-line original">原函数 sin x</button>
        <button class="equation-line transformed">变换后曲线</button>
      </div>
      <output class="sine-result readout"><span class="formula"></span><span class="sine-now"></span><span class="sine-period"></span></output>
    </section>
    <section class="panel transform-panel sine-panel">
      ${parameterInputs(values, "Aωφk", ["振幅系数", "角频率", "初相", "竖直平移"], rules)}
      <div class="phase-options" role="group" aria-label="常用初相 φ">${segments(presets, 4)}</div>
      <div class="coeff-note"><div class="error" role="alert"></div>
        <p class="hint">参数限 −100 到 100，最多六位小数。φ 用弧度，可输入 π/3 或 pi/3。点 ± 变号。</p></div>
      <section class="transform-rules sine-data">
        <h2>图像性质</h2>
        <p class="mapping readout"></p>
        <dl>
          <div><dt>振幅</dt><dd class="readout amplitude"></dd></div>
          <div><dt>最小正周期</dt><dd class="readout period"></dd></div>
          <div><dt>水平平移 h</dt><dd class="readout shift"></dd></div>
          <div><dt>对称轴</dt><dd class="readout axes"></dd></div>
          <div><dt>最大值</dt><dd class="readout maximum"></dd></div>
          <div><dt>最小值</dt><dd class="readout minimum"></dd></div>
          <div><dt>值域</dt><dd class="readout bounds"></dd></div>
        </dl>
        <p class="hint">非恒定时，棕色虚线标出两条相邻的对称轴，n ∈ ℤ。坐标轴自动缩放，小数最多显示 12 位有效数字。</p>
      </section>
      <section class="transform-rules sine-steps">
        <h2>五点作图法</h2>
        <p class="mapping readout"></p>
        <p class="readout horizontal"></p><p class="readout vertical"></p>
        <p class="readout direction"></p>
        <div class="five-points" role="group" aria-label="选择相位，定位图上的点">
          <div><span>序号</span><span>相位 t</span><span>坐标 (x, y)</span></div>
          ${phases.map((t, i) => `<button><b>${i + 1}</b><span>${t}</span><span class="coordinate readout"></span></button>`).join("")}
        </div>
        <p class="hint">点选一行，图上圆环会跟随。横轴刻度较长时用 x₁ 至 x₅ 对应表中的横坐标。</p>
      </section>
      <section class="set-guide" aria-label="正弦型函数知识速查">
        ${sineNotes.map(({ title, lines }) => `<details><summary>${title}</summary>${lines.map((line) => "<p>" + line + "</p>").join("")}</details>`).join("")}
      </section>
    </section>`;
    const write = (selector: string, text: string) => {
      root.querySelector(selector)!.textContent = text;
    };
    const field = root.querySelector<HTMLInputElement>("#num-φ")!;
    field.inputMode = "text";
    const toggles = root.querySelectorAll<HTMLButtonElement>(
      ".curve-options button",
    );
    const angles = root.querySelectorAll<HTMLButtonElement>(
      ".phase-options button",
    );
    const rows = root.querySelectorAll<HTMLButtonElement>(
      ".five-points button",
    );
    const chart = root.querySelector<HTMLElement>(".plot")!;
    const plot = watchPlot(
      chart,
      (w) => {
        const h = chart.clientHeight;
        const { dense } = sinePlane(w, m, view, false, h);
        write(
          ".sine-now",
          !view.image && !view.base
            ? "两条曲线均已隐藏，点上方按钮显示"
            : summary(m, dense),
        );
        return sineGraph(w, m, view, false, h);
      },
      true,
    );

    function update() {
      m = sine(values);
      const { a, omega, phi, k, period, minimum, maximum, shift } = m;
      toggles[0].setAttribute("aria-pressed", String(view.base));
      toggles[1].setAttribute("aria-pressed", String(view.image));
      const phase = radianText(phi);
      angles.forEach((btn, i) =>
        btn.setAttribute("aria-pressed", String(phase === presets[i])),
      );
      root.querySelector(".formula")!.replaceChildren(
        ...formulaTerms(m).map((term) => {
          const node = document.createElement("span");
          node.textContent = term;
          return node;
        }),
      );
      const approximate = m.period === null && !m.constantExact;
      const min = valueText(minimum),
        max = valueText(maximum);
      write(
        ".sine-data .mapping",
        period ? "ωx + φ = ω(x − h)，h = −φ/ω" : "常函数的图像是水平直线",
      );
      write(
        ".sine-steps .mapping",
        period ? "t = ωx + φ，x = (t − φ)/ω" : "常函数直接求值",
      );
      write(".amplitude", numberText(m.amplitude));
      write(
        ".sine-period",
        period
          ? "振幅 " + numberText(m.amplitude) + " · T = " + radianText(period)
          : "没有最小正周期",
      );
      write(
        ".period",
        period ? radianText(period) : "不存在（任意正数都是周期）",
      );
      write(
        ".shift",
        shift === null
          ? movement(null)
          : radianText(shift) + "（" + movement(shift) + "）",
      );
      write(".axes", axes(m));
      write(".maximum", (approximate ? "≈ " : "") + max);
      write(".minimum", (approximate ? "≈ " : "") + min);
      write(
        ".bounds",
        period
          ? "[" + min + ", " + max + "]"
          : (approximate ? "约为 " : "") + "{" + min + "}",
      );
      if (period) {
        write(
          ".horizontal",
          "横坐标乘 " +
            numberText(1 / omega) +
            "，再" +
            (shift ? movement(shift) : "保持原位") +
            "。",
        );
        write(
          ".vertical",
          "纵坐标乘 " +
            numberText(a) +
            (k
              ? "，再" + (k > 0 ? "上移 " : "下移 ") + numberText(Math.abs(k))
              : "") +
            "。",
        );
        write(
          ".direction",
          omega < 0
            ? "ω < 0，按编号从右向左连成平滑曲线。"
            : "ω > 0，按编号从左向右连成平滑曲线。",
        );
      } else {
        write(
          ".horizontal",
          a ? "ω = 0，相位恒为 φ，不能除以 ω。" : "A = 0，正弦项恒为零。",
        );
        write(
          ".vertical",
          a
            ? "y = A sin φ + k " + (approximate ? "≈ " : "= ") + min
            : "y = k = " + min,
        );
        write(".direction", "直接画水平直线，无需五点作图。");
      }
      rows.forEach((row, i) => {
        row.disabled = !period;
        row.setAttribute(
          "aria-pressed",
          String(!!period && view.image && i === view.selected),
        );
        coordinate(row, m.points[i]);
      });
      plot.render();
    }
    const replace = bindParameters(root, values, update, rules);
    toggles.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          if (i === 0) view.base = !view.base;
          else view.image = !view.image;
          update();
        }),
    );
    angles.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          field.value = presets[i];
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }),
    );
    rows.forEach(
      (row, i) =>
        (row.onclick = () => {
          view.selected = i;
          view.image = true;
          update();
        }),
    );
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      Object.assign(view, initialView);
      replace();
    };
    replace();
    return plot.dispose;
  },
};
