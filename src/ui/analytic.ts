import type { AnalyticPlane } from "../draw/analytic.ts";
import { v, type Vec } from "../math/vectors.ts";

// New SVG nodes are created during a gesture. Keep capture on the wrapper,
// freeze the inverse transform and move relative to the initial hit point.
export function bindPlotHandles<Key extends string>(
  node: HTMLElement,
  current: () => {
    plane: AnalyticPlane;
    focus: Key;
    handles: { name: Key; point: Vec }[];
  },
  move: (key: Key, p: Vec, plane: AnalyticPlane) => void,
  finish: (key: Key) => void,
) {
  let drag:
    { id: number; key: Key; move: (e: PointerEvent) => void } | undefined;
  node.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const matrix = node.querySelector("svg")?.getScreenCTM();
    if (!matrix) return;
    const { plane, focus, handles } = current();
    const nearest = handles
      .map(({ name, point }) => {
        const p = plane.project(point);
        const q = new DOMPoint(p.x, p.y).matrixTransform(matrix);
        return {
          name,
          p,
          distance: Math.hypot(q.x - e.clientX, q.y - e.clientY),
        };
      })
      .filter((h) => h.distance <= 24)
      .sort((a, b) => a.distance - b.distance);
    const first = nearest[0];
    if (!first) return;
    const hit =
      nearest.find(
        (h) => h.name === focus && h.distance < first.distance + 1,
      ) ?? first;
    const inverse = matrix.inverse(),
      start = v(e.clientX, e.clientY);
    let last: Vec | undefined;
    drag = {
      id: e.pointerId,
      key: hit.name,
      move(ev) {
        if (last?.x === ev.clientX && last.y === ev.clientY) return;
        const dx = ev.clientX - start.x,
          dy = ev.clientY - start.y;
        if (!last && Math.hypot(dx, dy) < 2) return;
        last = v(ev.clientX, ev.clientY);
        const clamp = (value: number, max: number) =>
          Math.max(11, Math.min(max - 11, value));
        const q = plane.unproject(
          v(
            clamp(hit.p.x + inverse.a * dx + inverse.c * dy, plane.width),
            clamp(hit.p.y + inverse.b * dx + inverse.d * dy, plane.height),
          ),
        );
        move(hit.name, q, plane);
      },
    };
    node.setPointerCapture(e.pointerId);
  };
  node.ontouchstart = (e) => {
    if (drag && e.touches.length === 1 && e.cancelable) e.preventDefault();
  };
  node.onpointermove = (e) => {
    if (drag?.id === e.pointerId) drag.move(e);
  };
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const key = drag.key;
    drag = undefined;
    finish(key);
  };
  node.onpointerup = (e) => {
    if (drag?.id === e.pointerId) drag.move(e);
    release(e);
  };
  node.onpointercancel = node.onlostpointercapture = release;
  return () => {
    if (drag && node.hasPointerCapture(drag.id))
      node.releasePointerCapture(drag.id);
    drag = undefined;
  };
}

// Pixel tolerance is confined to hand gestures. Analytic predicates and
// typed coordinates never use this snapping rule.
export function draggedValue(
  n: number,
  old: number,
  scale: number,
  limit = 100,
) {
  if (Math.abs(n - old) * scale < 0.45) return old;
  if (Math.abs(n) * scale < 2) return 0;
  const digits = Math.max(1, Math.min(6, Math.floor(Math.log10(scale / 3))));
  const factor = 10 ** digits;
  return Math.max(-limit, Math.min(limit, Math.round(n * factor) / factor));
}
