export type Mount = (
  root: HTMLElement,
  example?: string,
) => void | (() => void);
export interface Model {
  id: string;
  title: string;
  topic: string;
  chapter: number;
  section?: string;
  description: string;
  preview: () => string;
  mount: Mount;
}
export function watchPlot(
  node: HTMLElement,
  draw: (width: number) => string,
  fixedFrame = false,
  commit?: (host: HTMLElement, markup: string) => void,
  firstFrame: "auto" | "manual" = "auto",
) {
  let previousWidth = -1;
  let previousHeight = -1;
  let resizeFrame = 0;
  const render = () => {
    cancelAnimationFrame(resizeFrame);
    previousWidth = node.clientWidth;
    // Only opt in when CSS sizes the frame independently of the SVG.
    if (fixedFrame) previousHeight = node.clientHeight;
    const markup = draw(Math.max(260, previousWidth));
    if (commit) commit(node, markup);
    else node.innerHTML = markup;
  };
  const observer = new ResizeObserver(() => {
    // Replacing an SVG can change the observed height. Keep that write
    // outside the resize notification cycle, even with two plots on screen.
    if (
      node.clientWidth !== previousWidth ||
      (fixedFrame && node.clientHeight !== previousHeight)
    ) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(render);
    }
  });
  observer.observe(node);
  // A model that selects its preset synchronously can provide the first
  // frame itself, so the user never pays for an unused default drawing.
  if (firstFrame === "auto") render();
  return {
    render,
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(resizeFrame);
    },
  };
}
export function slider(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number | "any",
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
