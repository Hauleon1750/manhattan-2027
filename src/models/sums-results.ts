import { methodInfo } from "../lessons/sums.ts";
import { fractionText } from "../math/sequences.ts";
import { isOne, type Study } from "../math/sums.ts";
import { indexLabel, readValue } from "./sequences-lesson.ts";
import type { Proof } from "./sums-steps.ts";

export function closedForm(s: Study) {
  if (!s.valid) return "原式在第 " + s.badIndex + " 项无定义，不能使用化简式。";
  const { y } = s;
  switch (s.method) {
    case "group":
      return (
        "Sₖ = pk(k + 1)/2" +
        (!y.num ? "" : isOne(y) ? " + k" : " + q(1 − qᵏ)/(1 − q)")
      );
    case "telescope":
      return "Sₖ = c/(1 + b) − c/(k + 1 + b)";
    case "shift":
      return !y.num
        ? "Sₖ = c"
        : isOne(y)
          ? "Sₖ = ck(k + 1)/2"
          : "Sₖ = [c(1 − qᵏ)/(1 − q) − ckqᵏ]/(1 − q)";
    case "reverse":
      return "Sₖ = k[2c + (k − 1)d]/2";
    case "add":
      return "aₖ = c + pk(k − 1)/2 + k − 1";
    case "multiply":
      return s.n === 1 ? "a₁ = c" : "aₖ = c(k + b)/(1 + b)";
    case "construct":
      return !y.num
        ? "a₁ = c，k ≥ 2 时 aₖ = 2"
        : isOne(y)
          ? "aₖ = c + 2(k − 1)"
          : "aₖ = h + (c − h)qᵏ⁻¹，h = 2/(1 − q)";
    case "recover":
      return !y.num ? "aₖ = p(2k − 1)" : "a₁ = p + c，k ≥ 2 时 aₖ = p(2k − 1)";
  }
}

export function selectedValues(s: Study, k: number) {
  if (!s.valid) k = s.badIndex;
  const name = s.goal === "sum" ? "S" : "a";
  const symbol = name + indexLabel(s.n);
  const row = s.rows[k - 1];
  return {
    selectedName: "当前项 a" + indexLabel(k),
    goalName: "所求 " + symbol,
    selected: row ? readValue(row.term) : "无定义",
    answer: s.valid ? readValue(s.answer) : "无定义",
    exactTerm: row
      ? "a" + indexLabel(k) + " = " + fractionText(row.term)
      : "a" + indexLabel(k) + " 在原式中无定义。",
    exactSum: row ? "S" + indexLabel(k) + " = " + fractionText(row.sum) : "",
    exactClosed: row
      ? "公式复算 " + name + indexLabel(k) + " = " + fractionText(row.closed)
      : "",
    exactAnswer: s.valid
      ? "所求 " + symbol + " = " + fractionText(s.answer)
      : "",
  };
}

// All terms and all columns remain reachable independently of chart size.
// Build the complete solution only on demand to keep slider updates light.
export function documentProof(
  root: HTMLElement,
  s: Study,
  p: Proof,
  choose: (i: number) => void,
) {
  const g = methodInfo[s.method];
  const append = <T extends keyof HTMLElementTagNameMap>(
    parent: HTMLElement,
    name: T,
    content = "",
  ) => {
    const el = document.createElement(name);
    el.textContent = content;
    parent.append(el);
    return el;
  };
  root.replaceChildren();
  append(root, "h3", g.name);
  append(root, "p", g.formula);
  append(
    root,
    "p",
    g.symbols[0] +
      " = " +
      fractionText(s.x) +
      "，" +
      g.symbols[1] +
      " = " +
      fractionText(s.y) +
      "，n = " +
      s.n,
  );
  append(root, "p", g.note);
  append(root, "p", "点任一步的标题回到图板。");
  const list = append(root, "ol");
  p.steps.forEach((step, i) => {
    const li = append(list, "li");
    const button = append(li, "button", step.title);
    button.onclick = () => choose(i);
    append(li, "p", step.equation).className = "sum-doc-line";
    append(li, "p", step.detail);
  });
  if (s.valid) {
    append(root, "h3", "全部列对照");
    const table = append(root, "table"),
      head = append(append(table, "thead"), "tr");
    for (const title of ["列", ...p.labels])
      append(head, "th", title).scope = "col";
    const body = append(table, "tbody");
    p.columns.forEach((col, i) => {
      const tr = append(body, "tr");
      append(tr, "th", String(i + 1)).scope = "row";
      for (const cell of col) append(tr, "td", cell || "—");
    });
    append(root, "p", closedForm(s));
    append(root, "p", selectedValues(s, s.n).exactAnswer).className =
      "sum-doc-line";
  }
  append(root, "h3", "易错点");
  append(root, "p", g.trap);
}
