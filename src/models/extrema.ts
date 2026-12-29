import { extremaExamples } from "../content.ts";
import { plotState, trendPlot, type ViewMode } from "../draw/extrema.ts";
import { ticks, scale, validParameter } from "../math/derivative.ts";
import {
  families,
  analyzeTrend,
  pointAt,
  type Family,
} from "../math/extrema.ts";
import { analyzeRange } from "../math/extrema-range.ts";
import { choices, extremaMarkup, parameterRules } from "../ui/extrema.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { bindParameters } from "../ui/parameters.ts";
import { lesson, xText, type TableRow } from "./extrema-lesson.ts";

const initial = "cubic";
const views: ViewMode[] = ["both", "original", "derivative"];
const defaults = families[initial].initial;
function write(node: Element, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

function fill(table: HTMLTableElement, rows: TableRow[]) {
  const body = table.tBodies[0];
  table.dataset.count = String(rows.length);
  Array.from(body.rows).forEach((tr, i) => {
    const row = rows[i];
    tr.hidden = !row;
    tr.classList.toggle("ex-active", !!row?.active);
    if (!row) return;
    tr.dataset.tone = row.tone;
    row.cells.forEach((s, j) => write(tr.cells[j], s));
  });
}

export const extrema: Model = {
  id: "extrema",
  chapter: 3,
  section: "第二节",
  topic: "导数的简单应用",
  title: "导数与函数的单调性、极值及最值实验室",
  description: "联动观察原函数与导函数，辨别极值，再比较闭区间上的候选值。",
  preview() {
    const [a, x, u, v] = defaults,
      m = analyzeTrend(initial, a),
      p = pointAt(m, x);
    return trendPlot(
      plotState(242, 154, m, p, analyzeRange(m, u, v), "both", true),
      m,
      p,
    );
  },
  mount(root, example) {
    root.innerHTML = extremaMarkup;
    const find = (selector: string) =>
      root.querySelector<HTMLElement>(selector)!;
    const buttons = (selector: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(selector));
    const plotNode = find(".ex-plot"),
      presets = buttons(".ex-presets button"),
      modes = buttons(".ex-views .segments button"),
      locate = buttons(".ex-locate")[0];
    const data = Array.from(root.querySelectorAll<HTMLElement>("[data-ex]"));
    const signs = root.querySelector<HTMLTableElement>(".ex-signs")!,
      comparisons = root.querySelector<HTMLTableElement>(".ex-comparisons")!;
    const rangeHelp = find("#ex-range-help");
    const rangeHint = rangeHelp.textContent!;
    const labels = ["参数 a", "观察点 x", "端点 u", "端点 v"];
    root.querySelectorAll(".coeff").forEach((row, i) => {
      const label = labels[i],
        field = row.querySelector<HTMLInputElement>("input[type=text]")!;
      field.setAttribute("aria-label", label);
      field.dataset.symbol = label.at(-1);
      if (i >= 2) field.setAttribute("aria-describedby", rangeHelp.id);
      row
        .querySelector("input[type=range]")!
        .setAttribute("aria-label", label + "滑块");
      row.querySelector("button")!.setAttribute("aria-label", label + "变号");
    });
    const values: number[] = [...defaults];
    let id: Family = initial,
      mode: ViewMode = "both";
    let m = analyzeTrend(id, values[0]),
      p = pointAt(m, values[1]),
      b = analyzeRange(m, values[2], values[3]);
    let frame: ReturnType<typeof plotState>;
    let drag:
      | { pointer: number; extent: number; move: (e: PointerEvent) => void }
      | undefined;
    const plot = watchPlot(
      plotNode,
      (width) => {
        frame = plotState(
          width,
          plotNode.clientHeight || 224,
          m,
          p,
          b,
          mode,
          false,
          drag?.extent,
        );
        return trendPlot(frame, m, p);
      },
      true,
    );
    const available = () => m.cuts.filter((c) => Math.abs(c.x) <= 4);
    const symbol = (x: number) => {
      const text = xText(m, x).replace("−", "-");
      // Long rational roots stay legible in the narrow numeric editor.
      // The board and tables always show the full reduced fraction.
      return text.length > 10 && text.includes("/") ? "1/a" : text;
    };
    const replace = bindParameters(root, values, () => render(), {
      ...parameterRules,
      parseSymbol: (s, i) =>
        i === 1
          ? (available().find((c) => symbol(c.x) === s)?.x ?? null)
          : null,
      accepts: (n, i) =>
        validParameter(n) || (i === 1 && available().some((c) => c.x === n)),
      fieldText: (n, i) =>
        i === 1 && !validParameter(n) && available().some((c) => c.x === n)
          ? symbol(n)
          : String(n),
    });

    function render() {
      const [a, x, u, v] = values;
      if (m.id !== id || m.a !== a) m = analyzeTrend(id, a);
      // A snapped radical or fraction is exact while it is a cut. After
      // changing family, a or the sign, return to the decimal input grid.
      if (!validParameter(x) && !available().some((c) => c.x === x)) {
        replace([ticks(x) / scale], 1);
        return;
      }
      p = pointAt(m, x);
      b = analyzeRange(m, u, v);
      const result = lesson(m, p, b);
      for (const node of data)
        write(
          node,
          result.values[node.dataset.ex as keyof typeof result.values],
        );
      presets.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(id === choices[i])),
      );
      modes.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(mode === views[i])),
      );
      locate.disabled = !available().length;
      const invalidEnds = Array.from(
        root.querySelectorAll<HTMLInputElement>(
          '.ex-range input[aria-invalid="true"]',
        ),
        (field) => field.dataset.symbol,
      ).join("、");
      rangeHelp.classList.toggle("ex-warning", !!invalidEnds);
      write(
        rangeHelp,
        invalidEnds
          ? invalidEnds + " 输入无效。限 ±4，最多六位小数。保留上次有效端点。"
          : rangeHint,
      );
      fill(signs, result.signs);
      fill(
        comparisons,
        result.comparisons.length
          ? result.comparisons
          : [
              {
                tone: "gap",
                cells: ["—", "—", "无有效点", "—"],
                active: false,
              },
            ],
      );
      plot.render();
    }
    function cancel() {
      if (drag && plotNode.hasPointerCapture(drag.pointer))
        plotNode.releasePointerCapture(drag.pointer);
      drag = undefined;
    }
    function choose(
      next: Family,
      params: readonly number[] = families[next].initial,
    ) {
      cancel();
      id = next;
      replace(params);
    }
    presets.forEach((button, i) => (button.onclick = () => choose(choices[i])));
    modes.forEach(
      (button, i) =>
        (button.onclick = () => {
          cancel();
          mode = views[i];
          render();
        }),
    );
    locate.onclick = () => {
      const cuts = available();
      const next = cuts.find((c) => c.x > p.x) ?? cuts[0];
      if (next) replace([next.x], 1);
    };
    find(".reset").onclick = () => {
      mode = "both";
      choose(initial);
    };
    // Standalone model pages already have the three worked solutions.
    // In the free lab supply the selected solution next to its button.
    const solutions =
      root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
    function loadExample(i: number) {
      const demo = extremaExamples[i];
      mode = "both";
      choose(demo.family, demo.values);
      if (solutions[i]) solutions[i].open = true;
      else {
        const box = find(".ex-solution");
        box.hidden = false;
        const heading = document.createElement("h3"),
          list = document.createElement("ol");
        heading.textContent = demo.title;
        for (const text of demo.steps) {
          const li = document.createElement("li");
          li.textContent = text;
          list.append(li);
        }
        box.replaceChildren(heading, list);
      }
    }
    buttons("[data-demo]").forEach(
      (button, i) =>
        (button.onclick = () => {
          loadExample(i);
          root.scrollIntoView({ block: "start" });
        }),
    );

    plotNode.onpointerdown = (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      const matrix = plotNode.querySelector("svg")?.getScreenCTM()?.inverse();
      if (!matrix) return;
      const start = frame;
      const xAt = (ev: PointerEvent) =>
        new DOMPoint(ev.clientX, ev.clientY).matrixTransform(matrix).x;
      const begin = xAt(e);
      const onGuide = Math.abs(begin - start.X(p.x)) < 12;
      const offset = onGuide ? start.X(p.x) - begin : 0;
      let moved = false;
      drag = {
        pointer: e.pointerId,
        extent: start.extent,
        move(ev) {
          // A tap on a precise observation must not round it or snap to
          // a nearby critical point until the user actually drags.
          if (onGuide && !moved && Math.abs(ev.clientX - e.clientX) < 2) return;
          moved = true;
          const px = xAt(ev) + offset;
          const limit = Math.min(4, (start.width / 2 - 8) / start.sx);
          const raw = Math.max(-limit, Math.min(limit, start.inverse(px)));
          let next = Math.round(raw * 100) / 100;
          let nearest = 5;
          for (const c of available()) {
            const distance = Math.abs(start.X(c.x) - px);
            if (distance < nearest) {
              nearest = distance;
              next = c.x;
            }
          }
          if (next !== p.x) replace([next], 1);
        },
      };
      plotNode.setPointerCapture(e.pointerId);
    };
    plotNode.ontouchstart = (e) => {
      if (drag && e.touches.length === 1 && e.cancelable) e.preventDefault();
    };
    plotNode.onpointermove = (e) => {
      if (e.pointerId === drag?.pointer) drag.move(e);
    };
    plotNode.onpointerup = (e) => {
      if (e.pointerId === drag?.pointer) {
        drag.move(e);
        drag = undefined;
        plot.render();
      }
    };
    plotNode.onpointercancel = plotNode.onlostpointercapture = (e) => {
      if (e.pointerId === drag?.pointer) {
        drag = undefined;
        plot.render();
      }
    };
    const selected = extremaExamples.findIndex(
      (demo) => demo.example === example,
    );
    if (selected >= 0) loadExample(selected);
    else render();
    return () => {
      cancel();
      plot.dispose();
    };
  },
};
