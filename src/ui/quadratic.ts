import type { Solution } from "../math/curve.ts";
import {
  quadraticReadings,
  rootName,
  type QuadraticReadings,
} from "../math/quadratic-exact.ts";
import {
  parameterInputs,
  parameterNote,
  bindParameters,
} from "./parameters.ts";

export type Coefficients = [number, number, number];
export const defaults = [1, -2, -3] as const;

export const rootValues = `<span class="root-title">零点</span> <span class="root-values"><span></span><span></span></span>`;
export function displayRoots(
  root: HTMLElement,
  solution: Solution & { exact?: QuadraticReadings },
  coefficients: Coefficients,
) {
  const { roots, delta } = solution;
  const readings = solution.exact ?? quadraticReadings(solution, coefficients);
  const [firstRoot, secondRoot] = root.querySelectorAll(".root-values > span");
  // Keep each root together when a pair needs two lines.
  firstRoot.textContent =
    roots === "all"
      ? "全体实数 ℝ"
      : !roots.length
        ? "∅（无实零点）"
        : readings.roots[0].short +
          (delta === 0 ? "（重根）" : roots.length === 2 ? "，" : "");
  secondRoot.textContent = readings.roots[1]?.short ?? "";
  return readings;
}

export function precisionPanel(inequality = false) {
  return `<section class="quad-precision">
    <h2>${inequality ? "精确零点与解集" : "精确零点"}</h2>
    <div class="readout quad-equations"><div></div><div></div></div>
    ${inequality ? '<p class="readout quad-indexed"></p>' : ""}
    <p class="hint">一个实零点记作 x₀，两个实零点按 x₁ &lt; x₂ 排列。≈ 后是近似值，最多显示 12 位有效数字。${inequality ? "判断端点能否取到，要用精确值。" : "自动视野下两轴刻度可能不同。"}</p>
  </section>`;
}

export function displayPrecision(
  root: HTMLElement,
  solution: Solution,
  { roots }: QuadraticReadings,
  indexedAnswer?: string,
) {
  const approximate = roots.some((r) => r.exact !== r.short);
  root.querySelector(".root-title")!.textContent = approximate
    ? "零点≈"
    : "零点";
  root.querySelectorAll(".quad-equations > div").forEach((row, i) => {
    const value = roots[i];
    if (!value) {
      row.textContent = i
        ? ""
        : solution.roots === "all"
          ? "函数恒为 0，每个实数都是零点。"
          : "图像与 x 轴没有交点，无实零点。";
      return;
    }
    // Break a surd at the operator or fraction bar, never inside a number.
    const terms = [
      rootName(roots.length, i) + " = ",
      ...value.exact.split(/(?=[+−]√|\/)/),
    ];
    if (value.exact !== value.decimal) terms.push(" ≈ " + value.decimal);
    row.replaceChildren(
      ...terms.map((term) => {
        const span = document.createElement("span");
        span.textContent = term;
        return span;
      }),
    );
  });
  if (indexedAnswer !== undefined)
    root.querySelector(".quad-indexed")!.textContent = "解集 " + indexedAnswer;
}

export function coefficientInputs(values: Coefficients) {
  return parameterInputs(values, "abc") + parameterNote;
}

export function bindCoefficients(
  root: HTMLElement,
  values: Coefficients,
  onChange: () => void,
) {
  return bindParameters(root, values, onChange);
}
