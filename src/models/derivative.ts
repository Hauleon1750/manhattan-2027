import {
  derivativeGraph,
  derivativePlane,
  viewFor,
  type DerivativePlane,
  type View,
} from "../draw/derivative.ts";
import {
  analyzeDerivative,
  approachSteps,
  presets,
  ticks,
  scale,
  type DerivativeId,
  type Side,
  type DerivativeState,
} from "../math/derivative.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { choices, derivativeMarkup, parameterRules } from "../ui/derivative.ts";
import { bindParameters } from "../ui/parameters.ts";
import { lesson, compareSides } from "./derivative-lesson.ts";

const initial = "square";
const defaultValues = presets[initial].initial;
const name = (side: Side) => (side < 0 ? "左侧" : "右侧");
function write(node: Element, s: string) {
  if (node.textContent !== s) node.textContent = s;
}
function hint(m: DerivativeState, reason: string) {
  if (!m.pY || m.corner || !m.qY || m.crossesBreak || !m.h) return reason;
  if ((m.id === "log" || m.id === "reciprocal") && Math.abs(m.x) === 0.000001)
    return (
      "当前精度下" +
      name(m.x < 0 ? 1 : -1) +
      "没有更近的同支点。让 P 的横坐标离 0 远些。"
    );
  if (m.id === "sin")
    return "角度用弧度表示。拖 P 时 Q 固定，拖 Q 改变增量 h。";
  return "拖 P 时 Q 固定，拖 Q 改变 h。重合时先拖 Q。点 ± 可变号。";
}

export const derivative: Model = {
  id: "derivative",
  chapter: 3,
  section: "第一节",
  topic: "导数的概念及运算",
  title: "导数与动态切线实验室",
  description: "拖动曲线上两点，从左右两侧观察割线怎样趋近切线。",
  preview() {
    const m = analyzeDerivative(initial, ...defaultValues);
    return derivativeGraph(derivativePlane(242, 154, m, true), m);
  },
  mount(root) {
    root.innerHTML = derivativeMarkup;
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const buttons = (s: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(s));
    const plotNode = find(".dt-plot"),
      fields = find(".coeffs"),
      modes = buttons(".dt-presets button");
    const sides = buttons("[data-side]");
    const info = new Map(
      Array.from(root.querySelectorAll<HTMLElement>("[data-dt]"), (node) => [
        node.dataset.dt!,
        node,
      ]),
    );
    const cells = root.querySelectorAll(".dt-table td span");
    const values: number[] = [...defaultValues];
    let id: DerivativeId = initial;
    const solve = () => analyzeDerivative(id, values[0], values[1]);
    let m = solve(),
      frame: DerivativePlane,
      held: View | undefined;
    let lastTable = "";
    let timer: number | undefined,
      lastSide: Side | undefined,
      steps: number[] = [];
    let drag:
      { pointer: number; move: (event: PointerEvent) => void } | undefined;
    const plot = watchPlot(
      plotNode,
      (width) => {
        // Freeze horizontal scale for a drag. A point near a pole may require
        // more vertical room, while the x-to-pointer mapping stays unchanged.
        const view =
          held && drag
            ? { xMax: held.xMax, yMax: Math.max(held.yMax, viewFor(m).yMax) }
            : held;
        frame = derivativePlane(
          width,
          plotNode.clientHeight || 196,
          m,
          false,
          view,
        );
        return derivativeGraph(frame, m);
      },
      true,
    );

    function stop(clear = true) {
      window.clearInterval(timer);
      timer = undefined;
      if (clear) {
        steps = [];
        lastSide = undefined;
        held = undefined;
      }
    }

    function render(redraw = true) {
      m = solve();
      const text = lesson(m);
      write(find(".dt-formula"), "f(x) = " + presets[id].formula);
      modes.forEach((b, i) =>
        b.setAttribute("aria-pressed", String(choices[i] === id)),
      );
      const invalid = !!fields.querySelector('[aria-invalid="true"]');
      for (const b of sides) {
        const side = Number(b.dataset.side) as Side;
        const active = lastSide === side;
        const running = active && timer !== undefined;
        const paused = active && !running && steps.length > 0;
        b.disabled = invalid || !approachSteps(id, m.x, side).length;
        b.setAttribute("aria-pressed", String(running));
        write(
          b,
          running
            ? "暂停" + name(side)
            : paused
              ? "继续" + name(side)
              : name(side) + "趋近",
        );
      }
      let notice = hint(m, text.reason);
      if (lastSide) {
        const state =
          timer !== undefined
            ? "趋近中"
            : steps.length
              ? "已暂停"
              : "已到最小步长";
        notice =
          name(lastSide) +
          state +
          "，h = " +
          text.h +
          "。" +
          (m.corner
            ? "左导数 −1，右导数 1，原点不可导。"
            : "趋近时始终保持 h ≠ 0。");
      }
      const limit = !m.pY
        ? "P 无定义，不能讨论该点的导数。"
        : m.corner
          ? "左导数为 −1，右导数为 1，左右极限不相等。"
          : "左、右导数相同，" + text.at + "。";
      const data: Record<string, string> = {
        ...text,
        x: "= " + text.x,
        q: "= " + text.q,
        h: "= " + text.h,
        notice,
        limit,
        line: text.equation,
      };
      for (const [key, node] of info) write(node, data[key]);
      if (lastTable !== id + m.x) {
        lastTable = id + m.x;
        compareSides(id, m.x).forEach(({ left, right }, i) => {
          write(cells[i * 2], left);
          write(cells[i * 2 + 1], right);
        });
      }
      if (redraw) plot.render();
    }

    fields.querySelectorAll(".coeff").forEach((row, i) => {
      const field = row.querySelector<HTMLInputElement>("input[type=text]")!;
      const label = i ? "增量 h" : "横坐标 x₀";
      write(row.querySelector("label")!, i ? "h" : "x₀");
      field.dataset.symbol = i ? "h" : "x₀";
      field.setAttribute("aria-label", label);
      row
        .querySelector("input[type=range]")!
        .setAttribute("aria-label", label + "滑块");
      row.querySelector("button")!.setAttribute("aria-label", label + "变号");
    });
    const replace = bindParameters(
      root,
      values,
      () => render(),
      parameterRules,
    );
    fields.addEventListener("input", () => stop(), true);
    fields.addEventListener(
      "click",
      (e) => {
        if ((e.target as Element).closest("button")) stop();
      },
      true,
    );
    fields.addEventListener("focusin", () => {
      if (lastSide) {
        stop();
        render();
      }
    });

    function play(side: Side) {
      if (lastSide === side && timer !== undefined) {
        stop(false);
        render();
        return;
      }
      const resume = lastSide === side && steps.length > 0;
      if (!resume) {
        stop();
        steps = approachSteps(id, m.x, side);
        if (!steps.length) return;
        held = viewFor(analyzeDerivative(id, m.x, steps[0]));
      }
      lastSide = side;
      const advance = () => {
        const h = steps.shift()!;
        if (!steps.length) stop(false);
        replace([h], 1);
      };
      timer = window.setInterval(advance, 550);
      advance();
    }
    for (const b of sides)
      b.onclick = () => play(Number(b.dataset.side) as Side);
    find("[data-zero]").onclick = () => {
      stop();
      replace([0], 1);
    };

    function cancel() {
      if (drag && plotNode.hasPointerCapture(drag.pointer))
        plotNode.releasePointerCapture(drag.pointer);
      drag = undefined;
    }
    function choose(next: DerivativeId) {
      cancel();
      stop();
      id = next;
      replace(presets[id].initial);
    }
    modes.forEach((b, i) => (b.onclick = () => choose(choices[i])));
    find(".reset").onclick = () => choose(initial);

    plotNode.onpointerdown = (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      const matrix = plotNode.querySelector("svg")?.getScreenCTM();
      if (!matrix) return;
      const start = e.clientX;
      const distance = (x: number, y: number) => {
        const p = new DOMPoint(frame.X(x), frame.Y(y)).matrixTransform(matrix);
        return Math.hypot(start - p.x, e.clientY - p.y);
      };
      const dp = distance(m.x, m.pY?.value ?? 0),
        dq = distance(m.q, m.qY?.value ?? 0);
      if (Math.min(dp, dq) > 24) return;
      const p = dp + 1 < dq,
        x = p ? m.x : m.q,
        other = p ? m.q : m.x;
      const pixels = frame.sx * matrix.a;
      const lo = Math.max(p ? -4 : -Infinity, other - 8),
        hi = Math.min(p ? 4 : Infinity, other + 8);
      const limit = Math.max(0, (frame.width / 2 - 12) / frame.sx);
      stop();
      held = frame.view;
      let last = start,
        moved = false;
      drag = {
        pointer: e.pointerId,
        move(event) {
          if (last === event.clientX) return;
          last = event.clientX;
          if (!moved && Math.abs(last - start) < 2) return;
          moved = true;
          const raw = x + (last - start) / pixels;
          let u = Math.round(raw * 100) / 100;
          if (Math.abs(raw - other) * pixels < 3) u = other;
          else if (Math.abs(raw) * pixels < 3) u = 0;
          const next = ticks(Math.max(lo, -limit, Math.min(hi, limit, u)));
          if (p) replace([next / scale, (ticks(other) - next) / scale]);
          else replace([(next - ticks(other)) / scale], 1);
        },
      };
      plotNode.setPointerCapture(e.pointerId);
      // Keep the original SVG target through touchstart. Replacing it here
      // lets Chromium take over the gesture and cancel the pointer mid-drag.
      render(false);
    };
    plotNode.ontouchstart = (e) => {
      if (drag && e.touches.length === 1 && e.cancelable) e.preventDefault();
    };
    plotNode.onpointermove = (e) => {
      if (drag?.pointer === e.pointerId) drag.move(e);
    };
    const finish = (e: PointerEvent) => {
      if (drag?.pointer !== e.pointerId) return;
      held = frame.view;
      drag = undefined;
    };
    plotNode.onpointerup = (e) => {
      if (drag?.pointer === e.pointerId) drag.move(e);
      finish(e);
    };
    plotNode.onpointercancel = plotNode.onlostpointercapture = finish;

    render();
    return () => {
      cancel();
      stop();
      plot.dispose();
    };
  },
};
