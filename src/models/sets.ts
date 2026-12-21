import {
  combine,
  intervalText,
  ops,
  signs,
  type Interval,
} from "../math/sets.ts";
import { numberLine, setPreview } from "../draw/sets.ts";
import { slider, segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
export const sets: Model = {
  id: "sets",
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
<div class="plot"></div><div class="legend">● 包含端点　○ 不含端点</div><output></output></section>
<section class="panel"><h2>集合运算</h2>${segments(ops, op)}<div class="edit"></div><p class="hint">点击开闭按钮切换端点。左端大于右端时为空集，端点相等时只有双闭区间保留该点。</p></section>`;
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
    edit.innerHTML = items
      .map(
        (item, i) =>
          `<div class="interval"><strong></strong>${(["l", "r"] as const)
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
