export type Mount = (root: HTMLElement) => void | (() => void);
export interface Model {
  id: string;
  title: string;
  topic: string;
  chapter: number;
  description: string;
  preview: () => string;
  mount: Mount;
}
export function watchPlot(node: HTMLElement, draw: (width: number) => string) {
  let previousWidth = -1;
  const render = () => {
    previousWidth = node.clientWidth;
    node.innerHTML = draw(Math.max(260, previousWidth));
  };
  const observer = new ResizeObserver(() => {
    if (node.clientWidth !== previousWidth) render();
  });
  observer.observe(node);
  render();
  return { render, dispose: () => observer.disconnect() };
}
export function slider(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
) {
  return `<input type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${value}">`;
}
export function segments(names: readonly string[], active: number) {
  return (
    '<div class="segments">' +
    names
      .map(
        (name, i) => `<button aria-pressed="${i === active}">${name}</button>`,
      )
      .join("") +
    "</div>"
  );
}
