import { fmt, type Solution } from "../math/curve.ts";
import {
  parameterInputs,
  parameterNote,
  bindParameters,
} from "./parameters.ts";

export type Coefficients = [number, number, number];
export const defaults = [1, -2, -3] as const;

export const rootValues = `<span>零点</span> <span class="root-values"><span></span><span></span></span>`;
export function displayRoots(root: HTMLElement, { roots, delta }: Solution) {
  const [firstRoot, secondRoot] = root.querySelectorAll(".root-values > span");
  // Keep each root together when a pair needs two lines.
  firstRoot.textContent =
    roots === "all"
      ? "全体实数 ℝ"
      : !roots.length
        ? "∅（无实零点）"
        : fmt(roots[0]) +
          (delta === 0 ? "（重根）" : roots.length === 2 ? "，" : "");
  secondRoot.textContent =
    roots !== "all" && roots.length === 2 ? fmt(roots[1]) : "";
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
