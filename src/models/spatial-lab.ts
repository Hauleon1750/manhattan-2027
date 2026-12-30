import { commitSpaceFrame } from "../ui/space-frame.ts";
import {
  movePoint,
  pointGroups,
  spatialFrame,
  spatialPlot,
  spatialScene,
} from "../draw/spatial.ts";
import { initialSpatial, spatialExamples } from "../lessons/spatial.ts";
import { camera3, type Projector3, type View3 } from "../math/space.ts";
import {
  pointKeys,
  solveSpatial,
  type Operation3,
  type PointName,
  type SpatialMode,
  type SpacePoints,
} from "../math/spatial.ts";
import { watchPlot } from "../ui/controls.ts";
import { bindOrbit3 } from "../ui/orbit.ts";
import { bindParameters } from "../ui/parameters.ts";
import { spatialKeys, spatialMarkup, spatialModes } from "../ui/spatial.ts";
import { spatialLesson, probeText, short } from "./spatial-lesson.ts";
import { activePreset, spatialPreset } from "./spatial-presets.ts";

const firstScene: SpacePoints = { ...initialSpatial, C: [1, 2, 2] };
const views: View3[] = ["home", "front", "side", "top"];
const operations: Operation3[] = ["add", "subtract", "scale", "dot"];
function write(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
function mark(button: HTMLButtonElement, on: boolean) {
  const value = String(on);
  if (button.getAttribute("aria-pressed") !== value)
    button.setAttribute("aria-pressed", value);
}

export function mountSpatial(root: HTMLElement, example?: string) {
  let points: SpacePoints = firstScene;
  let mode: SpatialMode = "vectors",
    operation: Operation3 = "add",
    selected: PointName = "B";
  const values = [...points.B, -2],
    camera = camera3();
  let state = solveSpatial(points, values[3]),
    scene = spatialScene(state, mode, operation);
  let axes = true,
    labels = true,
    probe = false,
    auxiliary = true;
  let frame: Projector3, locked: Projector3 | undefined;
  let active = true;

  root.innerHTML = spatialMarkup(values);
  const find = (q: string) => root.querySelector<HTMLElement>(q)!;
  const buttons = (q: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>(q + " button"));
  const node = find(".sv-plot");
  const title = find(".sv-title"),
    unit = find(".sv-unit"),
    scale = find(".sv-scale");
  const result = find(".sv-result"),
    detail = find(".sv-detail"),
    intro = find(".sv-intro");
  const current = find(".sv-current"),
    fields = find(".sv-fields"),
    toolGroup = find(".sv-tools");
  const viewsUI = buttons(".sv-views"),
    projection = buttons(".sv-projection"),
    layers = buttons(".sv-layers");
  const modes = buttons(".sv-modes"),
    tools = buttons(".sv-tools"),
    pointSelectors = buttons(".sv-points");
  const zoom = buttons(".sv-zoom");
  const rows = Array.from(
    root.querySelectorAll<HTMLElement>(".sv-steps section"),
    (el) => ({
      label: el.querySelector("b")!,
      body: el.querySelector("p")!,
    }),
  );
  const inputs = Array.from(
    fields.querySelectorAll<HTMLElement>(".coeff"),
    (row, i) => {
      const field = row.querySelector<HTMLInputElement>("input[type=text]")!;
      const range = row.querySelector<HTMLInputElement>("input[type=range]")!;
      const sign = row.querySelector("button")!;
      const name = "xyzλ"[i];
      field.dataset.symbol = name;
      field.id = row.querySelector("label")!.htmlFor =
        "sv-" + (i === 3 ? "factor" : name);
      return { row, field, range, sign };
    },
  );
  const hint = find(".sv-fields .hint"),
    baseHint = hint.textContent!;
  const plot = watchPlot(
    node,
    (width) => {
      const height = node.clientHeight || 250;
      if (locked && (locked.width !== width || locked.height !== height))
        locked = undefined;
      frame = locked ?? spatialFrame(width, height, scene, camera);
      write(
        unit,
        axes
          ? "每格 " + short(scene.axisStep)
          : camera.perspective
            ? "透视"
            : "正交",
      );
      write(scale, Math.round(camera.zoom * 100) + "%");
      zoom[0].disabled = camera.zoom <= 0.45;
      zoom[1].disabled = camera.zoom >= 3;
      viewsUI.forEach((b, i) => {
        const view = camera3(views[i]);
        mark(b, view.pitch === camera.pitch && view.yaw === camera.yaw);
      });
      return spatialPlot(scene, frame, selected, axes, labels);
    },
    true,
    commitSpaceFrame,
    "manual",
  );
  function render() {
    const lesson = spatialLesson(state, mode, operation);
    write(result, lesson.result);
    write(detail, lesson.detail);
    rows.forEach(({ label, body }, i) => {
      write(label, lesson.rows[i][0]);
      write(body, lesson.rows[i][1]);
    });
    const activeTool =
      mode === "vectors"
        ? operations.indexOf(operation)
        : activePreset(state, mode);
    tools.forEach((b, i) => mark(b, i === activeTool));
    projection.forEach((b, i) => mark(b, Boolean(i) === camera.perspective));
    layers.forEach((b, i) => mark(b, [axes, labels, auxiliary][i]));
    write(
      hint,
      mode === "vectors"
        ? baseHint
        : probe
          ? probeText(state)
          : "调 λ 在 AB 上取点 T = A + λu。可输入 −100 至 100 的数，最多六位小数。",
    );
    scene = spatialScene(state, mode, operation, auxiliary, probe);
    if (!locked) plot.render();
  }

  const replace = bindParameters(fields, values, (changed) => {
    if (changed === 3) {
      if (mode === "vectors") operation = "scale";
      else probe = true;
    }
    points = { ...points, [selected]: [values[0], values[1], values[2]] };
    state = solveSpatial(points, values[3]);
    render();
  });

  function select(name: PointName, lambda?: number) {
    selected = name;
    write(current, name);
    pointSelectors.forEach((b, i) => mark(b, pointKeys[i] === name));
    inputs.forEach(({ field, range, sign }, i) => {
      const label =
        i === 3 ? "数乘系数 λ" : "点 " + name + " 的 " + "xyz"[i] + " 坐标";
      field.setAttribute("aria-label", label);
      range.setAttribute("aria-label", label + "滑块");
      sign.setAttribute("aria-label", label + "变号");
    });
    replace(lambda === undefined ? points[name] : [...points[name], lambda]);
  }

  const orbit = bindOrbit3(node, camera, plot.render, {
    startDrag(e) {
      const ctm = node.querySelector("svg")?.getScreenCTM();
      if (!ctm) return;
      const inverse = ctm.inverse(),
        p = frame;
      const local = (event: PointerEvent) =>
        new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
      const start = local(e);
      // Test the hit radius in CSS pixels. When projections coincide,
      // point selectors disambiguate the drag without changing the view.
      const candidates = scene.names
        .map((name) => {
          const at = p.project(points[name]);
          const hit = new DOMPoint(at.x, at.y).matrixTransform(ctm);
          return {
            name,
            at,
            d: Math.hypot(hit.x - e.clientX, hit.y - e.clientY),
          };
        })
        .filter((v) => v.d <= 22)
        .sort((a, b) => a.d - b.d);
      if (!candidates.length) return;
      const picked =
        candidates.find(
          (k) => k.name === selected && k.d <= candidates[0].d + 2,
        ) ?? candidates[0];
      const initial = points[picked.name];
      locked = p;
      select(picked.name);
      return (event) => {
        if (p !== locked) return;
        const here = local(event);
        replace(
          movePoint(
            p,
            initial,
            picked.at.x + here.x - start.x,
            picked.at.y + here.y - start.y,
          ),
        );
      };
    },
    endDrag() {
      locked = undefined;
      if (active) plot.render();
    },
  });

  function show(next: SpatialMode, name: PointName, lambda = values[3]) {
    orbit.cancel();
    mode = next;
    const meta = spatialModes[mode];
    write(title, meta.name);
    write(intro, meta.hint);
    modes.forEach((b, i) => mark(b, spatialKeys[i] === mode));
    tools.forEach((b, i) => write(b, meta.tools[i]));
    toolGroup.setAttribute(
      "aria-label",
      mode === "vectors" ? "向量运算" : "载入位置示例",
    );
    const names: readonly PointName[] = pointGroups[mode];
    pointSelectors.forEach((b, i) => {
      b.disabled = !names.includes(pointKeys[i]);
    });
    probe = false;
    select(names.includes(name) ? name : names[0], lambda);
  }
  modes.forEach(
    (b, i) =>
      (b.onclick = () => {
        const next = spatialKeys[i];
        show(next, next === "vectors" ? "B" : "P");
      }),
  );
  tools.forEach(
    (b, i) =>
      (b.onclick = () => {
        orbit.cancel();
        if (mode === "vectors") {
          operation = operations[i];
          render();
        } else {
          probe = false;
          points = spatialPreset(mode, i);
          Object.assign(camera, camera3("home", camera.perspective));
          select("P");
        }
      }),
  );
  pointSelectors.forEach(
    (b, i) =>
      (b.onclick = () => {
        orbit.cancel();
        select(pointKeys[i]);
      }),
  );
  viewsUI.forEach((b, i) => (b.onclick = () => orbit.preset(views[i])));
  projection.forEach(
    (b, i) =>
      (b.onclick = () => {
        orbit.cancel();
        camera.perspective = Boolean(i);
        render();
      }),
  );
  zoom.forEach(
    (b, i) => (b.onclick = () => orbit.magnify(i ? 1.22 : 1 / 1.22)),
  );
  layers.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i === 0) axes = !axes;
        if (i === 1) labels = !labels;
        if (i === 2) auxiliary = !auxiliary;
        render();
      }),
  );

  function backToGraph() {
    root.scrollIntoView({ block: "start" });
  }
  find(".sv-compare").onclick = () => {
    axes = labels = auxiliary = true;
    orbit.preset("home");
    render();
    backToGraph();
  };
  const solutions = Array.from(
    root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson"),
  );
  const solution = find(".sv-solution");
  function load(index: number) {
    orbit.cancel();
    const item = spatialExamples[index];
    points = item?.points ?? firstScene;
    operation = item?.operation ?? "add";
    axes = labels = auxiliary = true;
    Object.assign(camera, camera3());
    show(item?.mode ?? "vectors", item?.selected ?? "B", item?.lambda ?? -2);
    solution.hidden = true;
    if (!item) return;
    const lesson = solutions.find(
      (el) => el.querySelector("summary")?.textContent === item.title,
    );
    if (lesson) {
      lesson.open = true;
      return;
    }
    const title = document.createElement("h3"),
      steps = document.createElement("ol");
    title.textContent = item.title;
    for (const line of item.steps) {
      const li = document.createElement("li");
      li.textContent = line;
      steps.append(li);
    }
    solution.replaceChildren(title, steps);
    solution.hidden = false;
  }
  find(".reset").onclick = () => load(-1);
  buttons(".sv-demos").forEach(
    (b, i) =>
      (b.onclick = () => {
        load(i);
        backToGraph();
      }),
  );
  load(spatialExamples.findIndex((k) => k.example === example));
  return () => {
    active = false;
    orbit.dispose();
    plot.dispose();
  };
}
