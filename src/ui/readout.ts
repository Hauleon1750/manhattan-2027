// Preserve the literal text for selection and assistive technology. The
// optional break keeps the coefficient together when the power of ten wraps.
export function writeReadout(node: Element, value: string) {
  if (node.textContent === value) return;
  const parts = value.split(/(?=×10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹])/u);
  node.textContent = parts[0];
  for (let i = 1; i < parts.length; i++)
    node.append(document.createElement("wbr"), parts[i]);
}
