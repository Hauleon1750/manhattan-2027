import { commitSpaceFrame } from "../ui/space-frame.ts";
import { plotSolid } from "../draw/solids.ts";
import { solidsExamples } from "../lessons/solids.ts";
import { camera3, type View3 } from "../math/space.ts";
import {
  solidsData,
  solveSolid,
  spherePartner,
  type SolidId,
  type SphereRelation,
} from "../math/solids.ts";
import { watchPlot } from "../ui/controls.ts";
import { bindOrbit3 } from "../ui/orbit.ts";
import { bindParameters } from "../ui/parameters.ts";
import { sizeRules, solidChoices, solidsMarkup } from "../ui/solids.ts";
import { solidLesson } from "./solids-lesson.ts";

const views: View3[] = ["home", "front", "side", "top"];
const relations: (SphereRelation | null)[] = [null, "inner", "outer"];
function write(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
function mark(button: HTMLButtonElement, on: boolean) {
  button.setAttribute("aria-pressed", String(on));
}

export function mountSolids(root: HTMLElement, example?: string) {
  // Retain the same three fields and slider nodes even across shape
  // changes. Unused slots instead show an associated calculated length.
  const values = [4, 3, 2];
  let id: SolidId = "cube",
    relation: SphereRelation | null = null;
  let solid = solveSolid(id, [4]);
  const camera = camera3();
  let hidden = true,
    labels = true,
    auxiliary = true,
    net = 0;
  let autoView = true,
    startView = camera3(),
    direction = 1,
    playing = 0;
  root.innerHTML = solidsMarkup(values);
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const buttons = (selector: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>(selector + " button"));
  const plotNode = find(".sl-plot");
  const heading = find(".sl-title"),
    badge = find(".sl-badge"),
    scale = find(".sl-scale");
  const choices = buttons(".sl-choices"),
    viewsUI = buttons(".sl-views"),
    proj = buttons(".sl-projection"),
    layers = buttons(".sl-layers"),
    pairUI = buttons(".sl-relations");
  const zoom = buttons(".sl-zoom"),
    actions = buttons(".sl-net-actions");
  const transparency = root.querySelector<HTMLInputElement>(
    ".sl-block input[type=range]",
  )!;
  const progress = root.querySelector<HTMLInputElement>(
    '[aria-label="展开进度"]',
  )!;
  const progressText = find(".sl-progress"),
    alpha = find(".sl-alpha");
  const group = find(".sl-dimensions");
  const error = group.querySelector<HTMLElement>(".error")!;
  const rows = Array.from(
    group.querySelectorAll<HTMLElement>(".coeff"),
    (row, i) => {
      const fact = document.createElement("span");
      fact.className = "sl-extra readout";
      row.append(fact);
      const field = row.querySelector<HTMLInputElement>("input[type=text]")!;
      const range = row.querySelector<HTMLInputElement>("input[type=range]")!;
      const label = row.querySelector("label")!;
      field.id = label.htmlFor = "sl-size-" + i;
      return { row, field, range, label, fact };
    },
  );
  const outputs = Array.from(
    root.querySelectorAll<HTMLElement>("[data-sl-read]"),
  );

  const plot = watchPlot(
    plotNode,
    (width) => {
      write(heading, solidsData[id].name);
      write(
        badge,
        (camera.perspective ? "透视" : "正交") + (net > 0 ? " · 展开" : ""),
      );
      write(scale, Math.round(camera.zoom * 100) + "%");
      zoom[0].disabled = camera.zoom <= 0.45;
      zoom[1].disabled = camera.zoom >= 3;
      viewsUI.forEach((b, i) => {
        const v = camera3(views[i]);
        mark(b, v.yaw === camera.yaw && v.pitch === camera.pitch);
      });
      const pair = relation ? spherePartner(solid, relation) : null;
      return plotSolid(width, plotNode.clientHeight || 260, solid, camera, {
        opacity: 1 - transparency.valueAsNumber / 100,
        labels,
        hidden,
        auxiliary,
        net,
        relation,
        pair,
      });
    },
    true,
    commitSpaceFrame,
  );

  function playbackUI() {
    progress.value = String(Math.round(net * 100));
    write(progressText, progress.value + "%");
    write(
      actions[1],
      playing ? "暂停" : net === 0 ? "展开" : net === 1 ? "折回" : "继续",
    );
    progress.disabled = id === "sphere";
    for (const button of actions) button.disabled = progress.disabled;
  }
  function stop() {
    cancelAnimationFrame(playing);
    playing = 0;
    playbackUI();
  }
  const orbit = bindOrbit3(plotNode, camera, plot.render, {
    change() {
      autoView = false;
      if (playing) stop();
    },
  });

  function updateLesson() {
    const lesson = solidLesson(solid, relation);
    for (const node of outputs)
      write(node, lesson[node.dataset.slRead as keyof typeof lesson]);
    const n = solid.dimensions.length;
    for (let i = n; i < 3; i++)
      write(rows[i].fact, i === n ? lesson.first : lesson.second);
    choices.forEach((b, i) => mark(b, solidChoices[i] === id));
    pairUI.forEach((b, i) => mark(b, relations[i] === relation));
  }
  function updateUI() {
    updateLesson();
    proj.forEach((b, i) => mark(b, i === Number(camera.perspective)));
    layers.forEach((b, i) => mark(b, [hidden, labels, auxiliary][i]));
    write(alpha, transparency.value + "%");
    playbackUI();
    plot.render();
  }

  const replace = bindParameters(
    group,
    values,
    () => {
      const invalid = rows.some(
        (k) => k.field.getAttribute("aria-invalid") === "true",
      );
      const reversed = id === "frustum" && values[0] <= values[1];
      group.classList.toggle("sl-bad-radii", reversed);
      if (reversed && !invalid)
        write(
          error,
          "圆台需 R > r。相等时请选圆柱。当前图形和读数保留上次有效尺寸。",
        );
      if (!reversed)
        solid = solveSolid(id, values.slice(0, solidsData[id].defaults.length));
      updateUI();
    },
    sizeRules,
  );

  function choose(
    next: SolidId,
    dims: readonly number[] = solidsData[next].defaults,
    mode: SphereRelation | null = null,
  ) {
    stop();
    orbit.cancel();
    id = next;
    relation = mode;
    net = 0;
    direction = 1;
    const meta = solidsData[id];
    rows.forEach(({ row, label, field, range }, i) => {
      const unused = i >= dims.length;
      row.classList.toggle("sl-passive", unused);
      field.disabled = range.disabled = unused;
      if (unused) return;
      const symbol = meta.symbols[i],
        name = meta.labels[i];
      field.dataset.symbol = symbol;
      field.setAttribute("aria-label", name + " " + symbol);
      range.setAttribute("aria-label", name + " " + symbol + " 滑块");
      write(label.querySelector("span")!, name);
      write(label.querySelector("i")!, symbol);
    });
    Object.assign(camera, camera3("home", camera.perspective));
    startView = { ...camera };
    autoView = true;
    replace([dims[0], dims[1] ?? 1, dims[2] ?? 1]);
  }

  function setNet(next: number) {
    if (id === "sphere") return;
    if (net === 0 && next > 0) {
      startView = { ...camera };
      autoView = true;
    }
    if (next > 0 && relation) {
      relation = null;
      updateLesson();
    }
    net = next;
    if (autoView) {
      camera.yaw = startView.yaw * (1 - net);
      camera.pitch = startView.pitch * (1 - net) + (Math.PI / 2) * net;
    }
    if (net === 1) direction = -1;
    if (net === 0) direction = 1;
    playbackUI();
    plot.render();
  }
  function animate() {
    if (playing) {
      stop();
      return;
    }
    if (id === "sphere") return;
    const from = net,
      to = direction > 0 ? 1 : 0;
    const start = performance.now();
    const duration = Math.max(240, 2400 * Math.abs(to - from));
    function step(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      playing = t < 1 ? requestAnimationFrame(step) : 0;
      setNet(
        t === 1 ? to : from + ((to - from) * (1 - Math.cos(Math.PI * t))) / 2,
      );
    }
    playing = requestAnimationFrame(step);
    playbackUI();
  }
  function jumpNet(t: number) {
    stop();
    direction = t === 1 ? -1 : 1;
    setNet(t);
  }
  actions[0].onclick = () => jumpNet(0);
  actions[1].onclick = animate;
  actions[2].onclick = () => jumpNet(1);
  progress.oninput = () => jumpNet(progress.valueAsNumber / 100);
  transparency.oninput = () => {
    write(alpha, transparency.value + "%");
    plot.render();
  };
  zoom.forEach(
    (b, i) => (b.onclick = () => orbit.magnify(i ? 1.22 : 1 / 1.22)),
  );
  viewsUI.forEach((b, i) => (b.onclick = () => orbit.preset(views[i])));
  choices.forEach((b, i) => (b.onclick = () => choose(solidChoices[i])));
  proj.forEach(
    (b, i) =>
      (b.onclick = () => {
        camera.perspective = i === 1;
        updateUI();
      }),
  );
  layers.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i === 0) hidden = !hidden;
        if (i === 1) labels = !labels;
        if (i === 2) auxiliary = !auxiliary;
        updateUI();
      }),
  );
  pairUI.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (net > 0 || playing) jumpNet(0);
        relation = relations[i];
        updateUI();
      }),
  );
  function compare(surface: boolean) {
    if (playing) stop();
    relation = null;
    auxiliary = labels = true;
    if (id !== "sphere") jumpNet(surface ? 1 : 0);
    else orbit.preset(surface ? "top" : "home");
    updateUI();
    plotNode.scrollIntoView({ block: "center" });
  }
  find(".sl-surface").onclick = () => compare(true);
  find(".sl-volume-check").onclick = () => compare(false);
  function defaults() {
    camera.perspective = false;
    hidden = labels = auxiliary = true;
    transparency.value = "38";
  }
  find(".reset").onclick = () => {
    defaults();
    choose("cube");
  };

  const solutions =
    root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
  function loadExample(index: number) {
    const item = solidsExamples[index];
    defaults();
    choose(item.id, item.values, item.relation);
    if (solutions[index]) solutions[index].open = true;
    else {
      const box = find(".sl-solution");
      const title = document.createElement("h3"),
        ol = document.createElement("ol");
      title.textContent = item.title;
      for (const line of item.steps) {
        const li = document.createElement("li");
        li.textContent = line;
        ol.append(li);
      }
      box.replaceChildren(title, ol);
      box.hidden = false;
    }
  }
  buttons(".sl-demos").forEach(
    (b, i) =>
      (b.onclick = () => {
        loadExample(i);
        root.scrollIntoView({ block: "start" });
      }),
  );
  const selected = solidsExamples.findIndex((item) => item.example === example);
  if (selected >= 0) loadExample(selected);
  else choose("cube");
  const onVisibility = () => {
    if (document.hidden && playing) stop();
  };
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    stop();
    orbit.dispose();
    plot.dispose();
  };
}
