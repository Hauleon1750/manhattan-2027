import "./sections.css";
import { camera3 } from "../math/space.ts";
import {
  bodies,
  bodyKeys,
  axes,
  cutPlane,
  sliceSolid,
  relationModel,
  sectionPreset,
  slopeFromAngle,
  track,
  vertexName,
  type Body,
  type Axis,
} from "../math/sections.ts";
import { sectionsExamples } from "../lessons/sections.ts";
import {
  sectionDiagram,
  sectionFrame,
  type SectionView,
} from "../draw/sections.ts";
import { commitSpaceFrame } from "../ui/space-frame.ts";
import { watchPlot, type Mount } from "../ui/controls.ts";
import { bindParameters } from "../ui/parameters.ts";
import { writeReadout as write } from "../ui/readout.ts";
import { bindOrbit3 } from "../ui/orbit.ts";
import {
  sectionsHtml,
  scInitial,
  cutRules,
  motionRules,
} from "../ui/sections.ts";
import { angleLabel, sectionLesson } from "./sections-lesson.ts";

const startCamera = () => ({ ...camera3(), yaw: -Math.PI / 9 });
const views: SectionView[] = ["solid", "flat", "relations"];
const rounded = (x: number) => Math.round(x * 1e6) / 1e6;
const select = (btns: HTMLButtonElement[], i: number) =>
  btns.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, x));

function chooseVertices(count: number, size: number) {
  const result: string[] = [];
  function append(start: number, prefix: string) {
    if (prefix.length === size) {
      result.push(prefix);
      return;
    }
    for (let i = start; i < count; i++) append(i + 1, prefix + vertexName(i));
  }
  append(0, "");
  return result;
}
export const mountSections: Mount = (root, example) => {
  root.innerHTML = sectionsHtml;
  const find = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  const group = (s: string) =>
    Array.from(
      root.querySelectorAll<HTMLButtonElement>(".sc-" + s + " button"),
    );
  const shapes = group("bodies"),
    planes = group("axes"),
    modes = group("views"),
    presets = group("presets"),
    motion = group("play");
  const cells = Array.from(
    root.querySelectorAll<HTMLTableRowElement>(".sc-table tbody tr"),
  );
  const values = Array.from(root.querySelectorAll<HTMLElement>("[data-sc]"));
  const selectors = ["m", "n", "beta"].map((k) =>
    find<HTMLSelectElement>("#sc-" + k),
  );
  const turns = ["u", "v"].map((k) => find<HTMLInputElement>("#sc-angle-" + k));
  const plotNode = find(".sc-plot"),
    solution = find(".ex-solution");
  const camera = startCamera();
  const params = [...scInitial],
    progress = [0.5];
  let id: Body = "cube",
    axis: Axis = "z",
    view: SectionView = "solid";
  let guides = true,
    labels = true,
    frame: ReturnType<typeof sectionFrame>,
    pending = 0;
  const mesh = () => bodies[id].mesh;
  let optionCount = 0;
  function choices(selected: readonly string[] = ["AB", "BC", "ABC"]) {
    const count = mesh().vertices.length;
    selectors.forEach((selector, i) => {
      // Vertex names depend only on the number of vertices. Keep the options
      // and just reset the selection when switching cuts on the same solid.
      if (count !== optionCount) {
        const options = chooseVertices(count, i === 2 ? 3 : 2);
        selector.replaceChildren(
          ...options.map((text) => new Option(text, text)),
        );
      }
      selector.value = selected[i];
    });
    optionCount = count;
  }
  choices(["AB", "FG", "ABC"]);
  const plane = () => cutPlane(params[0], params[1], params[2], axis);
  let section = sliceSolid(mesh(), plane());
  const compare = () =>
    relationModel(
      mesh(),
      section.plane,
      selectors[0].value,
      selectors[1].value,
      selectors[2].value,
      progress[0],
    );
  let relation = compare();
  const plot = watchPlot(
    plotNode,
    (width) => {
      frame = sectionFrame(
        width,
        plotNode.clientHeight || 284,
        section,
        camera,
        view,
      );
      return sectionDiagram(frame, section, relation, labels, guides);
    },
    true,
    commitSpaceFrame,
    "manual",
  );
  let applying = false;
  function render() {
    if (applying) return;
    section = sliceSolid(mesh(), plane());
    relation = compare();
    const lesson = sectionLesson(section, relation);
    values.forEach((el) => {
      const data = lesson[el.dataset.sc as keyof typeof lesson];
      if (typeof data === "string") write(el, data);
    });
    cells.forEach((row, i) => {
      const pt = lesson.positions[i];
      [pt?.name, pt?.from, pt?.value].forEach((v, j) =>
        write(row.cells[j], v || "—"),
      );
    });
    select(modes, views.indexOf(view));
    select(shapes, bodyKeys.indexOf(id));
    select(planes, axes.indexOf(axis));
    select(
      presets,
      id === "cube" && axis === "z"
        ? Object.values(sectionPreset).findIndex((a) =>
            a.every((n, i) => n === params[i]),
          )
        : -1,
    );
    turns.forEach((el, i) => {
      const value = (Math.atan(params[i + 1]) * 180) / Math.PI;
      el.value = String(value);
      write(el.parentElement!.querySelector("output")!, angleLabel(value));
    });
    find(".sc-labels").setAttribute("aria-pressed", String(labels));
    find(".sc-guides").setAttribute("aria-pressed", String(guides));
    find(".sc-perspective").setAttribute(
      "aria-pressed",
      String(camera.perspective),
    );
    find<HTMLButtonElement>(".sc-perspective").disabled = view === "flat";
    plotNode.dataset.view = view;
    plot.render();
  }
  function pause() {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    write(
      motion[0],
      progress[0] > 0 && progress[0] < 1 ? "继续轨迹" : "播放轨迹",
    );
  }
  const setPlane = bindParameters(find(".sc-plane"), params, render, cutRules);
  const setMotion = bindParameters(
    find(".sc-motion"),
    progress,
    (i) => {
      if (
        i !== undefined ||
        find("#num-t").getAttribute("aria-invalid") === "true"
      ) {
        pause();
        view = "relations";
      }
      render();
    },
    motionRules,
  );
  const orbit = bindOrbit3(plotNode, camera, plot.render, {
    startDrag(e) {
      const target = e.target as Element;
      if (
        view === "solid" &&
        target.closest("[data-sc-grip], [data-sc-section], [data-sc-plane]")
      ) {
        const start = e.clientY,
          h = params[0];
        const step =
          1 /
          (Math.abs(section.plane.normal["xyz".indexOf(axis)]) *
            frame.projector.scale);
        return (next) => {
          const value = clamp(
            Math.round((h + (start - next.clientY) * step) * 100) / 100,
            -10,
            10,
          );
          if (value !== params[0]) setPlane([value]);
        };
      }
      if (view === "relations") {
        const p = frame.projector;
        const { left, top } = plotNode.getBoundingClientRect();
        const mark = p.project(relation.p);
        if (
          Math.hypot(e.clientX - left - mark.x, e.clientY - top - mark.y) > 24
        )
          return;
        const [a, b] = track(mesh()).map((k) => p.project(mesh().vertices[k]));
        const x = b.x - a.x,
          y = b.y - a.y,
          d = x * x + y * y;
        if (d < 16) return;
        pause();
        return (next) => {
          const x1 = mark.x + next.clientX - e.clientX - a.x,
            y1 = mark.y + next.clientY - e.clientY - a.y;
          const s = clamp((x1 * x + y1 * y) / d, 0, 1);
          // Screen interpolation uses perspective division. Undo it before
          // interpreting a dragged point as a fraction of the world segment.
          const da = p.distance - a.depth,
            db = p.distance - b.depth;
          const t = p.perspective ? (s * da) / ((1 - s) * db + s * da) : s;
          setMotion([rounded(t)]);
        };
      }
    },
  });
  const switchView = (mode: SectionView) => {
    orbit.cancel();
    if (mode !== "relations") pause();
    view = mode;
    render();
  };
  function apply(
    next: Body,
    p: readonly number[],
    cutAxis: Axis = "z",
    mode: SectionView = "solid",
    selected: readonly string[] = ["AB", "BC", "ABC"],
    t = 0.5,
  ) {
    pause();
    orbit.cancel();
    id = next;
    axis = cutAxis;
    view = mode;
    choices(selected);
    // Skip the intermediate cut with the old point, including the hull
    // calculation and SVG parse. Standalone inputs still refresh immediately.
    applying = true;
    try {
      setPlane(p);
      setMotion([t]);
    } finally {
      applying = false;
    }
    render();
    write(motion[0], "播放轨迹");
  }
  shapes.forEach(
    (btn, i) => (btn.onclick = () => apply(bodyKeys[i], [0, 0, 0])),
  );
  presets.forEach(
    (btn, i) =>
      (btn.onclick = () =>
        apply(
          "cube",
          Object.values(sectionPreset)[i],
          "z",
          view === "flat" ? "flat" : "solid",
          ["AB", "FG", "ABC"],
        )),
  );
  planes.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        axis = axes[i];
        render();
      }),
  );
  modes.forEach((btn, i) => (btn.onclick = () => switchView(views[i])));
  turns.forEach(
    (el, i) =>
      (el.oninput = () => setPlane([slopeFromAngle(el.valueAsNumber)], i + 1)),
  );
  selectors.forEach((el) => (el.onchange = () => switchView("relations")));
  find(".sc-home").onclick = () => {
    orbit.cancel();
    Object.assign(camera, startCamera(), { perspective: camera.perspective });
    render();
  };
  find(".sc-perspective").onclick = () => {
    camera.perspective = !camera.perspective;
    render();
  };
  find(".sc-labels").onclick = () => {
    labels = !labels;
    render();
  };
  find(".sc-guides").onclick = () => {
    guides = !guides;
    render();
  };
  motion[0].onclick = () => {
    if (pending) {
      pause();
      return;
    }
    view = "relations";
    setMotion([progress[0] === 1 ? 0 : progress[0]]);
    const start = performance.now(),
      initial = progress[0] === 1 ? 0 : progress[0];
    const advance = (now: number) => {
      const t = clamp(rounded(initial + (now - start) / 6500), 0, 1);
      setMotion([t]);
      if (t >= 1) pause();
      else pending = requestAnimationFrame(advance);
    };
    write(motion[0], "暂停轨迹");
    pending = requestAnimationFrame(advance);
  };
  motion[1].onclick = () => {
    pause();
    view = "relations";
    setMotion([0]);
    pause();
  };
  motion[2].onclick = () => switchView("relations");
  const resetCamera = () => {
    Object.assign(camera, startCamera());
    guides = labels = true;
  };
  function load(i: number) {
    const item = sectionsExamples[i];
    resetCamera();
    apply(
      item.body,
      item.values.slice(0, 3),
      item.axis,
      item.view,
      item.choice,
      item.values[3],
    );
    solution.hidden = false;
    const title = document.createElement("h3"),
      list = document.createElement("ol");
    write(title, item.title);
    for (const line of item.steps) {
      const li = document.createElement("li");
      write(li, line);
      list.append(li);
    }
    solution.replaceChildren(title, list);
  }
  root
    .querySelectorAll<HTMLButtonElement>("[data-sc-example]")
    .forEach((b, i) => (b.onclick = () => load(i)));
  find(".reset").onclick = () => {
    solution.hidden = true;
    resetCamera();
    apply("cube", scInitial, "z", "solid", ["AB", "FG", "ABC"]);
  };
  const index = sectionsExamples.findIndex((e) => e.example === example);
  if (index >= 0) load(index);
  else render();
  return () => {
    pause();
    orbit.dispose();
    plot.dispose();
  };
};
