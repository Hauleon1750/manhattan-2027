// Some keyboards resize the layout viewport, others only the visual one.
// Reposition a covered editor after a resize, never on input or touchmove.
export function keepEditorVisible(root: HTMLElement, nav: HTMLElement) {
  const viewport = window.visualViewport;
  let frame = 0;
  let width = innerWidth;
  let layoutHeight = innerHeight;
  let visibleHeight = viewport?.height ?? innerHeight;

  function adjust(canMove: boolean) {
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
    if (!editing || zoomed || !canMove) return;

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
    // A rotation changes the layout width. Do not treat it as a keyboard
    // opening or run the same adjustment twice for a visualViewport echo.
    const nextHeight = viewport?.height ?? innerHeight;
    const sameWidth = width === innerWidth;
    if (
      sameWidth &&
      layoutHeight === innerHeight &&
      visibleHeight === nextHeight
    )
      return;
    width = innerWidth;
    layoutHeight = innerHeight;
    visibleHeight = nextHeight;
    const field = document.activeElement;
    const y = window.scrollY;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() =>
      adjust(
        sameWidth && field === document.activeElement && y === window.scrollY,
      ),
    );
  }
  window.addEventListener("resize", resize);
  viewport?.addEventListener("resize", resize);
  root.addEventListener("focusout", () =>
    root.removeAttribute("data-short-view"),
  );
}
