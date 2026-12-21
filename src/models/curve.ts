import { solve, equation, fmt } from "../math/curve.ts";
import { graph } from "../draw/curve.ts";
import { slider, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
export const curve: Model = {
  id: "curve",
  topic: "函数",
  chapter: 2,
  title: "二次函数与零点",
  description: "改变函数系数，探索图像与零点的关系。",
  preview: () => graph(242, 1, -2, -3, solve(1, -2, -3), true),
  mount(root) {
    const defaults = [1, -2, -3] as const;
    const values: [number, number, number] = [...defaults];
    let fixed = false;
    let solution = solve(...values);
    root.innerHTML = `<section class="board"><div class="toolbar"><h2 class="formula readout"></h2><button class="reset">${icon("reset")}重置</button></div>
<div class="plot"></div><div class="toolbar"><span class="kind"></span><button class="view" aria-pressed="false">固定视野</button></div>
<output class="roots readout"><span>零点</span> <span class="root-values"><span></span><span></span></span></output></section>
<section class="panel"><h2>函数系数</h2><div class="coeffs">${values
      .map((n, i) => {
        const name = "abc"[i];
        return `<div class="coeff"><label for="num-${name}">${name}</label>${slider("系数 " + name, n, -10, 10, 0.1)}<button aria-label="${name} 变号">±</button><input type="text" inputmode="decimal" autocomplete="off" id="num-${name}" maxlength="18" spellcheck="false" value="${n}"></div>`;
      })
      .join("")}</div>
<div class="coeff-note"><div class="error" role="alert"></div>
<p class="hint">滑块默认范围为 −10 到 10。可输入 −100 到 100 的数，最多六位小数。点 ± 切换正负。</p></div>
<dl class="properties">
<div><dt>判别式 Δ</dt><dd class="readout"></dd></div>
<div><dt>顶点</dt><dd class="vertex readout"></dd></div>
<div><dt>对称轴</dt><dd class="readout"></dd></div>
</dl><p class="hint">数值最多显示 12 位有效数字。自动视野下两轴刻度可能不同。</p></section>`;
    const fields = root.querySelectorAll<HTMLInputElement>("input[type=text]");
    const ranges = root.querySelectorAll<HTMLInputElement>("input[type=range]");
    const [firstRoot, secondRoot] = root.querySelectorAll(
      ".root-values > span",
    );
    const [discriminant, point, axis] = root.querySelectorAll("dd");
    const view = root.querySelector<HTMLButtonElement>(".view")!;
    const plot = watchPlot(root.querySelector(".plot")!, (w) =>
      graph(w, ...values, solution, false, fixed),
    );
    function update() {
      const [a, b, c] = values;
      solution = solve(a, b, c);
      const { roots, kind, delta, vertex } = solution;
      root.querySelector(".formula")!.textContent = equation(a, b, c);
      root.querySelector(".kind")!.textContent = kind;
      // Keep each root together when a pair needs two lines.
      firstRoot.textContent =
        roots === "all"
          ? "全体实数 ℝ"
          : !roots.length
            ? "∅（无实零点）"
            : fmt(roots[0]) +
              (delta === 0 ? "（重根）" : roots.length === 2 ? "，" : "");
      secondRoot.textContent =
        roots !== "all" && roots.length === 2 ? fmt(roots[1]) : "";
      discriminant.textContent = delta === undefined ? "不适用" : fmt(delta);
      point.textContent = vertex
        ? "(" + vertex.map(fmt).join(", ") + ")"
        : "不适用";
      axis.textContent = vertex
        ? "x = " + fmt(vertex[0])
        : b
          ? "无"
          : "任意竖直直线";
      const invalid = Array.from(fields).filter(
        (t) => t.getAttribute("aria-invalid") === "true",
      );
      root.querySelector(".error")!.textContent = invalid.length
        ? invalid.map((t) => t.id.slice(-1)).join("、") +
          " 输入无效。限 −100 到 100，最多六位小数。图像保留上次有效值。"
        : "";
      view.textContent = fixed ? "自动视野" : "固定视野";
      view.title = fixed ? "恢复自动缩放" : "切换到固定坐标范围";
      view.setAttribute("aria-pressed", String(fixed));
      plot.render();
    }
    // Only a typed value or reset changes the scale. Never move the bounds
    // under the pointer during a drag, even after an input outside ±10.
    function syncRange(i: number) {
      const r = ranges[i];
      const extent = Math.max(10, Math.ceil(Math.abs(values[i])));
      r.step = Number.isInteger(values[i] * 10) ? "0.1" : "0.000001";
      r.min = String(-extent);
      r.max = String(extent);
      r.value = String(values[i]);
    }
    function setField(i: number, n: number) {
      fields[i].value = String(n);
      fields[i].removeAttribute("aria-invalid");
      values[i] = n;
    }
    fields.forEach((field, i) => {
      field.oninput = () => {
        const s = field.value.trim().replace("−", "-").replace(",", ".");
        const valid =
          /^[+-]?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(s) &&
          Math.abs(Number(s)) <= 100;
        field.setAttribute("aria-invalid", String(!valid));
        if (valid) {
          values[i] = Number(s);
          syncRange(i);
        }
        update();
      };
      field.onkeydown = (e) => {
        if (e.key === "Enter") field.blur();
        if (e.key === "Escape") {
          setField(i, values[i]);
          update();
        }
      };
      ranges[i].oninput = () => {
        setField(i, Number(ranges[i].value));
        update();
      };
      (field.previousElementSibling as HTMLButtonElement).onclick = () => {
        setField(i, -values[i]);
        ranges[i].value = String(values[i]);
        update();
      };
    });
    view.onclick = () => {
      fixed = !fixed;
      update();
    };
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      fixed = false;
      defaults.forEach((n, i) => {
        setField(i, n);
        syncRange(i);
      });
      update();
    };
    update();
    return plot.dispose;
  },
};
