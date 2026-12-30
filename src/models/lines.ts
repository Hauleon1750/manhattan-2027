import { analyticPlane, type AnalyticPlane } from "../draw/analytic.ts";
import {
  defaultDirections,
  lineScene,
  linesGraph,
  type LineHandle,
} from "../draw/lines.ts";
import { linesExamples } from "../lessons/lines.ts";
import { radiusSquare, validSquare } from "../math/analytic.ts";
import {
  initialLines,
  lineModes,
  solveLines,
  type LineMode,
  type LinesInput,
} from "../math/lines.ts";
import { validInput } from "../math/vectors.ts";
import { bindPlotHandles, draggedValue } from "../ui/analytic.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { lineHint, linesMarkup, samples } from "../ui/lines.ts";
import {
  bindParameters,
  coefficients,
  type ParameterRules,
} from "../ui/parameters.ts";
import { readLines, decimal } from "./lines-lesson.ts";
import "./lines.css";

const pressed = (b: Element, on: boolean) =>
  b.setAttribute("aria-pressed", String(on));
const write = (node: Element, text: string) => {
  if (node.textContent !== text) node.textContent = text;
};
type Key = keyof LinesInput;
type Ring = "c" | "d";
const picksByMode: Record<LineMode, LineHandle[]> = {
  lineCircle: ["A", "B", "C", "R"],
  lines: ["A", "B", "M", "N"],
  circles: ["C", "R", "D", "S"],
  tangent: ["A", "C", "R"],
};
const keys: Key[] = ["ab", "mn", "c", "d"];
const isRing = (key: Key): key is Ring => key === "c" || key === "d";
const qText = (n: number) =>
  decimal(BigInt(Math.round(n * 1e12)), 12).replace("−", "-");
// A square root can pass through the editor without changing the exact
// squared radius, even when its decimal expansion is not terminating.
const toSquare = (r: number) =>
  validInput(r) ? radiusSquare(r) : Math.round(r * r * 1e12) / 1e12;
const toLength = (r: number) =>
  validInput(r) ? String(r) : "√" + qText(toSquare(r));
const squareToken = (token: string) => {
  if (!/^[+-]?(?:\d+(?:\.\d{0,12})?|\.\d{1,12})$/.test(token)) return null;
  const n = Number(token);
  return validSquare(n) ? n : null;
};

export const lines: Model = {
  id: "lines",
  title: "直线与圆实验室",
  topic: "直线与圆的方程",
  chapter: 8,
  section: "第一、二节",
  description: "拖动点与圆心，追踪交点、垂足和切点，比较五种直线方程。",
  preview() {
    const scene = lineScene(solveLines("lineCircle", initialLines));
    return linesGraph(
      scene,
      analyticPlane(242, 154, scene.bounds, true),
      "A",
      true,
    );
  },
  mount(root, example) {
    root.innerHTML = linesMarkup;
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const buttons = (s: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(s));
    const plotNode = find(".lc-plot");
    const [guides, full] = buttons(".lc-tools button");
    const modes = buttons(".lc-mode button"),
      picks = buttons(".lc-picks button");
    const formulas = Array.from(
      root.querySelectorAll<HTMLElement>(".lc-formulas > div"),
    );
    const editors = {
      ab: find('[data-editor="ab"]'),
      mn: find('[data-editor="mn"]'),
      c: find('[data-editor="c"]'),
      d: find('[data-editor="d"]'),
    };
    const settings = { c: false, d: false };
    const values = {
      ab: [...initialLines.ab],
      mn: [...initialLines.mn],
      c: [...initialLines.c.slice(0, 2), Math.sqrt(initialLines.c[2])],
      d: [...initialLines.d.slice(0, 2), Math.sqrt(initialLines.d[2])],
    };
    const data = (key: Ring) => {
      const [x, y, u] = values[key];
      return [x, y, settings[key] ? u : toSquare(u)];
    };
    let mode: LineMode = "lineCircle",
      focus: LineHandle = "A";
    let showGuides = true,
      showAll = false,
      batch = false;
    let angles = { ...defaultDirections };
    let state = solveLines(mode, initialLines);
    let scene = lineScene(state),
      plane: AnalyticPlane,
      frozen: AnalyticPlane | undefined;
    const plot = watchPlot(
      plotNode,
      (width) => {
        const height = plotNode.clientHeight || 220;
        if (frozen?.width !== width || frozen?.height !== height)
          frozen = undefined;
        plane = frozen ?? analyticPlane(width, height, scene.bounds);
        return linesGraph(scene, plane, focus, showGuides);
      },
      true,
    );
    const replaces = {} as Record<Key, ReturnType<typeof bindParameters>>;

    function nameField(row: HTMLElement, id: string, title: string) {
      const t = row.querySelector<HTMLInputElement>("input[type=text]")!;
      t.id = "lc-" + id;
      t.dataset.symbol = id;
      row.querySelector("label")!.htmlFor = t.id;
      t.setAttribute("aria-label", title);
      row
        .querySelector("input[type=range]")!
        .setAttribute("aria-label", title + "滑块");
      row.querySelector("button")!.setAttribute("aria-label", title + "变号");
    }
    function circleFields(key: Ring) {
      const group = editors[key],
        square = settings[key];
      const row = group.querySelector<HTMLElement>(".coeff:last-child")!;
      const letter = key === "c" ? "r" : "s";
      row.classList.add("lc-radius");
      const title = square ? "配方右端" : "半径";
      nameField(row, letter, "圆 " + key.toUpperCase() + " " + title);
      write(row.querySelector("label span")!, square ? "右端" : "半径");
      write(row.querySelector("i")!, square ? "q" : letter);
      row.querySelector("button")!.disabled = !square;
      const [r, q] =
        group.querySelectorAll<HTMLButtonElement>(".lc-units button");
      pressed(r, !square);
      pressed(q, square);
      r.disabled = square && values[key][2] < 0;
      write(
        group.querySelector(".hint")!,
        square
          ? "右端 q 限 ±100，最多十二位小数。q < 0 时无实圆。"
          : "半径限 0 到 10，最多六位小数。切换到配方右端可试负值。",
      );
    }
    function render() {
      if (batch) return;
      state = solveLines(mode, {
        ab: values.ab,
        mn: values.mn,
        c: data("c"),
        d: data("d"),
      });
      scene = lineScene(state, showAll, angles);
      if (!scene.handles.some((h) => h.name === focus))
        focus = scene.handles[0].name;
      const info = readLines(state);
      const fields = {
        ...info,
        first: info.proof[0],
        second: info.proof[1],
        third: info.proof[2],
      };
      root.querySelectorAll<HTMLElement>("[data-lc]").forEach((node) => {
        const key = node.dataset.lc! as keyof typeof fields;
        write(node, String(fields[key]));
      });
      formulas.forEach((row, i) => {
        write(row.querySelector("dt")!, info.formulas[i][0]);
        write(row.querySelector("dd")!, info.formulas[i][1]);
      });
      pressed(guides, showGuides);
      pressed(full, showAll);
      modes.forEach((b, i) => pressed(b, lineModes[i] === mode));
      picks.forEach((btn, i) => {
        const name = picksByMode[mode][i];
        btn.hidden = !name;
        if (!name) return;
        const handle = scene.handles.find((h) => h.name === name);
        // A negative completed square has no radius point. Keep the
        // button slot, so the other targets stay fixed through zero.
        btn.disabled = !handle;
        btn.dataset.lcPick = name;
        btn.style.setProperty("--point", handle?.color ?? "var(--muted)");
        btn.setAttribute(
          "aria-label",
          handle ? "选择拖动点 " + name : "无实圆，不能拖动 " + name,
        );
        pressed(btn, name === focus);
        write(btn, name);
      });
      for (const key of keys) {
        const visible =
          key === "ab"
            ? mode !== "circles"
            : key === "mn"
              ? mode === "lines"
              : key === "c"
                ? mode !== "lines"
                : mode === "circles";
        editors[key].inert = !visible;
        editors[key].setAttribute("aria-hidden", String(!visible));
      }
      editors.ab.classList.toggle("lc-given", mode === "tangent");
      write(
        editors.ab.querySelector("h2")!,
        mode === "tangent" ? "给定点 A" : "直线 AB",
      );
      write(find(".lc-hint"), lineHint(state, scene.limited));
      circleFields("c");
      circleFields("d");
      plot.render();
    }

    function rules(key: Key): ParameterRules {
      if (!isRing(key)) return { ...coefficients, accepts: validInput };
      return {
        ...coefficients,
        error: "坐标及右端限 ±100，半径限 0 到 10。",
        range(n, i) {
          if (i !== 2) return coefficients.range(n);
          const step = Number.isInteger(n * 10)
            ? 0.1
            : validInput(n)
              ? 0.000001
              : "any";
          return settings[key] ? [-100, 100, step] : [0, 10, step];
        },
        accepts(n, i) {
          if (i !== 2) return validInput(n);
          // Text precision is checked by bindParameters and squareToken.
          // With step="any" the browser sends a continuous value before
          // bindParameters snaps the dragged value back to tenths.
          return settings[key] ? Math.abs(n) <= 100 : n >= 0 && n <= 10;
        },
        parseSymbol(token, i) {
          if (i !== 2) return null;
          if (settings[key]) return squareToken(token);
          const q = token.startsWith("√") ? squareToken(token.slice(1)) : null;
          return q === null || q < 0 ? null : Math.sqrt(q);
        },
        fieldText(n, i) {
          return i !== 2 ? String(n) : settings[key] ? qText(n) : toLength(n);
        },
      };
    }
    for (const key of keys) {
      const group = editors[key];
      group.querySelectorAll<HTMLElement>(".coeff").forEach((row, i) => {
        if (i === 2 && isRing(key)) return;
        const point = key.toUpperCase()[Math.floor(i / 2)];
        const axis = i % 2 ? "y" : "x";
        write(row.querySelector("i")!, axis);
        nameField(row, point + axis, point + (i % 2 ? " 纵坐标" : " 横坐标"));
      });
      replaces[key] = bindParameters(
        group,
        values[key],
        (i) => {
          if (i !== undefined)
            focus = (
              isRing(key)
                ? i === 2
                  ? key === "c"
                    ? "R"
                    : "S"
                  : key.toUpperCase()
                : key.toUpperCase()[Math.floor(i / 2)]
            ) as LineHandle;
          render();
        },
        rules(key),
      );
      if (isRing(key)) {
        group
          .querySelectorAll<HTMLButtonElement>(".lc-units button")
          .forEach((btn, i) => {
            btn.onclick = () => {
              if (settings[key] === !!i) return;
              const q = data(key)[2];
              if (i === 0 && q < 0) return;
              settings[key] = !!i;
              replaces[key]([i ? q : Math.sqrt(q)], 2);
            };
          });
      }
    }
    const cancel = bindPlotHandles<LineHandle>(
      plotNode,
      () => ({ plane, focus, handles: scene.handles }),
      (name, p, start) => {
        focus = name;
        frozen = start;
        if (name === "R" || name === "S") {
          const key = name === "R" ? "c" : "d",
            shape = state[key];
          const dx = p.x - shape.center.x,
            dy = p.y - shape.center.y;
          const length = Math.hypot(dx, dy);
          if (length > 0) angles[name] = Math.atan2(dy, dx);
          const r = draggedValue(length, shape.radius ?? 0, start.scale, 10);
          replaces[key]([settings[key] ? toSquare(r) : r], 2);
        } else {
          const key =
            name === "A" || name === "B"
              ? "ab"
              : name === "M" || name === "N"
                ? "mn"
                : name === "C"
                  ? "c"
                  : "d";
          const i = name === "B" || name === "N" ? 2 : 0;
          replaces[key](
            [
              draggedValue(p.x, values[key][i], start.scale),
              draggedValue(p.y, values[key][i + 1], start.scale),
            ],
            i,
          );
        }
      },
      (name) => {
        focus = name;
        frozen = undefined;
        render();
      },
    );
    function change(next: LineMode, params?: Partial<LinesInput>) {
      cancel();
      frozen = undefined;
      mode = next;
      batch = true;
      if (params) {
        showGuides = true;
        showAll = false;
        angles = { ...defaultDirections };
        const input = { ...initialLines, ...params };
        for (const key of keys) {
          const group = input[key];
          if (isRing(key)) {
            const [x, y, q] = group;
            settings[key] = q < 0;
            replaces[key]([x, y, q < 0 ? q : Math.sqrt(q)]);
          } else replaces[key](group);
        }
      } else if (mode === "tangent") {
        // B is not part of a tangent-from-A problem.
        replaces.ab(values.ab.slice(2), 2);
      }
      batch = false;
      focus = mode === "circles" ? "C" : "A";
      render();
    }
    modes.forEach((b, i) => (b.onclick = () => change(lineModes[i])));
    picks.forEach(
      (b) =>
        (b.onclick = () => {
          focus = b.dataset.lcPick as LineHandle;
          render();
        }),
    );
    guides.onclick = () => {
      showGuides = !showGuides;
      render();
    };
    full.onclick = () => {
      showAll = !showAll;
      render();
    };
    find(".reset").onclick = () => change("lineCircle", initialLines);
    buttons(".lc-samples button").forEach(
      (b, i) => (b.onclick = () => change(samples[i].mode, samples[i].values)),
    );
    const lessons =
      root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
    function load(i: number) {
      const item = linesExamples[i];
      change(item.mode, item.values);
      if (lessons[i]) lessons[i].open = true;
      else {
        const box = find(".lc-solution"),
          title = document.createElement("h3"),
          list = document.createElement("ol");
        box.hidden = false;
        title.textContent = item.title;
        for (const s of item.steps) {
          const li = document.createElement("li");
          li.textContent = s;
          list.append(li);
        }
        box.replaceChildren(title, list);
      }
    }
    buttons(".lc-demos button").forEach(
      (b, i) =>
        (b.onclick = () => {
          load(i);
          root.scrollIntoView({ block: "start" });
        }),
    );
    const index = linesExamples.findIndex((v) => v.example === example);
    if (index >= 0) load(index);
    else render();
    return () => {
      cancel();
      plot.dispose();
    };
  },
};
