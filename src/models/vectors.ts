import {
  vectorGraph,
  vectorScene,
  vectorPlane,
  type VectorPlane,
  type Handle,
  type Law,
} from "../draw/vectors.ts";
import {
  combination,
  measure,
  solveVectors,
  validInput,
  type Fraction,
  type VectorMode,
  type Vec,
} from "../math/vectors.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { bindParameters, coefficients } from "../ui/parameters.ts";
import {
  bindVectorDrag,
  defaults,
  operations,
  vectorMarkup,
} from "../ui/vectors.ts";
import {
  describeBasis,
  describeRelation,
  directionText,
  fractionText,
  numberText,
  pairText,
  productText,
  roundedPair,
  signedComponents,
  steps,
} from "./vector-lesson.ts";

const formulas: Record<VectorMode, string[]> = {
  add: ["c = ", "a", " + ", "b"],
  subtract: ["c = ", "a", " − ", "b"],
  scale: ["c = ", "λa", "", ""],
  unit: ["c = ", "a / |a|", "", ""],
  translate: ["c = ", "a", "", ""],
  combine: ["c = ", "λa", " + ", "μb"],
  decompose: ["目标 c", "", "", ""],
};
const rules = { ...coefficients, accepts: validInput };
function shortCoefficient(q: Fraction) {
  const exact = fractionText(q);
  return exact.length <= 9 ? " = " + exact : " ≈ " + numberText(q.value, true);
}
const brief = (p: Vec) =>
  "模 " + numberText(measure(p).norm, true) + " · " + directionText(p, true);
const set = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};
function pressed(el: Element, active: boolean) {
  el.setAttribute("aria-pressed", String(active));
}
// Allow a break directly after the fraction bar without splitting digits.
function coefficient(el: Element, text: string) {
  const split = text.includes("/") ? text.indexOf("/") + 1 : text.length;
  set(el.firstElementChild!, text.slice(0, split));
  set(el.lastElementChild!, text.slice(split));
}

export const vectors: Model = {
  id: "vectors",
  title: "平面向量基础与线性运算实验室",
  topic: "平面向量",
  chapter: 5,
  description: "拖动向量端点，用两种法则作图，探索共线与基底。",
  preview() {
    const scene = vectorScene(solveVectors("add", defaults), "parallel");
    return vectorGraph(scene, vectorPlane(242, 154, scene), "a", false, true);
  },
  mount(root) {
    root.innerHTML = vectorMarkup;
    const find = <T extends HTMLElement = HTMLElement>(s: string) =>
      root.querySelector<T>(s)!;
    const all = <T extends HTMLElement = HTMLElement>(s: string) =>
      Array.from(root.querySelectorAll<T>(s));
    const coords = defaults.slice(0, 4),
      factors = defaults.slice(4, 6),
      goal = defaults.slice(6);
    let mode: VectorMode = "add",
      law: Law = "triangle",
      focus: Handle = "a";
    const solve = () => solveVectors(mode, [...coords, ...factors, ...goal]);
    let state = solve();
    let scene = vectorScene(state, law),
      plane: VectorPlane,
      frozen: VectorPlane | undefined;
    const plotNode = find(".vector-plot");
    const buttons = all(".v-ops button"),
      laws = all<HTMLButtonElement>(".v-law button"),
      picks = all(".v-pick button");
    const formula = all(".v-result p:first-child > *");
    const terms = all(".v-term"),
      details = all(".v-detail");
    const proof = all(".v-proof li");
    const combine = find(".v-factors .v-heading button"),
      decompose = find(".v-target .v-heading button");
    const labels = [
      "向量 a 横分量",
      "向量 a 纵分量",
      "向量 b 横分量",
      "向量 b 纵分量",
      "系数 λ",
      "系数 μ",
      "目标横分量 s",
      "目标纵分量 t",
    ];
    const symbols = ["x₁", "y₁", "x₂", "y₂", "λ", "μ", "s", "t"];
    all(".coeff").forEach((row, i) => {
      const input = row.querySelector<HTMLInputElement>('input[type="text"]')!;
      const label = row.querySelector("label i");
      if (label) set(label, symbols[i]);
      input.dataset.symbol = symbols[i];
      input.setAttribute("aria-label", labels[i]);
      row
        .querySelector("input[type=range]")!
        .setAttribute("aria-label", labels[i] + "滑块");
      row
        .querySelector("button")!
        .setAttribute("aria-label", labels[i] + "变号");
    });
    const plot = watchPlot(plotNode, (width) => {
      const available =
        Number.parseFloat(getComputedStyle(plotNode).maxHeight) || Infinity;
      const height = Math.min(
        available,
        Math.max(210, Math.min(370, width * 0.72)),
      );
      if (frozen?.width !== width || frozen.height !== height)
        frozen = undefined;
      plane = frozen ?? vectorPlane(width, height, scene);
      return vectorGraph(scene, plane, focus, true);
    });

    function render() {
      state = solve();
      const { a, b, c, rel, basis, lambda, mu } = state;
      scene = vectorScene(state, law);
      buttons.forEach((btn, i) => pressed(btn, mode === operations[i]));
      pressed(combine, mode === "combine");
      pressed(decompose, mode === "decompose");
      laws.forEach((btn, i) => {
        btn.disabled =
          ["scale", "unit", "translate"].includes(mode) ||
          (mode === "decompose" && (basis.kind !== "unique" || scene.limited));
        pressed(btn, !btn.disabled && law === (i ? "parallel" : "triangle"));
      });
      picks.forEach((btn, i) => {
        const p = i ? b : a;
        pressed(btn, focus === (i ? "b" : "a"));
        const label = btn.querySelector("b")!;
        const coordinates = pairText(p, true);
        label.classList.toggle("v-long", coordinates.length >= 17);
        set(label, coordinates);
        set(btn.querySelector("small")!, brief(p));
      });
      const expression = c ? formulas[mode] : ["", "|a|", " = 0", ""];
      expression.forEach((s, i) => set(formula[i], s));
      const rounded =
        c &&
        ("units" in state
          ? roundedPair(c, state.units.c, true)
          : [c.x, c.y].some((x) => numberText(x, true) !== numberText(x)));
      set(
        formula[4],
        c ? (rounded ? " ≈ " : " = ") + pairText(c, true) : " · 无法单位化",
      );
      const description = () => {
        if (!c) return "零向量没有确定的方向";
        if (mode === "decompose")
          return basis.kind === "unique"
            ? "λ" +
                shortCoefficient(basis.lambda) +
                " · μ" +
                shortCoefficient(basis.mu)
            : basis.kind === "none"
              ? "无解 · 无法表示目标"
              : "无穷多解 · 系数不唯一";
        if (mode === "translate")
          return "起点 P → 终点 Q " + pairText(state.destination, true);
        if (mode === "scale")
          return "λ = " + numberText(lambda) + " · " + brief(c);
        if (mode === "combine")
          return "λ = " + numberText(lambda) + " · μ = " + numberText(mu);
        return brief(c);
      };
      set(find(".v-brief"), description());
      set(find(".v-det"), "D = x₁y₂ − y₁x₂ = " + productText(rel.det));
      set(find(".v-condition"), describeRelation(state));
      const combined = combination(a, b, lambda, mu);
      (["first", "second", "c"] as const).forEach((key, i) => {
        const p = combined[key];
        const rounded = roundedPair(p, combined.units[key]);
        set(
          terms[i],
          ["λa", "μb", "λa + μb"][i] + (rounded ? " ≈ " : " = ") + pairText(p),
        );
      });
      set(find(".v-count"), describeBasis(state));
      coefficient(
        find(".v-lambda"),
        basis.kind !== "none"
          ? (basis.kind === "many" ? "例如 λ = " : "λ = ") +
              fractionText(basis.lambda)
          : "D = 0，不能除以 D。",
      );
      coefficient(
        find(".v-mu"),
        basis.kind !== "none"
          ? "μ = " + fractionText(basis.mu)
          : rel.kind === "bothZero"
            ? "目标 c 不为零。"
            : "目标 c 偏离了两向量所在的直线。",
      );
      set(
        find(".v-explain"),
        scene.limited
          ? "分解项远大于目标，图中只画 a、b 与目标 c。"
          : mode === "decompose"
            ? "图中的 c 表示输入的目标向量。"
            : "选“求分解系数”，在图中查看目标 c。",
      );
      steps(state, law).forEach((s, i) => set(proof[i], s));
      [a, b, c].forEach((p, i) => {
        const row = details[i];
        set(row.querySelector("b")!, p ? pairText(p) : "无法单位化");
        set(
          row.querySelector("span")!,
          p
            ? "模 " + numberText(measure(p).norm) + " · " + directionText(p)
            : "—",
        );
        set(row.querySelector("small")!, p ? signedComponents(p) : "—");
      });
      plot.render();
    }
    const replaceCoords = bindParameters(
      find(".v-coords"),
      coords,
      (i) => {
        if (i !== undefined) focus = i < 2 ? "a" : "b";
        render();
      },
      rules,
    );
    const replaceFactors = bindParameters(
      find(".v-factors"),
      factors,
      (i) => {
        if (i !== undefined)
          mode = i === 0 && mode !== "combine" ? "scale" : "combine";
        render();
      },
      rules,
    );
    const replaceGoal = bindParameters(
      find(".v-target"),
      goal,
      (i) => {
        if (i !== undefined) mode = "decompose";
        render();
      },
      rules,
    );
    buttons.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          mode = operations[i];
          render();
        }),
    );
    picks.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          focus = i ? "b" : "a";
          render();
        }),
    );
    laws.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          law = i ? "parallel" : "triangle";
          render();
        }),
    );
    combine.onclick = () => {
      mode = "combine";
      render();
    };
    decompose.onclick = () => {
      mode = "decompose";
      render();
    };
    all(".v-samples button").forEach(
      (btn, i) =>
        (btn.onclick = () => {
          const { a } = state;
          focus = i < 2 ? "b" : "a";
          if (i === 0) replaceCoords([a.x, a.y], 2);
          if (i === 1) replaceCoords([-a.x, -a.y], 2);
          if (i === 2) replaceCoords([0, 0]);
          if (i === 3) replaceCoords([2, -1, -6, 3]);
        }),
    );
    const cancel = bindVectorDrag(
      plotNode,
      () => ({ a: state.a, b: state.b, focus, plane }),
      (key, p, original) => {
        frozen = original;
        focus = key;
        replaceCoords([p.x, p.y], key === "a" ? 0 : 2);
      },
      (key) => {
        frozen = undefined;
        focus = key;
        render();
      },
    );
    find(".reset").onclick = () => {
      cancel();
      frozen = undefined;
      mode = "add";
      focus = "a";
      law = "triangle";
      replaceCoords();
      replaceFactors();
      replaceGoal();
    };
    render();
    return () => {
      cancel();
      plot.dispose();
    };
  },
};
