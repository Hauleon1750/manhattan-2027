import {
  nearestTerm,
  sequenceChart,
  sequenceFrame,
  type Chart,
  type SequenceFrame,
} from "../draw/sequences.ts";
import { sequencesExamples } from "../lessons/sequences.ts";
import {
  canEnter,
  countLimit,
  fractionText,
  parseCount,
  parseTerm,
  sequence,
  type Fraction,
  type InverseMode,
  type Sequence,
} from "../math/sequences.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { sequenceMarkup } from "../ui/sequences.ts";
import {
  indexLabel,
  lesson,
  readValue,
  reverseLesson,
} from "./sequences-lesson.ts";
import "./sequences.css";

const flipped = (x: Fraction) =>
  x.num > 0n ? "-" + fractionText(x) : fractionText(x).replace("−", "");
const views: Chart[] = ["dots", "columns", "sum"];
const modes: InverseMode[] = ["step", "first", "sum"];
const legends = {
  dots: "离散点表示各项，圆环标记所选项",
  columns: "从零开始画柱，圆点标在项值处",
  sum: "柱从上一和出发，圆点标在新和处",
};
const preset = (kind: Sequence["kind"]) =>
  kind === "arithmetic"
    ? sequence(kind, parseTerm("2")!, parseTerm("3")!, 4)
    : sequence(kind, parseTerm("3")!, parseTerm("2")!, 4);
const text = (node: Element, s: string) => {
  if (node.textContent !== s) node.textContent = s;
};

export const sequences: Model = {
  id: "sequences",
  chapter: 6,
  section: "第一、二节",
  topic: "等差数列与等比数列",
  title: "数列基础与动态数列实验室",
  description:
    "逐项生成等差、等比数列，比较项值与累计和，再用已知条件反求参数。",
  preview() {
    const a = sequence("geometric", parseTerm("8")!, parseTerm("-3/4")!, 8);
    return sequenceChart(sequenceFrame(242, 154, a, "columns"), a, 3, 8);
  },
  mount(root, example) {
    root.innerHTML = sequenceMarkup;
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const buttons = (s: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(s + " button"));
    const input = (s: string) => root.querySelector<HTMLInputElement>(s)!;
    const plotNode = find(".seq-plot"),
      list = find(".seq-list");
    const [back, play, next, all] = buttons(".seq-player");
    const kinds = buttons(".seq-kind"),
      charts = buttons(".seq-view"),
      choices = buttons(".seq-modes"),
      apply = buttons(".seq-apply"),
      rows = buttons(".seq-list");
    const target = input("#seq-target");
    const fields = Array.from(
      root.querySelectorAll<HTMLInputElement>(".seq-fields input[type=text]"),
    );
    const ranges = Array.from(
      root.querySelectorAll<HTMLInputElement>(".seq-fields input[type=range]"),
    );
    const names = ["first", "step", "count"];
    const outputs = new Map(
      Array.from(root.querySelectorAll<HTMLElement>("[data-seq]"), (el) => [
        el.dataset.seq!,
        el,
      ]),
    );
    const write = (key: string, value: string) =>
      text(outputs.get(key)!, value);
    const mark = (group: HTMLButtonElement[], activeIndex: number) =>
      group.forEach((b, i) =>
        b.setAttribute("aria-pressed", String(i === activeIndex)),
      );

    let s = preset("arithmetic"),
      active = s.n,
      shown = s.n;
    let view: Chart = "dots",
      mode: InverseMode = "step";
    let timer: number | undefined;
    let drag:
      { id: number; frame: SequenceFrame; matrix: DOMMatrix } | undefined;
    let frame: SequenceFrame;
    const plot = watchPlot(
      plotNode,
      (width) => {
        frame = sequenceFrame(width, plotNode.clientHeight || 224, s, view);
        return sequenceChart(frame, s, active, shown);
      },
      true,
    );

    function stop() {
      clearInterval(timer);
      timer = undefined;
    }
    function release() {
      if (drag && plotNode.hasPointerCapture(drag.id))
        plotNode.releasePointerCapture(drag.id);
      drag = undefined;
    }
    function renderFocus() {
      const info = lesson(s, active),
        row = s.rows[active - 1];
      for (const [key, value] of Object.entries(info)) write(key, value);
      write("legend", legends[view]);
      write("termIndex", `第 ${active} 项 · a${indexLabel(active)}`);
      write("sumIndex", `前 ${active} 项和 · S${indexLabel(active)}`);
      write(
        "exactTerm",
        "a" + indexLabel(active) + " = " + fractionText(row.term),
      );
      write(
        "exactSum",
        "S" + indexLabel(active) + " = " + fractionText(row.sum),
      );
      plotNode.setAttribute("aria-valuenow", String(active));
      plotNode.setAttribute("aria-valuemax", String(s.n));
      plotNode.setAttribute(
        "aria-valuetext",
        "第 " + active + " 项，" + info.term + "，累计 " + info.sum,
      );
      back.disabled = active === 1;
      next.disabled = active === s.n;
      play.disabled = s.n === 1;
      text(play, timer !== undefined ? "暂停" : shown < s.n ? "继续" : "播放");
      rows.forEach((button, i) => {
        button.hidden = i >= s.n;
        if (button.hidden) return;
        button.setAttribute("aria-pressed", String(active === i + 1));
        const row = s.rows[i];
        text(button.children[1], i < shown ? readValue(row.term) : "—");
        text(button.children[2], i < shown ? readValue(row.sum) : "—");
      });
      const selected = rows[active - 1];
      const top = selected.offsetTop,
        bottom = top + selected.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight)
        list.scrollTop = bottom - list.clientHeight;
      plot.render();
    }
    function focus(index: number, partial = false) {
      stop();
      active = Math.max(1, Math.min(s.n, index));
      shown = partial ? active : s.n;
      renderFocus();
    }
    back.onclick = () => focus(active - 1, true);
    next.onclick = () => focus(active + 1, true);
    all.onclick = () => focus(active);
    rows.forEach((button, i) => (button.onclick = () => focus(i + 1)));
    play.onclick = () => {
      if (timer !== undefined) {
        stop();
      } else {
        if (active === s.n) active = 1;
        shown = active;
        timer = window.setInterval(() => {
          shown = ++active;
          if (active === s.n) stop();
          renderFocus();
        }, 900);
      }
      renderFocus();
    };

    let lastTarget = target.value;
    function reverse() {
      // Every edit, undo and reset reaches this point. Fit signed fractions
      // without resizing their controls or rounding their original text.
      for (const field of [fields[0], fields[1], target])
        field.classList.toggle(
          "seq-wide",
          field.value.length >= field.maxLength - 1,
        );
      const goal = parseTerm(target.value, "target");
      if (goal) lastTarget = target.value;
      const sum = mode === "sum";
      target.setAttribute("aria-invalid", String(!goal));
      target.setAttribute("aria-label", sum ? "目标前 n 项和" : "目标末项");
      text(find(".seq-target label"), sum ? "Sₙ" : "aₙ");
      text(choices[0], s.kind === "arithmetic" ? "求公差" : "求公比");
      mark(choices, modes.indexOf(mode));
      const hasError = fields.some(
        (f) => f.getAttribute("aria-invalid") === "true",
      );
      const answer = goal && !hasError ? reverseLesson(s, mode, goal) : null;
      write("conditions", answer?.conditions ?? "请先检查输入条件。");
      write(
        "rule",
        answer?.rule ??
          (hasError
            ? "上方的参数尚未输入正确。"
            : "请输入 ±1000000 以内的数或分数，分母为不超过一百万的正整数。"),
      );
      write("answer", answer?.answer ?? "暂不反求");
      write("full", answer?.full || answer?.answer || "输入无效");
      apply.forEach((button, i) => {
        const x = answer?.solutions[i]?.exact;
        button.disabled = !x || !canEnter(x);
        button.onclick =
          x && canEnter(x)
            ? () => {
                const index = mode === "step" ? 1 : 0;
                fields[index].value = fractionText(x).replace("−", "-");
                edit(index);
              }
            : null;
      });
    }
    const checkFields = () => {
      const bad = fields.filter(
        (f) => f.getAttribute("aria-invalid") === "true",
      );
      text(
        find(".seq-panel .error"),
        bad.length
          ? "输入无效。参数限 ±100，最多六位小数，分母须为 1 至 1000000 的整数。n 限 1 至 " +
              countLimit +
              " 的整数。保留原图。"
          : "",
      );
      reverse();
    };
    function syncRange(i: number) {
      const r = ranges[i];
      if (i === 2) {
        r.value = String(s.n);
        return;
      }
      const n = (i === 0 ? s.first : s.step).value;
      const limit = Math.max(10, Math.ceil(Math.abs(n)));
      r.min = String(-limit);
      r.max = String(limit);
      r.step = Number.isInteger(n * 10) ? "0.1" : "any";
      r.value = String(n);
    }
    function edit(i: number, fromRange = false) {
      const field = fields[i];
      const n = i === 2 ? parseCount(field.value) : s.n;
      const a = i === 0 ? parseTerm(field.value) : s.first;
      const d = i === 1 ? parseTerm(field.value) : s.step;
      const valid = !!(n && a && d);
      field.setAttribute("aria-invalid", String(!valid));
      stop();
      release();
      if (n && a && d) {
        const before = s.classification;
        s = sequence(s.kind, a, d, n);
        if (s.classification !== before) setNames();
        if (!fromRange) syncRange(i);
        active = shown = n;
      }
      renderFocus();
      checkFields();
    }
    function setInput(i: number) {
      const v = i === 0 ? s.first : s.step;
      fields[i].value =
        i === 2 ? String(s.n) : fractionText(v).replace("−", "-");
      fields[i].removeAttribute("aria-invalid");
      syncRange(i);
    }
    fields.forEach((field, i) => {
      field.id = "seq-" + names[i];
      field.parentElement!.querySelector("label")!.htmlFor = field.id;
      field.inputMode = i === 2 ? "numeric" : "text";
      field.maxLength = i === 2 ? 3 : 18;
      field.oninput = () => edit(i);
      field.onkeydown = (e) => {
        if (e.key === "Enter") field.blur();
        if (e.key === "Escape") {
          setInput(i);
          checkFields();
        }
      };
      const range = ranges[i];
      range.oninput = () => {
        const v = range.valueAsNumber;
        // Keep the scale fixed while dragging, including after an exact
        // symbolic input that lies between two decimal ticks.
        const n = i === 2 ? v : Math.round(v * 10) / 10;
        if (range.step === "any") range.value = String(n);
        field.value = String(n);
        edit(i, true);
      };
      const sign = field.parentElement!.querySelector("button");
      if (sign)
        sign.onclick = () => {
          const v = i === 0 ? s.first : s.step;
          field.value = flipped(v);
          edit(i);
        };
    });
    target.oninput = reverse;
    target.onkeydown = (e) => {
      if (e.key === "Enter") target.blur();
      if (e.key === "Escape") {
        target.value = lastTarget;
        reverse();
      }
    };
    buttons(".seq-target")[0].onclick = () => {
      const v = parseTerm(target.value, "target");
      if (v) target.value = flipped(v);
      reverse();
    };
    choices.forEach(
      (button, i) =>
        (button.onclick = () => {
          mode = modes[i];
          reverse();
        }),
    );
    charts.forEach(
      (button, i) =>
        (button.onclick = () => {
          view = views[i];
          mark(charts, i);
          renderFocus();
        }),
    );
    function setNames() {
      const arithmetic = s.kind === "arithmetic";
      const multiplier = s.classification === "geometric" ? "公比" : "乘数";
      const names = ["首项", arithmetic ? "公差" : multiplier, "项数"];
      const letters = ["a₁", arithmetic ? "d" : "q", "n"];
      fields.forEach((field, i) => {
        const row = field.parentElement!;
        const name = names[i] + " " + letters[i];
        text(row.querySelector("label span")!, names[i]);
        text(row.querySelector("label i")!, letters[i]);
        field.setAttribute("aria-label", name);
        ranges[i].setAttribute("aria-label", name + "滑块");
        row.querySelector("button")?.setAttribute("aria-label", name + "变号");
      });
    }
    function load(
      a: Sequence,
      display: Chart,
      invert: InverseMode,
      goal: string,
    ) {
      stop();
      release();
      s = a;
      active = shown = s.n;
      view = display;
      mode = invert;
      target.value = goal;
      const arithmetic = s.kind === "arithmetic";
      mark(kinds, arithmetic ? 0 : 1);
      mark(charts, views.indexOf(view));
      setNames();
      fields.forEach((_, i) => setInput(i));
      renderFocus();
      checkFields();
    }
    const reset = () => load(preset("arithmetic"), "dots", "step", "11");
    kinds.forEach(
      (button, i) =>
        (button.onclick = () => {
          const kind = i === 0 ? "arithmetic" : "geometric";
          if (s.kind !== kind)
            load(preset(kind), view, "step", i === 0 ? "11" : "24");
        }),
    );
    find(".reset").onclick = reset;
    const solutions =
      root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
    function loadExample(i: number) {
      const e = sequencesExamples[i];
      load(
        sequence(e.kind, parseTerm(e.first)!, parseTerm(e.step)!, e.n),
        e.view,
        e.mode,
        e.target,
      );
      if (solutions[i]) solutions[i].open = true;
      else {
        const box = find(".seq-solution");
        const heading = document.createElement("h3"),
          explanation = document.createElement("ol");
        heading.textContent = e.title;
        for (const step of e.steps) {
          const line = document.createElement("li");
          line.textContent = step;
          explanation.append(line);
        }
        box.replaceChildren(heading, explanation);
        box.hidden = false;
      }
    }
    buttons(".seq-demos").forEach(
      (button, i) =>
        (button.onclick = () => {
          loadExample(i);
          root.scrollIntoView({ block: "start" });
        }),
    );
    // Use the SVG's screen transform (including letterboxing) for both touch
    // and mouse. Vertical swipes are still available for page scrolling.
    plotNode.onpointerdown = (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      const matrix = plotNode.querySelector("svg")?.getScreenCTM()?.inverse();
      if (!matrix) return;
      drag = { id: e.pointerId, frame, matrix };
      plotNode.setPointerCapture(e.pointerId);
    };
    const select = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(drag.matrix);
      const k = nearestTerm(drag.frame, p.x);
      if (k !== active || shown < s.n) focus(k);
    };
    plotNode.onpointermove = select;
    plotNode.onpointerup = (e) => {
      select(e);
      release();
    };
    plotNode.onpointercancel = plotNode.onlostpointercapture = (e) => {
      if (e.pointerId === drag?.id) drag = undefined;
    };
    plotNode.onkeydown = (e) => {
      const actions: Record<string, number> = {
        ArrowLeft: active - 1,
        ArrowRight: active + 1,
        ArrowDown: active - 1,
        ArrowUp: active + 1,
        Home: 1,
        End: s.n,
      };
      if (Object.hasOwn(actions, e.key)) {
        e.preventDefault();
        focus(actions[e.key]);
      }
    };
    const selected = sequencesExamples.findIndex((e) => e.example === example);
    if (selected >= 0) loadExample(selected);
    else reset();
    return () => {
      stop();
      release();
      plot.dispose();
    };
  },
};
