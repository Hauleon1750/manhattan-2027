import { complexSketch, powerDiagram } from "../draw/complex.ts";
import { vectorGraph, vectorPlane, type VectorPlane } from "../draw/vectors.ts";
import {
  complexOps,
  solveComplex,
  maxExponent,
  type ComplexOp,
  type Operand,
} from "../math/complex.ts";
import { validInput } from "../math/vectors.ts";
import { complexMarkup, initial, exponentRules } from "../ui/complex.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { bindParameters, coefficients } from "../ui/parameters.ts";
import { bindVectorDrag } from "../ui/vectors.ts";
import { complexReadout } from "./complex-lesson.ts";

const pressed = (btn: Element, active: boolean) =>
  btn.setAttribute("aria-pressed", String(active));
function write(el: Element, s: string) {
  if (el.textContent !== s) el.textContent = s;
}

// Prefer breaking between numerator and denominator over splitting a digit group.
function writeAnswer(el: HTMLElement, text: string) {
  if (el.textContent === text) return;
  el.textContent = "";
  text.split("/").forEach((piece, i) => {
    if (i) el.append("/", document.createElement("wbr"));
    el.append(piece);
  });
}

export const complex: Model = {
  id: "complex",
  chapter: 5,
  section: "第四节",
  topic: "复数",
  title: "复数与复平面实验室",
  description: "拖动复数对应点，观察四则运算、共轭与 i 的幂次循环。",
  preview() {
    const scene = complexSketch(solveComplex("add", initial));
    return vectorGraph(scene, vectorPlane(242, 154, scene), "a", false, true);
  },
  mount(root) {
    root.innerHTML = complexMarkup;
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const all = (s: string) =>
      Array.from(root.querySelectorAll<HTMLElement>(s));
    const values = initial.slice(),
      exponent = [1];
    let op: ComplexOp = "add",
      focus: Operand = "a",
      inputsOnly = false;
    const solve = () => solveComplex(op, values, focus, exponent[0]);
    let state = solve(),
      scene = complexSketch(state);
    let plane: VectorPlane, frozen: VectorPlane | undefined;
    let timer: number | undefined;
    const plotNode = find(".complex-plot"),
      dial = find(".cx-dial");
    const modes = all(".cx-ops button"),
      picks = all(".v-pick button"),
      views = all(".v-law button");
    const editors = all(".cx-editors > section"),
      details = all(".cx-detail");
    const steps = all(".cx-proof li");
    const play = find(".cx-play");
    const prev = root.querySelector<HTMLButtonElement>(".cx-prev")!;
    const next = root.querySelector<HTMLButtonElement>(".cx-next")!;
    const labels = [
      "第一个复数的实部",
      "第一个复数的虚部",
      "第二个复数的实部",
      "第二个复数的虚部",
      "虚数单位的指数",
    ];
    all(".coeff").forEach((row, i) => {
      const input = row.querySelector<HTMLInputElement>("input[type=text]")!;
      if (i === 4) input.inputMode = "numeric";
      else write(row.querySelector("label i")!, i % 2 ? "虚" : "实");
      input.dataset.symbol = ["实₁", "虚₁", "实₂", "虚₂", "n"][i];
      input.setAttribute("aria-label", labels[i]);
      row
        .querySelector("input[type=range]")!
        .setAttribute("aria-label", labels[i] + "滑块");
      row
        .querySelector("button")
        ?.setAttribute("aria-label", labels[i] + "变号");
    });
    const plot = watchPlot(
      plotNode,
      (width) => {
        const height = plotNode.clientHeight || 210;
        if (frozen?.width !== width || frozen.height !== height)
          frozen = undefined;
        plane = frozen ?? vectorPlane(width, height, scene);
        return vectorGraph(scene, plane, focus, inputsOnly);
      },
      true,
    );

    function stop() {
      window.clearInterval(timer);
      timer = undefined;
      write(play, "连播");
      pressed(play, false);
    }

    function render() {
      state = solve();
      scene = complexSketch(state, inputsOnly);
      const info = complexReadout(state);
      modes.forEach((b, i) => pressed(b, complexOps[i] === op));
      views.forEach((b, i) => pressed(b, inputsOnly === (i === 1)));
      editors.forEach((editor, i) => {
        const hidden = (op === "power") !== (i === 1);
        editor.inert = hidden;
        editor.setAttribute("aria-hidden", String(hidden));
      });
      picks.forEach((btn, i) => {
        const item = i ? info.second : info.first;
        pressed(btn, focus === (i ? "b" : "a"));
        const label = btn.querySelector("b")!;
        write(label, item.brief);
        label.classList.toggle("v-long", item.brief.length >= 15);
        const pair = btn.querySelector("small")!;
        write(pair, item.pair);
        pair.classList.toggle("cx-long", item.pair.length >= 17);
        for (const [name, s] of Object.entries(item)) {
          if (name === "brief" || name === "pair") continue;
          write(details[i].querySelector('[data-part="' + name + '"]')!, s);
        }
      });
      for (const key of [
        "result",
        "summary",
        "expression",
        "answer",
        "point",
        "equality",
        "geometry",
        "powerValue",
        "powerRule",
      ] as const) {
        const node = find('[data-cx="' + key + '"]');
        if (key === "answer") writeAnswer(node, info[key]);
        else write(node, info[key]);
        if (key === "result")
          node.classList.toggle("cx-long", info.result.length > 24);
      }
      steps.forEach((el, i) => write(el, info.steps[i]));
      const residue = String(state.power.remainder);
      if (dial.dataset.residue !== residue) {
        dial.innerHTML = powerDiagram(state.power);
        dial.dataset.residue = residue;
      }
      prev.disabled = exponent[0] === 0;
      next.disabled = exponent[0] === maxExponent;
      if (next.disabled) stop();
      play.toggleAttribute("disabled", next.disabled);
      plot.render();
    }
    const setCoords = bindParameters(
      find(".cx-coords"),
      values,
      (i) => {
        if (i !== undefined) focus = i < 2 ? "a" : "b";
        render();
      },
      { ...coefficients, accepts: validInput },
    );
    const setN = bindParameters(
      find(".cx-power"),
      exponent,
      () => render(),
      exponentRules,
    );
    find(".cx-power").addEventListener("input", stop, true);
    find("#num-n").onfocus = stop;
    const cancel = bindVectorDrag(
      plotNode,
      () => ({ a: state.a, b: state.b, focus, plane }),
      (key, p, original) => {
        frozen = original;
        focus = key;
        setCoords([p.x, p.y], key === "a" ? 0 : 2);
      },
      (key) => {
        frozen = undefined;
        focus = key;
        render();
      },
    );
    picks.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          focus = i ? "b" : "a";
          render();
        }),
    );
    views.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          inputsOnly = i === 1;
          render();
        }),
    );
    modes.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          stop();
          inputsOnly = false;
          op = complexOps[i];
          render();
        }),
    );
    all(".cx-samples button").forEach(
      (btn, i) =>
        (btn.onclick = () => {
          stop();
          inputsOnly = false;
          focus = "a";
          const { a } = state;
          switch (i) {
            case 0:
              op = "subtract";
              setCoords([3, -2, 3, -2]);
              break;
            case 1:
              op = "conjugate";
              setCoords([0, 3, 2, 0]);
              break;
            case 2:
              op = "multiply";
              setCoords([a.x, a.y, a.x, -a.y]);
              break;
            case 3:
              op = "multiply";
              setCoords([a.x, a.y, 0, 1]);
              break;
            case 4:
              op = "divide";
              setCoords([a.x, a.y, 0, 0]);
              break;
            case 5:
              op = "divide";
              setCoords([3, 2, 1, -1]);
              break;
          }
        }),
    );
    function jump(n: number) {
      stop();
      setN([n]);
    }
    prev.onclick = () => jump(exponent[0] - 1);
    next.onclick = () => jump(exponent[0] + 1);
    find(".cx-year").onclick = () => jump(2027);
    play.onclick = () => {
      if (timer !== undefined) {
        stop();
        return;
      }
      if (exponent[0] === maxExponent) return;
      write(play, "暂停");
      pressed(play, true);
      timer = window.setInterval(() => setN([exponent[0] + 1]), 1100);
    };
    find(".reset").onclick = () => {
      stop();
      cancel();
      frozen = undefined;
      focus = "a";
      op = "add";
      inputsOnly = false;
      setN();
      setCoords();
    };
    stop();
    render();
    return () => {
      stop();
      cancel();
      plot.dispose();
    };
  },
};
