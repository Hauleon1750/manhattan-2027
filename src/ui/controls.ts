export type Mount = (root: HTMLElement) => void | (() => void);
export interface Model {
  id: string;
  title: string;
  chapter: number;
  description: string;
  preview: () => string;
  mount: Mount;
}
export function watchPlot(node: HTMLElement, draw: (width: number) => string) {
  const render = () => {
    node.innerHTML = draw(Math.max(260, Math.floor(node.clientWidth)));
  };
  const observer = new ResizeObserver(render);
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
