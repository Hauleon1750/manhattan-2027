import {
  combine,
  intervalText,
  ops,
  signs,
  type Interval,
} from "../math/sets.ts";
import { scale, numberLine, setPreview } from "../draw/sets.ts";
import { slider, segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import { setNotes } from "../content.ts";
export const sets: Model = {
  id: "sets",
  topic: "集合",
  chapter: 1,
  title: "集合与动态数轴",
  description: "调整区间端点，观察交集、并集与差集。",
  preview: setPreview,
  mount(root) {
    const defaults = (): Interval[] => [
      { l: -3, r: 1, lc: true, rc: false },
      { l: -1, r: 3, lc: false, rc: true },
    ];
    let items = defaults(),
      op = 0;
    root.innerHTML = `<section class="board"><div class="toolbar"><h2>动态数轴</h2><button class="reset">${icon("reset")}重置</button></div>
<div class="plot draggable"></div><div class="legend">可拖动端点　● 包含　○ 不含</div><output class="readout"></output></section>
<section class="panel"><h2>集合运算</h2>${segments(ops, op)}<div class="edit"></div><p class="hint">点击开闭按钮切换端点。区间为空时，可用滑块调回端点。</p>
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
    const plot = watchPlot(root.querySelector(".plot")!, (w) =>
      numberLine(w, items[0], items[1], combine(items[0], items[1], op)),
    );
    const modes = root.querySelectorAll<HTMLButtonElement>(".segments button");
    function update() {
      const result = combine(items[0], items[1], op);
      root.querySelector("output")!.textContent =
        signs[op] +
        " = " +
        (result.map(intervalText).join(" ∪ ") || "∅（空集）");
      modes.forEach((btn, i) =>
        btn.setAttribute("aria-pressed", String(i === op)),
      );
      items.forEach((item, i) => {
        const group = edit.children[i],
          name = i ? "B" : "A";
        group.querySelector("strong")!.textContent =
          name + " = " + intervalText(item);
        group.querySelectorAll("button").forEach((btn, k) => {
          const closed = k ? item.rc : item.lc;
          btn.textContent = closed ? "● 闭" : "○ 开";
          btn.setAttribute("aria-pressed", String(closed));
          btn.setAttribute(
            "aria-label",
            name + (k ? " 右" : " 左") + "端点闭合",
          );
        });
        group.querySelectorAll("input").forEach((input, k) => {
          const value = k ? item.r : item.l;
          input.value = String(value);
          input.nextElementSibling!.textContent = String(value);
        });
      });
      plot.render();
    }
    // Capture on the stable wrapper. The SVG is replaced on each move.
    const target = root.querySelector<HTMLElement>(".draggable")!;
    let drag:
      | { pointer: number; item: Interval; side: "l" | "r"; offset: number }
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
      const item = items[row];
      const side =
        Math.abs(coord.x - axis.x(item.l)) <= Math.abs(coord.x - axis.x(item.r))
          ? "l"
          : "r";
      const offset = coord.x - axis.x(item[side]);
      if (
        Math.abs(offset) > 22 ||
        Math.abs(coord.y - axis.y(row)) > 22 ||
        intervalText(item) === "∅"
      )
        return;
      target.setPointerCapture(e.pointerId);
      drag = { pointer: e.pointerId, item, side, offset };
    };
    target.onpointermove = (e) => {
      if (!drag || drag.pointer !== e.pointerId) return;
      const { axis, coord } = point(e);
      const next = axis.value(coord.x - drag.offset);
      if (next !== drag.item[drag.side]) {
        drag.item[drag.side] = next;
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
      .map(
        (item, i) =>
          `<div class="interval"><strong class="readout"></strong>${(
            ["l", "r"] as const
          )
            .map((side) => {
              const name = side === "l" ? "左端" : "右端";
              return `<div class="endpoint"><span>${name}</span>${slider((i ? "B " : "A ") + name, item[side], -10, 10, 1)}<b></b><button></button></div>`;
            })
            .join("")}</div>`,
      )
      .join("");
    Array.from(edit.children).forEach((group, i) => {
      group.querySelectorAll("input").forEach(
        (input, k) =>
          (input.oninput = () => {
            items[i][k ? "r" : "l"] = Number(input.value);
            update();
          }),
      );
      group.querySelectorAll("button").forEach(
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
      items = defaults();
      op = 0;
      update();
    };
    update();
    return plot.dispose;
  },
};
