import {
  pickColumn,
  pickTerm,
  sumDiagram,
  sumFrame,
  type SumFrame,
} from "../draw/sums.ts";
import { methodInfo, sumsExamples } from "../lessons/sums.ts";
import { parseTerm } from "../math/sequences.ts";
import { methods, study, type Study } from "../math/sums.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { sumEditor } from "../ui/sums-parameters.ts";
import { sumsMarkup } from "../ui/sums.ts";
import { readValue } from "./sequences-lesson.ts";
import { closedForm, documentProof, selectedValues } from "./sums-results.ts";
import { frameForTerm, proof } from "./sums-steps.ts";
import "./sequences.css";
import "./sums.css";

const initial = 2;
const pace = 1800;
const defaults = () => study("shift", parseTerm("1")!, parseTerm("2")!, 4);
const text = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value;
};

export const sums: Model = {
  id: "sums",
  chapter: 6,
  section: "第三节及微专题",
  topic: "数列求和与递推",
  title: "数列求和与递推实验室",
  description:
    "跟着公式逐列错位、配对与相消，用八种方法求和或从递推关系还原通项。",
  preview() {
    const s = defaults(),
      p = proof(s);
    return sumDiagram(sumFrame(242, 158, s, p, 5), s, p);
  },
  mount(root, example) {
    root.innerHTML = sumsMarkup;
    const find = (selector: string) =>
      root.querySelector<HTMLElement>(selector)!;
    const buttons = (selector: string) =>
      Array.from(
        root.querySelectorAll<HTMLButtonElement>(selector + " button"),
      );
    const nodes = new Map(
      Array.from(root.querySelectorAll<HTMLElement>("[data-sum]"), (el) => [
        el.dataset.sum!,
        el,
      ]),
    );
    const write = (key: string, value: string) => text(nodes.get(key)!, value);
    const [back, play, next, full] = buttons(".sum-player");
    const first = buttons(".sum-timeline")[0];
    const scrub = root.querySelector<HTMLInputElement>(".sum-timeline input")!;
    scrub.id = "sum-progress";
    const tabs = buttons(".sum-methods"),
      rows = buttons(".sum-list");
    const list = find(".sum-list");
    const dialog = root.querySelector<HTMLDialogElement>(".sum-dialog")!;
    const plotNode = find(".sum-plot");
    let s = defaults(),
      p = proof(s),
      index = 0;
    let f: SumFrame;
    let drag:
      | { id: number; frame: SumFrame; matrix: DOMMatrix; onChart: boolean }
      | undefined;
    let timer: number | undefined, motion: Animation | undefined;
    let paused = false,
      remaining = pace,
      deadline = 0;
    const plot = watchPlot(
      plotNode,
      (width) => {
        motion?.cancel();
        motion = undefined;
        f = sumFrame(width, plotNode.clientHeight || 202, s, p, index);
        position();
        return sumDiagram(f, s, p);
      },
      true,
    );

    function controls() {
      const last = index === p.steps.length - 1;
      play.disabled = !s.valid;
      back.disabled = index === 0;
      next.disabled = last;
      first.disabled = !index && timer === undefined && !paused;
      scrub.disabled = !s.valid;
      scrub.max = String(p.steps.length);
      scrub.value = String(index + 1);
      text(
        play,
        timer !== undefined
          ? "暂停"
          : paused
            ? "继续"
            : last && s.valid
              ? "重播"
              : "播放",
      );
    }
    function position() {
      write("window", s.valid ? `列${f.first}–${f.last}/${p.width}` : "无定义");
    }

    function render(auto = false) {
      plot.render();
      controls();
      write("position", `${index + 1}/${p.steps.length} 步`);
      write("title", f.title);
      write("equation", f.equation);
      write("detail", f.detail);
      plotNode.setAttribute("aria-valuenow", String(f.at));
      plotNode.setAttribute("aria-valuemax", String(s.n));
      plotNode.setAttribute(
        "aria-valuetext",
        s.valid ? "第 " + f.at + " 项" : "无定义",
      );
      plotNode.setAttribute("aria-disabled", String(!s.valid));
      for (const [key, value] of Object.entries(selectedValues(s, f.at)))
        write(key, value);
      rows.forEach((b, i) =>
        b.setAttribute("aria-pressed", String(s.valid && f.at === i + 1)),
      );
      if (s.valid) {
        const row = rows[f.at - 1],
          top = row.offsetTop,
          bottom = top + row.offsetHeight;
        if (top < list.scrollTop) list.scrollTop = top;
        else if (bottom > list.scrollTop + list.clientHeight)
          list.scrollTop = bottom - list.clientHeight;
      }
      if (auto && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const lower = plotNode.querySelector<SVGGElement>(".sum-shift");
        if (lower?.animate)
          motion = lower.animate(
            [
              { transform: "translateX(-" + f.pitch + "px)" },
              { transform: "translateX(0px)" },
            ],
            { duration: 720, easing: "ease-in-out" },
          );
      }
    }
    function stop() {
      clearTimeout(timer);
      timer = undefined;
      motion?.cancel();
      motion = undefined;
      remaining = pace;
      paused = false;
    }
    function pause() {
      if (timer === undefined) return;
      remaining = Math.max(0, deadline - performance.now());
      clearTimeout(timer);
      timer = undefined;
      paused = true;
      if (motion?.playState === "running") motion.pause();
      controls();
    }
    function schedule() {
      deadline = performance.now() + remaining;
      timer = window.setTimeout(() => {
        timer = undefined;
        index++;
        remaining = pace;
        if (index < p.steps.length - 1) schedule();
        render(true);
      }, remaining);
    }
    function show(i: number) {
      stop();
      index = Math.max(0, Math.min(i, p.steps.length - 1));
      render();
    }
    play.onclick = () => {
      if (timer !== undefined) {
        pause();
        return;
      }
      if (index === p.steps.length - 1) show(0);
      if (paused && motion?.playState === "paused") motion.play();
      paused = false;
      schedule();
      controls();
    };
    back.onclick = () => show(index - 1);
    next.onclick = () => show(index + 1);
    first.onclick = () => show(0);
    scrub.oninput = () => show(scrub.valueAsNumber - 1);
    full.onclick = () => {
      pause();
      documentProof(find(".sum-document"), s, p, (i) => {
        dialog.close();
        show(i);
      });
      dialog.showModal();
      dialog.scrollTop = 0;
    };
    buttons(".sum-dialog-bar")[0].onclick = () => dialog.close();

    function release() {
      if (drag && plotNode.hasPointerCapture(drag.id))
        plotNode.releasePointerCapture(drag.id);
      drag = undefined;
    }
    function load(next: Study) {
      release();
      stop();
      s = next;
      p = proof(s);
      index = 0;
      const g = methodInfo[s.method];
      tabs.forEach((btn, i) =>
        btn.setAttribute("aria-pressed", String(s.method === methods[i])),
      );
      write("name", g.name);
      write("formula", g.formula);
      write("note", g.note);
      write("closed", closedForm(s));
      write(
        "left",
        s.goal === "sum"
          ? "逐项和 Sₖ"
          : s.method === "recover"
            ? "作差 aₖ"
            : "递推 aₖ",
      );
      write("right", s.goal === "sum" ? "公式 Sₖ" : "公式 aₖ");
      find(".sum-invalid").hidden = s.valid;
      rows.forEach((button, i) => {
        const r = s.rows[i];
        button.hidden = !r;
        if (!r) return;
        text(button.children[1], readValue(s.goal === "sum" ? r.sum : r.term));
        text(button.children[2], readValue(r.closed));
      });
      render();
    }
    const set = sumEditor(find(".sum-edit"), load);
    const preset = (i: number) => {
      const lesson = sumsExamples[i];
      set(lesson.method, lesson.values);
    };
    tabs.forEach((btn, i) => {
      btn.setAttribute("aria-label", methodInfo[methods[i]].name);
      btn.onclick = () => {
        if (s.method !== methods[i]) preset(i);
      };
    });
    find(".reset").onclick = () => preset(initial);
    rows.forEach((b, i) => (b.onclick = () => show(frameForTerm(p, i + 1))));
    const solutions =
      root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
    const exampleAt = (i: number) => {
      preset(i);
      if (solutions[i]) solutions[i].open = true;
      else {
        const box = find(".sum-solution"),
          e = sumsExamples[i];
        const title = document.createElement("h3"),
          steps = document.createElement("ol");
        title.textContent = e.title;
        for (const step of e.steps) {
          const li = document.createElement("li");
          li.textContent = step;
          steps.append(li);
        }
        box.replaceChildren(title, steps);
        box.hidden = false;
      }
    };
    buttons(".sum-demos").forEach(
      (b, i) =>
        (b.onclick = () => {
          exampleAt(i);
          root.scrollIntoView({ block: "start" });
        }),
    );
    buttons(".sum-guide").forEach(
      (b, i) =>
        (b.onclick = () => {
          preset(i);
          root.scrollIntoView({ block: "start" });
        }),
    );
    plotNode.onpointerdown = (e) => {
      if (!s.valid || !e.isPrimary || e.button !== 0 || drag) return;
      const matrix = plotNode.querySelector("svg")?.getScreenCTM()?.inverse();
      if (!matrix) return;
      const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
      pause();
      drag = { id: e.pointerId, frame: f, matrix, onChart: at.y >= f.top - 8 };
      plotNode.setPointerCapture(e.pointerId);
    };
    function select(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const { frame, matrix, onChart } = drag;
      const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
      const j = onChart ? pickTerm(frame, point.x) : pickColumn(frame, point.x);
      let i = onChart
        ? frameForTerm(p, j)
        : p.steps.findIndex(
            (step) => step.column === j && step.phase === "focus",
          );
      if (i < 0) i = j === 1 ? 0 : p.steps.length - 1;
      if (i !== index) show(i);
    }
    plotNode.onpointermove = select;
    plotNode.onpointerup = (e) => {
      if (e.pointerId === drag?.id) {
        select(e);
        release();
      }
    };
    plotNode.onpointercancel = plotNode.onlostpointercapture = (e) => {
      if (e.pointerId === drag?.id) drag = undefined;
    };
    plotNode.onkeydown = (e) => {
      if (!s.valid) return;
      const keys: Record<string, number> = {
        ArrowLeft: f.at - 1,
        ArrowRight: f.at + 1,
        ArrowDown: f.at - 1,
        ArrowUp: f.at + 1,
        Home: 1,
        End: s.n,
      };
      if (Object.hasOwn(keys, e.key)) {
        e.preventDefault();
        show(frameForTerm(p, Math.min(s.n, Math.max(1, keys[e.key]))));
      }
    };
    const selected = sumsExamples.findIndex((e) => e.example === example);
    if (selected >= 0) exampleAt(selected);
    else preset(initial);
    return () => {
      stop();
      release();
      if (dialog.open) dialog.close();
      plot.dispose();
    };
  },
};
