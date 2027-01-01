import { slider } from "./controls.ts";

export interface ParameterRules {
  signed: boolean;
  range: (value: number, index?: number) => [min: number, max: number, step: number | "any"];
  parseSymbol?: (input: string, index: number) => number | null;
  fieldText?: (value: number, index: number) => string;
  accepts: (value: number, index?: number) => boolean;
  error: string;
}

export const coefficients: ParameterRules = {
  signed: true,
  range(n) {
    const extent = Math.max(10, Math.ceil(Math.abs(n)));
    return [-extent, extent, Number.isInteger(n * 10) ? 0.1 : 0.000001];
  },
  accepts: (n) => Math.abs(n) <= 100,
  error: "限 −100 到 100，最多六位小数。",
};

// Only static model metadata and numeric defaults are used in this markup.
export function parameterInputs(
  values: number[],
  symbols: string,
  names?: readonly string[],
  rules = coefficients,
) {
  return `<div class="coeffs">${values
    .map((n, i) => {
      const symbol = symbols[i];
      const name = names?.[i];
      const label = name ? `<span>${name}</span><i>${symbol}</i>` : symbol;
      const range = slider(
        (name ?? "系数") + " " + symbol,
        n,
        ...rules.range(n, i),
      );
      const sign = rules.signed
        ? `<button aria-label="${symbol} 变号">±</button>`
        : "";
      return `<div class="coeff"><label for="num-${symbol}">${label}</label>${range}${sign}<input type="text" inputmode="decimal" autocomplete="off" id="num-${symbol}" spellcheck="false" value="${n}"></div>`;
    })
    .join("")}</div>`;
}

export const parameterNote = `<div class="coeff-note"><div class="error" role="alert"></div>
<p class="hint">滑块默认范围为 −10 到 10。可输入 −100 到 100 的数，最多六位小数。点 ± 切换正负。</p></div>`;

// Keep the native track configuration fixed throughout a gesture. A
// symbolic starting value stays exact until the first actual input. Snap
// the live reading to tenths, but enable native keyboard steps on release.
export function bindDecimalSlider(range: HTMLInputElement, update: () => void) {
  let dragging = false;
  range.onpointerdown = (event) => {
    if (event.isPrimary && event.button === 0) dragging = true;
  };
  const finish = () => {
    if (
      dragging &&
      range.step === "any" &&
      Number.isInteger(range.valueAsNumber * 10)
    )
      range.step = "0.1";
    dragging = false;
  };
  // The native change event also covers releasing outside the input.
  range.onpointerup = range.onpointercancel = range.onchange = finish;
  range.oninput = () => {
    if (range.step === "any") {
      const tick = Math.round(range.valueAsNumber * 10) / 10;
      if (!dragging) range.step = "0.1";
      range.value = String(tick);
    }
    update();
  };
}

export function bindParameters(
  root: HTMLElement,
  values: number[],
  onChange: (changedIndex?: number) => void,
  rules = coefficients,
) {
  const defaults = values.slice();
  const fields = root.querySelectorAll<HTMLInputElement>("input[type=text]");
  const ranges = root.querySelectorAll<HTMLInputElement>("input[type=range]");

  function update(changedIndex?: number) {
    const invalid = Array.from(fields).filter(
      (t) => t.getAttribute("aria-invalid") === "true",
    );
    root.querySelector(".error")!.textContent = invalid.length
      ? invalid.map((t) => t.dataset.symbol ?? t.id.slice(-1)).join("、") +
        " 输入无效。" +
        rules.error +
        "图像保留上次有效值。"
      : "";
    onChange(changedIndex);
  }
  // Only a typed value or reset changes the scale. Never move the bounds
  // under the pointer during a drag, even after an input outside ±10.
  function syncRange(i: number) {
    const r = ranges[i];
    const [min, max, step] = rules.range(values[i], i);
    r.step = String(step);
    r.min = String(min);
    r.max = String(max);
    r.value = String(values[i]);
  }
  function setField(i: number, n: number) {
    fields[i].value = rules.fieldText?.(n, i) ?? String(n);
    fields[i].removeAttribute("aria-invalid");
    values[i] = n;
  }
  fields.forEach((field, i) => {
    field.oninput = () => {
      const s = field.value.trim().replace("−", "-").replace(",", ".");
      // Check the full edit. A native maxlength could turn a pasted fraction
      // or an extra decimal place into a different, valid value.
      const n =
        s.length > 24
          ? null
          : /^[+-]?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(s)
            ? Number(s)
            : (rules.parseSymbol?.(s, i) ?? null);
      const valid = n !== null && rules.accepts(n, i);
      field.setAttribute("aria-invalid", String(!valid));
      if (valid) {
        values[i] = n;
        syncRange(i);
      }
      update(valid ? i : undefined);
    };
    field.onkeydown = (e) => {
      if (e.key === "Enter") field.blur();
      if (e.key === "Escape") {
        setField(i, values[i]);
        update();
      }
    };
    const range = ranges[i];
    bindDecimalSlider(range, () => {
      // Skip an excluded tick (e.g. base 1) in the direction of travel.
      if (!rules.accepts(range.valueAsNumber, i)) {
        if (range.valueAsNumber > values[i]) range.stepUp();
        else range.stepDown();
        if (!rules.accepts(range.valueAsNumber, i))
          range.value = String(values[i]);
      }
      setField(i, range.valueAsNumber);
      update(i);
    });
    const sign = field.parentElement!.querySelector("button");
    if (sign)
      sign.onclick = () => {
        setField(i, -values[i]);
        ranges[i].value = String(values[i]);
        update(i);
      };
  });
  // A plot gesture can replace one coordinate pair without clearing an
  // unfinished edit elsewhere in the same set of parameters.
  return function replace(next: readonly number[] = defaults, start = 0) {
    next.forEach((n, offset) => {
      const i = start + offset;
      setField(i, n);
      syncRange(i);
    });
    update();
  };
}
