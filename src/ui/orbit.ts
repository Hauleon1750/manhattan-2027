import { camera3, type Camera3, type View3 } from "../math/space.ts";
type Position = { x: number; y: number };
export interface OrbitHooks {
  // Return a move handler to drag a world-space object instead of orbiting.
  startDrag?: (
    event: PointerEvent,
  ) => ((event: PointerEvent) => void) | undefined;
  endDrag?: () => void;
  change?: () => void;
}
const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(x, max));
const pos = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
const gap = (points: Map<number, Position>) => {
  const [a, b] = points.values();
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
};

// Pointer capture lives on the stable plot, never on the replaced SVG.
// Ordinary scrolling outside that plot and ordinary mouse wheels are left alone.
export function bindOrbit3(
  node: HTMLElement,
  camera: Camera3,
  render: () => void,
  hooks: OrbitHooks = {},
) {
  const pointers = new Map<number, Position>();
  const original = node.style.touchAction;
  node.style.touchAction = "none";
  let drag: ReturnType<NonNullable<OrbitHooks["startDrag"]>>;
  let pending = 0,
    initialGap = 0,
    initialZoom = 1;
  function draw() {
    pending = 0;
    render();
  }
  function schedule() {
    hooks.change?.();
    if (!pending) pending = requestAnimationFrame(draw);
  }
  function rotate(dx: number, dy: number) {
    camera.yaw -= dx;
    camera.pitch = clamp(camera.pitch + dy, -Math.PI / 2, Math.PI / 2);
  }
  function zoom(scale: number) {
    camera.zoom = clamp(scale, 0.45, 3);
  }
  function clearDrag() {
    if (drag) hooks.endDrag?.();
    drag = undefined;
  }
  function down(e: PointerEvent) {
    if (pointers.size >= 2 || e.button !== 0) return;
    pointers.set(e.pointerId, pos(e));
    node.setPointerCapture(e.pointerId);
    if (pointers.size === 1) drag = hooks.startDrag?.(e);
    else {
      clearDrag();
      initialGap = gap(pointers);
      initialZoom = camera.zoom;
    }
  }
  function move(e: PointerEvent) {
    const start = pointers.get(e.pointerId);
    if (!start || (start.x === e.clientX && start.y === e.clientY)) return;
    pointers.set(e.pointerId, pos(e));
    if (pointers.size === 2) zoom((initialZoom * gap(pointers)) / initialGap);
    else if (drag) drag(e);
    else {
      const k =
        Math.PI / Math.max(120, Math.min(node.clientWidth, node.clientHeight));
      rotate((e.clientX - start.x) * k, (e.clientY - start.y) * k);
    }
    schedule();
  }
  function finish(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    if (e.type === "pointerup") move(e);
    pointers.delete(e.pointerId);
    clearDrag();
    if (pending) {
      cancelAnimationFrame(pending);
      draw();
    }
  }
  function cancel() {
    clearDrag();
    for (const id of pointers.keys())
      if (node.hasPointerCapture(id)) node.releasePointerCapture(id);
    pointers.clear();
    cancelAnimationFrame(pending);
    pending = 0;
  }
  function preset(view: View3) {
    cancel();
    Object.assign(camera, camera3(view, camera.perspective));
    schedule();
  }
  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "ArrowLeft":
        rotate(-Math.PI / 24, 0);
        break;
      case "ArrowRight":
        rotate(Math.PI / 24, 0);
        break;
      case "ArrowUp":
        rotate(0, -Math.PI / 24);
        break;
      case "ArrowDown":
        rotate(0, Math.PI / 24);
        break;
      case "+":
      case "=":
        zoom(camera.zoom * 1.15);
        break;
      case "-":
        zoom(camera.zoom / 1.15);
        break;
      case "Home":
        preset("home");
        break;
      default:
        return;
    }
    e.preventDefault();
    schedule();
  }
  function touch(e: TouchEvent) {
    if (e.cancelable && pointers.size) e.preventDefault();
  }
  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", finish);
  node.addEventListener("pointercancel", finish);
  node.addEventListener("lostpointercapture", finish);
  node.addEventListener("touchstart", touch, { passive: false });
  node.addEventListener("keydown", key);
  return {
    cancel,
    preset,
    magnify(factor: number) {
      zoom(camera.zoom * factor);
      schedule();
    },
    dispose() {
      cancel();
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", finish);
      node.removeEventListener("pointercancel", finish);
      node.removeEventListener("lostpointercapture", finish);
      node.removeEventListener("touchstart", touch);
      node.removeEventListener("keydown", key);
      node.style.touchAction = original;
    },
  };
}
