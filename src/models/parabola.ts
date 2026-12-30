import { analyticPlane, type AnalyticPlane } from "../draw/analytic.ts";
import {
  sectionScene,
  sectionGraph,
  sectionHandles,
  draggedLine,
  draggedIntercept,
  defaultSectionLayers,
  type SectionHandle,
} from "../draw/parabola.ts";
import { blue, green, rust } from "../draw/svg.ts";
import { parabolaExamples } from "../lessons/parabola.ts";
import { onGrid } from "../math/conics.ts";
import {
  initialParabola,
  solveSection,
  projectParabola,
  sectionKinds,
  sectionModes,
  openings,
  type ParabolaInput,
  type SectionMode,
  type SectionKind,
} from "../math/parabola.ts";
import { validInput, type Vec } from "../math/vectors.ts";
import { bindPlotHandles, draggedValue } from "../ui/analytic.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import {
  bindParameters,
  coefficients,
  type ParameterRules,
} from "../ui/parameters.ts";
import { parabolaMarkup } from "../ui/parabola.ts";
import { readSection, sectionHint } from "./parabola-lesson.ts";
import "./parabola.css";

const write = (node: Element, s: string) => {
  if (node.textContent !== s) node.textContent = s;
};
const pressed = (b: Element, on: boolean) =>
  b.setAttribute("aria-pressed", String(on));
const axes = ["x", "y"] as const;
const picks = ["P", "G", "K"] as const;
const layersByName = ["guides", "mid", "wide"] as const;
const handlesByMode = {
  free: "N 截距",
  fixed: "T 定点",
  midpoint: "M 中点",
  focus: "F 焦点",
};
const defaultCurve = (): Record<SectionKind, number[]> => ({
  parabola: [...initialParabola.values],
  ellipse: [5, 3],
  hyperbola: [2, 1],
});
const defaultPoints = (): Record<SectionMode, number[]> => ({
  free: [0, 0],
  fixed: [1, 2],
  midpoint: [3, 2],
  focus: [0, 0],
});

function nameRow(row: HTMLElement, title: string, symbol: string) {
  const label = row.querySelector("label")!;
  write(label.querySelector("span")!, title);
  write(label.querySelector("i")!, symbol);
  const input = row.querySelector<HTMLInputElement>("input[type=text]")!;
  input.dataset.symbol = symbol;
  label.htmlFor = input.id = "pa-" + symbol;
  const id = title + " " + symbol;
  input.setAttribute("aria-label", id);
  row
    .querySelector("input[type=range]")!
    .setAttribute("aria-label", id + "滑块");
  row.querySelector("button")?.setAttribute("aria-label", id + "变号");
}

export const parabola: Model = {
  id: "parabola",
  title: "抛物线与圆锥曲线综合实验室",
  topic: "抛物线与圆锥曲线综合",
  chapter: 8,
  section: "第五、六、七节",
  description: "拖动焦点与直线，追踪交点和弦中点，辨别相切、降次与参数范围。",
  preview() {
    const scene = sectionScene(solveSection(initialParabola));
    return sectionGraph(
      scene,
      analyticPlane(242, 154, scene.bounds, true),
      [],
      "G",
    );
  },
  mount(root, example) {
    let { kind, opening, axis, mode, vertical } = initialParabola;
    const values: [number, number] = [...initialParabola.values];
    const line: [number, number, number] = [...initialParabola.line];
    let curves = defaultCurve(),
      points = defaultPoints(),
      layers = { ...defaultSectionLayers };
    let active: SectionHandle = "G";
    root.innerHTML = parabolaMarkup(values, line);
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const buttons = (s: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(s));
    const board = find(".pa-plot"),
      curveEditor = find(".pa-curve"),
      lineEditor = find(".pa-line");
    const kinds = buttons(".pa-kind button"),
      directions = buttons(".pa-opening button"),
      foci = buttons(".pa-axis button"),
      modes = buttons(".pa-mode button"),
      tilt = buttons(".pa-tilt button"),
      targets = buttons(".pa-picks button"),
      tools = buttons(".pa-layers button");
    const curveRows = Array.from(
      curveEditor.querySelectorAll<HTMLElement>(".coeff"),
    );
    const lineRows = Array.from(
      lineEditor.querySelectorAll<HTMLElement>(".coeff"),
    );
    const table = Array.from(
      root.querySelectorAll<HTMLElement>(".pa-rows > div"),
    );
    const record = find(".pa-exact");
    curveRows[0].querySelector("button")!.remove();
    for (const row of lineRows) {
      const note = document.createElement("span");
      note.className = "readout pa-dependent";
      row.append(note);
    }
    let state = solveSection(initialParabola);
    let scene = sectionScene(state, layers);
    let plane: AnalyticPlane, frozen: AnalyticPlane | undefined;
    let target: Vec | undefined, pivot: Vec | undefined;
    let handles: ReturnType<typeof sectionHandles> = [];
    const plot = watchPlot(
      board,
      (width) => {
        const height = board.clientHeight || 216;
        if (frozen?.width !== width || frozen?.height !== height)
          frozen = undefined;
        plane = frozen ?? analyticPlane(width, height, scene.bounds);
        handles = sectionHandles(state, plane, target);
        return sectionGraph(scene, plane, handles, active);
      },
      true,
    );

    const shapeRules: ParameterRules = {
      signed: true,
      error: "",
      accepts(n, i) {
        return (
          validInput(n) &&
          (i === 1 && kind === "parabola" ? Math.abs(n) <= 4 : n >= 0)
        );
      },
      range(n, i) {
        const step = Number.isInteger(n * 10) ? 0.1 : 0.000001;
        return i === 1 && kind === "parabola"
          ? [-4, 4, step]
          : [0, Math.max(10, Math.ceil(n)), step];
      },
    };
    function names() {
      const para = kind === "parabola";
      const labels = para
        ? ["焦准距", "动点"]
        : kind === "ellipse"
          ? ["长半轴", "短半轴"]
          : ["实半轴", "虚半轴"];
      curveRows.forEach((row, i) =>
        nameRow(row, labels[i], (para ? "pt" : "ab")[i]),
      );
      const sign = curveRows[1].querySelector("button")!;
      sign.disabled = !para;
      sign.style.visibility = para ? "visible" : "hidden";
      shapeRules.error = para
        ? "p 限 0 到 100，t 限 ±4，最多六位小数。"
        : "半轴限 0 到 100，最多六位小数。";
      write(
        find(".pa-curve .hint"),
        shapeRules.error + (para ? "p 是焦点到准线的距离。" : "a 沿焦点方向。"),
      );
      const free = mode === "free";
      nameRow(lineRows[0], "斜率", "k");
      nameRow(lineRows[1], free ? "截距" : "横坐标", free ? "n" : "h");
      nameRow(lineRows[2], "纵坐标", "j");
      write(
        find(".pa-line .hint"),
        "斜率、截距和指定点坐标限 ±100，最多六位小数。点 ± 变号。",
      );
    }

    function setRow(row: HTMLElement, note: string) {
      const auto = !!note;
      row.classList.toggle("pa-derived", auto);
      for (const el of row.querySelectorAll<HTMLInputElement>("input,button"))
        el.disabled = auto;
      const hint = row.querySelector<HTMLElement>(".pa-dependent")!;
      write(hint, note);
      hint.style.visibility = auto ? "visible" : "hidden";
    }

    let batch = false;
    function render() {
      if (batch) return;
      state = solveSection({
        kind,
        opening,
        axis,
        mode,
        vertical,
        values: [...values],
        line: [...line],
      });
      const para = kind === "parabola",
        focus = mode === "focus";
      const isVertical = state.line ? state.line.slope === null : vertical;
      const automatic = state.automatic;
      const slopeHint = automatic
        ? isVertical
          ? "中点条件给出竖直线。"
          : "斜率由中点条件确定。"
        : isVertical
          ? "竖直直线没有斜率。"
          : "";
      const anchorXHint = focus ? "横坐标由焦点 F 决定。" : "";
      const anchorYHint = focus
        ? "纵坐标由焦点 F 决定。"
        : mode === "free"
          ? vertical
            ? "竖直方向只需横截距。"
            : "调 n 可让直线平行移动。"
          : "";
      [slopeHint, anchorXHint, anchorYHint].forEach((hint, i) =>
        setRow(lineRows[i], hint),
      );
      if (slopeHint && lineRows[0].querySelector('[aria-invalid="true"]')) {
        batch = true;
        setLine([line[0]]);
        batch = false;
      }
      if ((!para && active === "P") || (automatic && active === "K"))
        active = "G";
      const info = readSection(state);
      const fields = {
        ...info,
        summary: active === "P" && state.probe ? info.relation : info.metric,
        first: info.proof[0],
        second: info.proof[1],
        third: info.proof[2],
      };
      root
        .querySelectorAll<HTMLElement>("[data-pa]")
        .forEach((node) =>
          write(node, String(fields[node.dataset.pa! as keyof typeof fields])),
        );
      table.forEach((row, i) => {
        write(row.querySelector("dt")!, info.rows[i][0]);
        write(row.querySelector("dd")!, info.rows[i][1]);
      });
      write(find(".pa-point-label"), para ? "动点" : "焦点轴");
      kinds.forEach((b, i) => pressed(b, kind === sectionKinds[i]));
      directions.forEach((b, i) => pressed(b, opening === openings[i]));
      foci.forEach((b, i) => pressed(b, axis === axes[i]));
      find(".pa-opening").inert = !para;
      find(".pa-axis").inert = para;
      modes.forEach((b, i) => {
        b.disabled = sectionModes[i] === "focus" && !para;
        pressed(b, mode === sectionModes[i]);
      });
      tilt.forEach((b, i) => {
        b.disabled = automatic;
        pressed(b, isVertical === !!i);
      });
      tools.forEach((b, i) => pressed(b, layers[layersByName[i]]));
      scene = sectionScene(state, layers);
      plot.render();
      targets.forEach((btn, i) => {
        const key = picks[i];
        const enabled = handles.some((h) => h.name === key);
        btn.disabled = !enabled;
        pressed(btn, key === active && enabled);
        btn.style.setProperty(
          "--tone",
          key === "P"
            ? blue
            : key === "K"
              ? rust
              : focus || mode === "midpoint"
                ? green
                : rust,
        );
        write(
          btn,
          ["P 动点", handlesByMode[mode], automatic ? "K 自动" : "K 方向"][i],
        );
      });
      write(
        find(".pa-hint"),
        sectionHint(
          state,
          handles.some((h) => h.name === "K"),
        ),
      );
      const note = {
        focus: "锁定 F 仅用于抛物线。拖动焦点后，直线仍过 F。",
        free: "拖 N 调截距，拖 K 改方向。竖直时用横截距。",
        fixed: "拖 T 选定点，拖 K 让直线绕 T 转动。",
        midpoint: "拖 M 改变给定中点。若不能成弦，下方会标明原因。",
      };
      write(
        find(".pa-view"),
        !state.shape.usable
          ? "请先恢复有效的曲线。"
          : scene.limited
            ? "交点离原点较远。点“全景”可将全部交点纳入视野。"
            : layers.wide
              ? "全景会纳入远处交点。很接近的点请对照数值。"
              : note[mode],
      );
    }
    const setCurve = bindParameters(
      curveEditor,
      values,
      (i) => {
        if (!batch && kind === "parabola" && i !== undefined)
          active = i === 1 ? "P" : "G";
        render();
      },
      shapeRules,
    );
    const setLine = bindParameters(
      lineEditor,
      line,
      (i) => {
        if (!batch && i !== undefined) active = i === 0 ? "K" : "G";
        render();
      },
      { ...coefficients, accepts: validInput },
    );
    const cancel = bindPlotHandles<SectionHandle>(
      board,
      () => ({ plane, focus: active, handles }),
      (name, p, start) => {
        if (!state.anchor) return;
        frozen = start;
        active = name;
        if (name === "P" && kind === "parabola") {
          const t = projectParabola(opening, values[0], p, values[1]);
          if (t === null) return;
          const horizontal = opening === "right" || opening === "left";
          const u =
            ((horizontal ? start.width : start.height) / 2 - 9) / start.scale;
          const w =
            ((horizontal ? start.height : start.width) / 2 - 9) / start.scale;
          const limit =
            Math.floor(
              1e6 * Math.min(4, Math.sqrt((2 * u) / values[0]), w / values[0]),
            ) / 1e6;
          setCurve([Math.max(-limit, Math.min(limit, t))], 1);
        } else if (name === "K") {
          target = p;
          if (mode === "free") {
            pivot ??= state.anchor;
            const next = draggedIntercept(pivot, p, start.scale);
            vertical = next.vertical;
            setLine([vertical ? line[0] : next.k, next.n]);
          } else {
            const next = draggedLine(state.anchor, p, start.scale);
            vertical = next.vertical;
            setLine([vertical ? line[0] : next.k]);
          }
        } else if (mode === "focus" && state.shape.kind === "parabola") {
          const n = 2 * state.shape.sign * p[state.shape.axis];
          const value = draggedValue(n, values[0], start.scale / 2);
          setCurve([Math.max(0.000001, onGrid(value))]);
        } else if (mode === "free") {
          setLine(
            [draggedValue(vertical ? p.x : p.y, line[1], start.scale)],
            1,
          );
        } else {
          setLine(
            [
              draggedValue(p.x, line[1], start.scale),
              draggedValue(p.y, line[2], start.scale),
            ],
            1,
          );
        }
      },
      (name) => {
        active = name;
        target = pivot = undefined;
        frozen = undefined;
        render();
      },
    );
    function update(change: () => void) {
      cancel();
      target = pivot = undefined;
      frozen = undefined;
      batch = true;
      active = "G";
      try {
        change();
      } finally {
        batch = false;
      }
      render();
    }
    function chooseMode(next: SectionMode) {
      points[mode] = line.slice(1);
      mode = next;
      names();
      setLine([line[0], ...points[mode]]);
    }
    function load(params: Partial<ParabolaInput>) {
      const input = { ...initialParabola, ...params };
      update(() => {
        curves = defaultCurve();
        points = defaultPoints();
        layers = { ...defaultSectionLayers };
        ({ kind, opening, axis, mode, vertical } = input);
        names();
        setCurve(input.values);
        setLine(input.line);
      });
    }
    kinds.forEach(
      (b, i) =>
        (b.onclick = () => {
          if (kind === sectionKinds[i]) return;
          update(() => {
            curves[kind] = values.slice();
            kind = sectionKinds[i];
            if (mode === "focus" && kind !== "parabola") chooseMode("free");
            names();
            setCurve(curves[kind]);
          });
        }),
    );
    directions.forEach(
      (b, i) =>
        (b.onclick = () =>
          update(() => {
            opening = openings[i];
          })),
    );
    foci.forEach(
      (b, i) =>
        (b.onclick = () =>
          update(() => {
            axis = axes[i];
          })),
    );
    modes.forEach(
      (b, i) => (b.onclick = () => update(() => chooseMode(sectionModes[i]))),
    );
    tilt.forEach(
      (b, i) =>
        (b.onclick = () =>
          update(() => {
            vertical = !!i;
          })),
    );
    tools.forEach(
      (b, i) =>
        (b.onclick = () => {
          const key = layersByName[i];
          layers[key] = !layers[key];
          render();
        }),
    );
    targets.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          active = picks[i];
          render();
        }),
    );
    find(".reset").onclick = () => {
      record.hidden = true;
      load({});
    };
    find(".pa-record").onclick = () => {
      const title = document.createElement("h3");
      title.textContent = "保留的精确代入";
      const list = document.createElement("ul");
      for (const text of readSection(state).exact) {
        const row = document.createElement("li");
        row.textContent = text;
        list.append(row);
      }
      record.replaceChildren(title, list);
      record.hidden = false;
    };
    const lessons =
      root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
    function showExample(i: number) {
      const item = parabolaExamples[i];
      load(item.params);
      if (lessons[i]) lessons[i].open = true;
      else {
        const box = find(".pa-solution"),
          title = document.createElement("h3"),
          list = document.createElement("ol");
        title.textContent = item.title;
        for (const text of item.steps) {
          const li = document.createElement("li");
          li.textContent = text;
          list.append(li);
        }
        box.replaceChildren(title, list);
        box.hidden = false;
      }
    }
    buttons(".pa-demos button").forEach(
      (b, i) =>
        (b.onclick = () => {
          showExample(i);
          root.scrollIntoView({ block: "start" });
        }),
    );
    const index = parabolaExamples.findIndex(
      (item) => item.example === example,
    );
    if (index >= 0) showExample(index);
    else load({});
    return () => {
      cancel();
      plot.dispose();
    };
  },
};
