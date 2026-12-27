import { dotSketch } from "../draw/dot-product.ts";
import { vectorGraph, vectorPlane, type VectorPlane, type Handle } from "../draw/vectors.ts";
import { solveDot, type DotMode, type Onto } from "../math/dot-product.ts";
import { validInput } from "../math/vectors.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { bindParameters, coefficients } from "../ui/parameters.ts";
import { bindVectorDrag } from "../ui/vectors.ts";
import {
  angleChoices, coordStart, dotMarkup, polarRules, polarStart, samples,
} from "../ui/dot-product.ts";
import { dotReadout } from "./dot-lesson.ts";
import { numberText, pairText } from "./vector-lesson.ts";

function pressed(button: HTMLElement, active: boolean) {
  button.setAttribute("aria-pressed", String(active));
}
function write(el: Element, s: string) {
  if (el.textContent !== s) el.textContent = s;
}

export const dotProduct: Model = {
  id: "dot-product",
  title: "平面向量数量积、夹角与投影实验室",
  topic: "数量积",
  chapter: 5,
  section: "第三节",
  description: "拖动向量，比较两种数量积算法，观察负投影与垂足。",
  preview() {
    const scene = dotSketch(solveDot("coords", coordStart, "a"));
    return vectorGraph(scene, vectorPlane(242, 154, scene), "a", false, true);
  },
  mount(root) {
    root.innerHTML = dotMarkup;
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const all = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));
    const coords = coordStart.slice(), polar = polarStart.slice();
    let mode: DotMode = "coords", onto: Onto = "a", focus: Handle = "a";
    const solve = () => solveDot(mode, mode === "coords" ? coords : polar, onto);
    let state = solve(), scene = dotSketch(state);
    let plane: VectorPlane, frozen: VectorPlane | undefined;
    const plotNode = find(".vector-plot");
    const modes = all(".dot-mode button"), editors = all(".dot-editors > section");
    const directions = all(".v-law button"), picks = all(".v-pick button");
    const angles = all(".dot-angles button");
    const outputs = all("[data-dot]").map(el => ({
      el, key: el.dataset.dot as keyof ReturnType<typeof dotReadout>,
    }));
    const labels = ["向量 a 横分量", "向量 a 纵分量", "向量 b 横分量", "向量 b 纵分量",
      "向量 a 的模", "向量 b 的模", "夹角（度）"];
    const symbols = ["x₁", "y₁", "x₂", "y₂", "r", "s", "θ"];
    all(".coeff").forEach((row, i) => {
      const field = row.querySelector<HTMLInputElement>("input[type=text]")!;
      field.dataset.symbol = symbols[i];
      field.setAttribute("aria-label", labels[i]);
      write(row.querySelector("label i")!, symbols[i]);
      row.querySelector("input[type=range]")!.setAttribute("aria-label", labels[i] + "滑块");
      row.querySelector("button")?.setAttribute("aria-label", labels[i] + "变号");
    });

    const plot = watchPlot(plotNode, width => {
      const cap = Number.parseFloat(getComputedStyle(plotNode).maxHeight) || Infinity;
      const height = Math.min(cap, Math.max(210, Math.min(370, width * 0.72)));
      if (frozen?.width !== width || frozen.height !== height) frozen = undefined;
      plane = frozen ?? vectorPlane(width, height, scene);
      return vectorGraph(scene, plane, focus, false);
    });

    function render() {
      state = solve();
      scene = dotSketch(state);
      const readout = dotReadout(state);
      outputs.forEach(({ el, key }) => write(el, readout[key]));
      modes.forEach((btn, i) => {
        const active = mode === (i ? "polar" : "coords");
        pressed(btn, active);
        editors[i].inert = !active;
        editors[i].setAttribute("aria-hidden", String(!active));
      });
      angles.forEach((btn, i) => pressed(btn, polar[2] === angleChoices[i]));
      directions.forEach((btn, i) => pressed(btn, onto === (i ? "b" : "a")));
      picks.forEach((btn, i) => {
        const key = i ? "b" : "a";
        pressed(btn, focus === key);
        const pair = pairText(state[key], true);
        const label = btn.querySelector("b")!;
        label.classList.toggle("v-long", pair.length >= 17);
        write(label, pair);
        write(btn.querySelector("small")!, "模 " + numberText(i ? state.lengthB : state.lengthA, true));
      });
      plot.render();
    }
    const setCoords = bindParameters(find(".dot-coords"), coords, index => {
      if (index !== undefined) focus = index < 2 ? "a" : "b";
      render();
    }, { ...coefficients, accepts: validInput });
    const setPolar = bindParameters(find(".dot-polar"), polar, index => {
      if (index !== undefined) focus = index === 0 ? "a" : "b";
      render();
    }, polarRules);

    modes.forEach((btn, i) => btn.onclick = () => {
      mode = i ? "polar" : "coords";
      render();
    });
    angles.forEach((btn, i) => btn.onclick = () => setPolar([angleChoices[i]], 2));
    directions.forEach((btn, i) => btn.onclick = () => {
      onto = i ? "b" : "a";
      render();
    });
    picks.forEach((btn, i) => btn.onclick = () => {
      focus = i ? "b" : "a";
      render();
    });
    all(".dot-examples button").forEach((btn, i) => btn.onclick = () => {
      mode = "coords";
      focus = "a";
      setCoords(samples[i].coords);
    });

    const cancel = bindVectorDrag(
      plotNode,
      () => ({ a: state.a, b: state.b, focus, plane }),
      (key, p, original) => {
        frozen = original;
        focus = key;
        const start = key === "a" ? 0 : 2;
        // Only enter the six-decimal coordinate grid on an actual move.
        // An unmoved coordinate can still come from a trigonometric value.
        if (mode === "polar") {
          const { a, b } = state;
          mode = "coords";
          setCoords([a.x, a.y, b.x, b.y].map(n => +n.toFixed(6)));
        }
        setCoords([+p.x.toFixed(6), +p.y.toFixed(6)], start);
      },
      key => {
        frozen = undefined;
        focus = key;
        render();
      },
    );
    find(".reset").onclick = () => {
      cancel();
      frozen = undefined;
      mode = "coords";
      focus = onto = "a";
      setCoords();
      setPolar();
    };
    render();
    return () => {
      cancel();
      plot.dispose();
    };
  },
};
