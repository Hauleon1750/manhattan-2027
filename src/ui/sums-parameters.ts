import { methodInfo } from "../lessons/sums.ts";
import { fractionText, parseTerm, type Fraction } from "../math/sequences.ts";
import { study, sumLimit, type Method, type Study } from "../math/sums.ts";
import { bindParameters } from "./parameters.ts";

export function sumEditor(root: HTMLElement, onChange: (s: Study) => void) {
  const fields = Array.from(
    root.querySelectorAll<HTMLInputElement>("input[type=text]"),
  );
  const sliders = Array.from(
    root.querySelectorAll<HTMLInputElement>("input[type=range]"),
  );
  const values = [1, 2, 4];
  let method: Method = "shift";
  let exact: Fraction[] = [parseTerm("1")!, parseTerm("2")!];
  fields.forEach((field, i) => {
    field.id = ["sum-x", "sum-y", "sum-n"][i];
    field.parentElement!.querySelector("label")!.htmlFor = field.id;
    field.maxLength = i === 2 ? 3 : 18;
    field.inputMode = i === 2 ? "numeric" : "text";
  });
  const replace = bindParameters(
    root,
    values,
    () => {
      for (let i = 0; i < 2; i++) {
        fields[i].classList.toggle("sum-wide", fields[i].value.length > 16);
        const parsed = parseTerm(fields[i].value);
        if (parsed) exact[i] = parsed;
      }
      onChange(study(method, exact[0], exact[1], values[2]));
    },
    {
      signed: true,
      range(value, i) {
        if (i === 2) return [1, sumLimit, 1];
        const limit = Math.max(10, Math.ceil(Math.abs(value)));
        return [-limit, limit, Number.isInteger(value * 10) ? 0.1 : "any"];
      },
      accepts: (v, i) =>
        i === 2
          ? Number.isInteger(v) && v >= 1 && v <= sumLimit
          : Number.isFinite(v) && Math.abs(v) <= 100,
      parseSymbol: (s, i) => (i === 2 ? null : (parseTerm(s)?.value ?? null)),
      fieldText(value, i) {
        // Keep an exact fraction when changing its sign or undoing an edit.
        // A real slider move deliberately goes back to decimal ticks.
        if (i < 2 && Math.abs(exact[i].value) === Math.abs(value))
          return (
            (value < 0 ? "-" : "") + fractionText(exact[i]).replace("−", "")
          );
        return String(value);
      },
      error:
        "参数限 ±100，最多六位小数或正分母不超过一百万的分数。n 为 1 至 " +
        sumLimit +
        " 的整数。",
    },
  );
  return (id: Method, [a, b, n]: readonly [string, string, number]) => {
    method = id;
    const g = methodInfo[id];
    fields.forEach((field, i) => {
      const symbol = (g.symbols + "n")[i];
      const name = i === 2 ? "项数" : g.names[i];
      const row = field.parentElement!;
      row.querySelector("label span")!.textContent = name;
      row.querySelector("label i")!.textContent = symbol;
      field.dataset.symbol = symbol;
      const label = name + " " + symbol;
      field.setAttribute("aria-label", label);
      sliders[i].setAttribute("aria-label", label + "滑块");
      row.querySelector("button")?.setAttribute("aria-label", label + "变号");
    });
    exact = [parseTerm(a)!, parseTerm(b)!];
    replace([exact[0].value, exact[1].value, n]);
  };
}
