import { fmt, type Solution } from "../math/curve.ts";
import { slider } from "./controls.ts";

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
  return `<div class="coeffs">${values
    .map((n, i) => {
      const name = "abc"[i];
      return `<div class="coeff"><label for="num-${name}">${name}</label>${slider("系数 " + name, n, -10, 10, 0.1)}<button aria-label="${name} 变号">±</button><input type="text" inputmode="decimal" autocomplete="off" id="num-${name}" maxlength="18" spellcheck="false" value="${n}"></div>`;
    })
    .join("")}</div>
<div class="coeff-note"><div class="error" role="alert"></div>
<p class="hint">滑块默认范围为 −10 到 10。可输入 −100 到 100 的数，最多六位小数。点 ± 切换正负。</p></div>`;
}

export function bindCoefficients(
  root: HTMLElement,
  values: Coefficients,
  onChange: () => void,
) {
  const fields = root.querySelectorAll<HTMLInputElement>("input[type=text]");
  const ranges = root.querySelectorAll<HTMLInputElement>("input[type=range]");

  function update() {
    const invalid = Array.from(fields).filter(
      (t) => t.getAttribute("aria-invalid") === "true",
    );
    root.querySelector(".error")!.textContent = invalid.length
      ? invalid.map((t) => t.id.slice(-1)).join("、") +
        " 输入无效。限 −100 到 100，最多六位小数。图像保留上次有效值。"
      : "";
    onChange();
  }
  // Only a typed value or reset changes the scale. Never move the bounds
  // under the pointer during a drag, even after an input outside ±10.
  function syncRange(i: number) {
    const r = ranges[i];
    const extent = Math.max(10, Math.ceil(Math.abs(values[i])));
    r.step = Number.isInteger(values[i] * 10) ? "0.1" : "0.000001";
    r.min = String(-extent);
    r.max = String(extent);
    r.value = String(values[i]);
  }
  function setField(i: number, n: number) {
    fields[i].value = String(n);
    fields[i].removeAttribute("aria-invalid");
    values[i] = n;
  }
  fields.forEach((field, i) => {
    field.oninput = () => {
      const s = field.value.trim().replace("−", "-").replace(",", ".");
      const valid =
        /^[+-]?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(s) &&
        Math.abs(Number(s)) <= 100;
      field.setAttribute("aria-invalid", String(!valid));
      if (valid) {
        values[i] = Number(s);
        syncRange(i);
      }
      update();
    };
    field.onkeydown = (e) => {
      if (e.key === "Enter") field.blur();
      if (e.key === "Escape") {
        setField(i, values[i]);
        update();
      }
    };
    ranges[i].oninput = () => {
      setField(i, Number(ranges[i].value));
      update();
    };
    (field.previousElementSibling as HTMLButtonElement).onclick = () => {
      setField(i, -values[i]);
      ranges[i].value = String(values[i]);
      update();
    };
  });
  return function reset() {
    defaults.forEach((n, i) => {
      setField(i, n);
      syncRange(i);
    });
    update();
  };
}
