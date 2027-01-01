// Some keyboards resize the layout viewport, others only the visual one.
// Reposition a covered editor after a resize, never on input or touchmove.
export function keepEditorVisible(root: HTMLElement, nav: HTMLElement) {
  const viewport = window.visualViewport;
  let frame = 0;

  function adjust() {
    const field = document.activeElement;
    const editing =
      field instanceof HTMLInputElement &&
      (field.type === "text" || field.type === "search") &&
      root.contains(field);
    const zoomed = viewport && viewport.scale !== 1;
    const height = viewport?.height ?? innerHeight;
    root.toggleAttribute(
      "data-short-view",
      !!editing && !zoomed && height < innerHeight * 0.8,
    );
    if (!editing || zoomed) return;

    const box = field.getBoundingClientRect();
    let top = viewport?.offsetTop ?? 0;
    let bottom = top + height;
    if (getComputedStyle(nav).position === "fixed") {
      bottom = Math.min(bottom, nav.getBoundingClientRect().top);
    }
    const board = root.querySelector(".experiment .board");
    if (
      board &&
      !board.contains(field) &&
      getComputedStyle(board).position === "sticky"
    ) {
      const figure = board.getBoundingClientRect();
      if (figure.left < box.right && figure.right > box.left)
        top = Math.max(top, figure.bottom);
    }
    if (box.top < top || box.bottom > bottom) {
      const shift = (box.top + box.bottom - top - bottom) / 2;
      window.scrollBy(0, shift);
    }
  }

  function resize() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(adjust);
  }
  window.addEventListener("resize", resize);
  viewport?.addEventListener("resize", resize);
  root.addEventListener("focusout", () =>
    root.removeAttribute("data-short-view"),
  );
}
