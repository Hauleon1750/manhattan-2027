import { slider } from "./controls.ts";

// Only static model metadata and numeric defaults are used in this markup.
export function parameterInputs(
  values: number[],
  symbols: string,
  names?: readonly string[],
) {
  return `<div class="coeffs">${values
    .map((n, i) => {
      const symbol = symbols[i];
      const name = names?.[i];
      const label = name ? `<span>${name}</span><i>${symbol}</i>` : symbol;
      const range = slider((name ?? "系数") + " " + symbol, n, -10, 10, 0.1);
      return `<div class="coeff"><label for="num-${symbol}">${label}</label>${range}<button aria-label="${symbol} 变号">±</button><input type="text" inputmode="decimal" autocomplete="off" id="num-${symbol}" maxlength="18" spellcheck="false" value="${n}"></div>`;
    })
    .join("")}</div>`;
}

export const parameterNote = `<div class="coeff-note"><div class="error" role="alert"></div>
<p class="hint">滑块默认范围为 −10 到 10。可输入 −100 到 100 的数，最多六位小数。点 ± 切换正负。</p></div>`;

export function bindParameters(
  root: HTMLElement,
  values: number[],
  onChange: () => void,
) {
  const defaults = values.slice();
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
  return function replace(next: readonly number[] = defaults) {
    next.forEach((n, i) => {
      setField(i, n);
      syncRange(i);
    });
    update();
  };
}
