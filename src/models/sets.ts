import {
  combine,
  empty,
  intervalText,
  ops,
  signs,
  type Interval,
} from "../math/sets.ts";
import { scale, numberLine, setPreview } from "../draw/sets.ts";
import { slider, segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import { setNotes } from "../content.ts";

// Retain the finite values and their brackets while a bound is switched off.
type Editable = Interval & { leftInfinite: boolean; rightInfinite: boolean };
function interval(item: Editable): Interval {
  return {
    l: item.leftInfinite ? -Infinity : item.l,
    r: item.rightInfinite ? Infinity : item.r,
    lc: !item.leftInfinite && item.lc,
    rc: !item.rightInfinite && item.rc,
  };
}

export const sets: Model = {
  id: "sets",
  topic: "集合",
  chapter: 1,
  title: "集合与动态数轴",
  description: "调整有界与无界区间，观察交、并、差和补集。",
  preview: setPreview,
  mount(root) {
    const defaults = (): Editable[] => [
      {
        l: -3,
        r: 1,
        lc: true,
        rc: false,
        leftInfinite: false,
        rightInfinite: false,
      },
      {
        l: -1,
        r: 3,
        lc: false,
        rc: true,
        leftInfinite: false,
        rightInfinite: false,
      },
    ];
    let items = defaults(),
      op = 0;
    root.innerHTML = `<section class="board"><div class="toolbar"><h2>动态数轴</h2><button class="reset">${icon("reset")}重置</button></div>
<div class="plot draggable"></div><div class="legend">● 包含　○ 不含　箭头表示无界</div><output class="readout"></output></section>
<section class="panel sets-panel"><div class="toolbar"><h2>集合运算</h2><span class="universe">全集 U = ℝ</span></div>
${segments(ops, op)}<div class="edit"></div>
<p class="hint">拖动圆点或滑块调节端点，点开闭按钮切换是否包含。点 −∞ 或 +∞ 向外延伸，再点恢复原端点。区间为空时可用滑块调回。</p>
<section class="set-guide" aria-label="集合知识速查"></section></section>`;
    const guide = root.querySelector(".set-guide")!;
    for (const { title, lines } of setNotes) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = title;
      details.append(summary);
      for (const line of lines) {
        const p = document.createElement("p");
        p.textContent = line;
        details.append(p);
      }
      guide.append(details);
    }
    const edit = root.querySelector<HTMLElement>(".edit")!;
    function solve() {
      const [a, b] = items.map(interval);
      return { a, b, result: combine(a, b, op) };
    }
    let view = solve();
    const plot = watchPlot(root.querySelector(".plot")!, (w) =>
      numberLine(w, view.a, view.b, view.result),
    );
    const modes = root.querySelectorAll<HTMLButtonElement>(".segments button");
    function update() {
      view = solve();
      root.querySelector("output")!.textContent =
        signs[op] +
        " = " +
        (view.result.map(intervalText).join(" ∪ ") || "∅（空集）");
      modes.forEach((btn, i) =>
        btn.setAttribute("aria-pressed", String(i === op)),
      );
      [view.a, view.b].forEach((item, i) => {
        const group = edit.children[i],
          name = i ? "B" : "A";
        group.querySelector("strong")!.textContent =
          name + " = " + intervalText(item);
        const bounds = group.querySelectorAll(".infinity");
        group.querySelectorAll(".endpoint").forEach((row, k) => {
          const value = k ? item.r : item.l;
          const infinite = !Number.isFinite(value);
          const closed = k ? item.rc : item.lc;
          const input = row.querySelector("input")!;
          const closure = row.querySelector("button")!;
          bounds[k].setAttribute("aria-pressed", String(infinite));
          input.disabled = closure.disabled = infinite;
          if (!infinite) input.value = String(value);
          row.querySelector("b")!.textContent = infinite
            ? k
              ? "+∞"
              : "−∞"
            : String(value);
          closure.textContent = closed ? "● 闭" : "○ 开";
          closure.setAttribute("aria-pressed", String(closed));
        });
      });
      plot.render();
    }
    // Capture on the stable wrapper. The SVG is replaced on each move.
    const target = root.querySelector<HTMLElement>(".draggable")!;
    let drag:
      | { pointer: number; row: number; side: "l" | "r"; offset: number }
      | undefined;
    function point(e: PointerEvent) {
      const svg = target.querySelector("svg")!;
      const coord = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM()!.inverse(),
      );
      return { coord, axis: scale(svg.viewBox.baseVal.width) };
    }
    target.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const { coord, axis } = point(e);
      const row = coord.y < 68 ? 0 : 1;
      const item = row ? view.b : view.a;
      const side =
        Math.abs(coord.x - axis.x(item.l)) <= Math.abs(coord.x - axis.x(item.r))
          ? "l"
          : "r";
      const offset = coord.x - axis.x(item[side]);
      if (
        Math.abs(offset) > 22 ||
        Math.abs(coord.y - axis.y(row)) > 22 ||
        !Number.isFinite(item[side]) ||
        empty(item)
      )
        return;
      target.setPointerCapture(e.pointerId);
      drag = { pointer: e.pointerId, row, side, offset };
    };
    target.onpointermove = (e) => {
      if (!drag || drag.pointer !== e.pointerId) return;
      const { axis, coord } = point(e);
      const next = axis.value(coord.x - drag.offset);
      const item = items[drag.row];
      if (next !== item[drag.side]) {
        item[drag.side] = next;
        update();
      }
    };
    target.onlostpointercapture =
      target.onpointercancel =
      target.onpointerup =
        () => {
          drag = undefined;
        };
    edit.innerHTML = items
      .map((item, i) => {
        const set = i ? "B" : "A";
        return `<div class="interval"><div class="interval-header">
          <strong class="readout"></strong>
          <button class="infinity" aria-label="${set} 左端负无穷">−∞</button>
          <button class="infinity" aria-label="${set} 右端正无穷">+∞</button>
          </div>${(["l", "r"] as const)
            .map((side) => {
              const name = side === "l" ? "左端" : "右端";
              const label = set + " " + name;
              return `<div class="endpoint"><span>${name}</span>${slider(label, item[side], -10, 10, 1)}<b></b><button aria-label="${label}点闭合"></button></div>`;
            })
            .join("")}</div>`;
      })
      .join("");
    Array.from(edit.children).forEach((group, i) => {
      group.querySelectorAll("input").forEach(
        (input, k) =>
          (input.oninput = () => {
            items[i][k ? "r" : "l"] = Number(input.value);
            update();
          }),
      );
      group
        .querySelectorAll<HTMLButtonElement>(".infinity")
        .forEach((btn, k) => {
          btn.onclick = () => {
            drag = undefined;
            const key = k ? "rightInfinite" : "leftInfinite";
            items[i][key] = !items[i][key];
            update();
          };
        });
      group.querySelectorAll<HTMLButtonElement>(".endpoint button").forEach(
        (btn, k) =>
          (btn.onclick = () => {
            const key = k ? "rc" : "lc";
            items[i][key] = !items[i][key];
            update();
          }),
      );
    });
    modes.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          op = i;
          update();
        }),
    );
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      drag = undefined;
      items = defaults();
      op = 0;
      update();
    };
    update();
    return plot.dispose;
  },
};
