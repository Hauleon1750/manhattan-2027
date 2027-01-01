import {
  largeCircle,
  triangleGraph,
  trianglePlane,
  type Guide,
  type Plane,
  type Scene,
} from "../draw/triangle.ts";
import {
  angleKey,
  fromVertices,
  indices,
  known,
  solveTriangle,
  triple,
  validKnown,
  type Mode,
  type Result,
  type Triangle,
  type Triple,
  type Vertices,
} from "../math/triangle.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { bindVertices, modes, triangleMarkup } from "../ui/triangle.ts";
import {
  condition,
  degree,
  identities,
  lessons,
  numberLabel,
  reasons,
  solutionSteps,
} from "./triangle-lesson.ts";

function setPressed(button: HTMLButtonElement, on: boolean) {
  button.setAttribute("aria-pressed", String(on));
}
function measurements(t: Triangle) {
  return [t.area, t.perimeter, ...t.heights, t.radius, ...t.sides]
    .map((n) => numberLabel(n))
    .concat(t.angles.map((a) => degree(a)));
}

export const triangleLab: Model = {
  id: "triangle",
  title: "正弦定理与余弦定理实验室",
  topic: "解三角形",
  chapter: 4,
  section: "第六节",
  description: "拖动三角形，对照两种解，理解边与角的关系。",
  preview() {
    const [active, other] = solveTriangle("SSA", lessons.SSA.example).solutions;
    const scene: Scene = {
      active,
      other,
      selected: 0,
      focus: 2,
      guide: "height",
    };
    return triangleGraph(scene, trianglePlane(242, scene, true), true);
  },
  mount(root) {
    root.innerHTML = triangleMarkup;
    let mode: Mode = "SSA",
      values: Triple = [...lessons.SSA.example];
    let result = solveTriangle(mode, values),
      focus = 2,
      selected = 0,
      compare = true;
    let guide: Guide = "height",
      sketch: Vertices | undefined,
      frozen: Plane | undefined;
    // Only edited fields become user inputs. Retain the original side
    // lengths for the other fields, even when their labels are rounded.
    const measured = new Set<number>();
    const find = <T extends HTMLElement = HTMLElement>(s: string) =>
      root.querySelector<T>(s)!;
    const all = <T extends HTMLElement = HTMLElement>(s: string) =>
      Array.from(root.querySelectorAll<T>(s));
    function write(el: Element, text: string) {
      if (el.textContent !== text) el.textContent = text;
    }
    const modeTabs = all<HTMLButtonElement>(".tri-modes button");
    modeTabs.forEach((button, i) => {
      const label = document.createElement("small");
      label.textContent = lessons[modes[i]].name;
      button.append(label);
    });
    const pairTabs = all<HTMLButtonElement>(".tri-pairs button");
    const solutions = all<HTMLButtonElement>(".solutions button");
    const tools = all<HTMLButtonElement>(".tri-guides button");
    const fields = all<HTMLInputElement>(".coeff input[type=text]");
    const ranges = all<HTMLInputElement>(".coeff input[type=range]");
    const table = all<HTMLTableRowElement>(".tri-table tbody tr");
    const laws = all("[data-law]");
    const steps = all(".tri-proof li");
    const sine = all(".tri-sine span");
    const cosine = all(".tri-cosine span");
    const quick = all(".tri-quick b");
    const pairs = all(".tri-pairs b");
    const target = find(".triangle-plot");

    function scene(): Scene {
      const { issue, solutions } = result;
      return {
        active: solutions[selected],
        other: compare ? solutions[1 - selected] : undefined,
        sketch,
        focus,
        selected,
        guide,
        miss: issue === "short" || issue === "opposite" ? values : undefined,
      };
    }
    let plane: Plane;
    const plot = watchPlot(target, (width) => {
      const state = scene();
      // Match the SVG viewport to the available height in landscape.
      // Shrinking the whole SVG would also shrink tick labels and handles.
      const available =
        Number.parseFloat(getComputedStyle(target).maxHeight) || Infinity;
      if (frozen?.width !== width || frozen.height > available)
        frozen = undefined;
      plane = frozen ?? trianglePlane(width, state, false, available);
      return triangleGraph(state, plane);
    });

    function render() {
      const count = result.solutions.length;
      if (selected >= count) selected = 0;
      const t = result.solutions[selected];
      const issue = result.issue;
      const invalid =
        issue === "input" || issue === "angle" || issue === "side";
      modeTabs.forEach((button, i) => setPressed(button, mode === modes[i]));
      write(
        find(".tri-known"),
        measured.size ? "拖动测量 · 未编辑的边保留原值" : lessons[mode].info,
      );
      const status = find(".count");
      status.classList.toggle("warning", !count);
      write(
        status,
        invalid
          ? "输入无效"
          : issue === "collinear"
            ? "已退化"
            : ["无解", "唯一解", "两个解"][count],
      );
      solutions.forEach((button, i) => {
        button.disabled = i >= count;
        setPressed(button, !!count && i === selected);
      });
      tools.forEach((button, i) => {
        button.disabled = i === 2 ? count !== 2 : !t;
        setPressed(
          button,
          i === 2
            ? count === 2 && compare
            : !!t && guide === (i === 0 ? "height" : "circle"),
        );
      });
      const info = find(".condition");
      info.classList.toggle("warning", !count);
      write(
        info,
        t &&
          indices.some(
            (i) => measured.has(i) && (values[i] > 100 || values[i] < 0.000001),
          )
          ? "测量值超出输入范围，滑块停在边界。仍可调整其他边。"
          : sketch && t
            ? "拖至对边所在直线附近会自动贴合，移开顶点即可恢复三角形。"
            : condition(mode, values, result),
      );
      const side = "abc"[focus],
        angle = "ABC"[focus];
      write(find(".base-label"), "底 " + side + " 的高");
      for (const i of indices) {
        setPressed(pairTabs[i], focus === i);
        sine[i].classList.toggle("matching", focus === i);
        write(pairs[i * 2], t ? numberLabel(t.sides[i], true) : "—");
        write(pairs[i * 2 + 1], t ? degree(t.angles[i], true) : "—");
        pairTabs[i].setAttribute(
          "aria-description",
          t
            ? "边长 " +
                numberLabel(t.sides[i]) +
                "，角度 " +
                degree(t.angles[i])
            : "暂无读数",
        );
      }
      write(cosine[0], side + "²");
      const u = "abc"[(focus + 1) % 3],
        v = "abc"[(focus + 2) % 3];
      write(find(".tri-cosine b"), u + "² + " + v + "² − 2" + u + v);
      write(cosine[1], angle);
      const metrics = t ? [t.area, t.perimeter, t.heights[focus]] : [];
      quick.forEach((el, i) =>
        write(el, t ? numberLabel(metrics[i], true) : "—"),
      );

      const proof = t ? solutionSteps(mode, t) : explanation(result);
      steps.forEach((el, i) => write(el, proof[i]));
      const substitution = t ? identities(t, focus) : null;
      laws.forEach((el) => {
        const name = el.dataset.law! as keyof ReturnType<typeof identities>;
        write(el, substitution ? substitution[name] : "—");
      });
      write(
        find(".circle-note"),
        t && guide === "circle" && largeCircle(t)
          ? "外接圆半径过大，图中只显示局部圆弧。"
          : count === 2 &&
              compare &&
              guide === "circle" &&
              !largeCircle(result.solutions[1 - selected])
            ? "两解的 a 和 A 相同，所以半径相等。虚线圆是另一解的外接圆。"
            : "三边与对应角正弦的比都等于直径 2R。点“外接圆”查看。",
      );
      const cols = result.solutions.map(measurements);
      for (const index of [0, 1]) {
        const active = !!t && index === selected;
        find(
          ".tri-table thead th:nth-child(" + (index + 2) + ")",
        ).classList.toggle("current", active);
        table.forEach((row, i) => {
          const cell = row.cells[index + 1];
          cell.classList.toggle("current", active);
          write(cell.firstElementChild!, cols[index]?.[i] ?? "—");
        });
      }
      plot.render();
    }

    function explanation(r: Result): Triple<string> {
      const reason = reasons[r.issue!];
      if (r.issue === "short" || r.issue === "opposite")
        return [
          "先固定 A、C。满足 BC = a 的点 B 必须落在以 C 为圆心、a 为半径的圆上。",
          reason,
          "射线 AB 上没有不同于 A 的有效交点，不能组成三角形。",
        ];
      if (r.issue === "collinear")
        return [
          reason,
          "三个点不能在同一直线上，三角形的面积必须大于 0。",
          "将任一顶点拖离直线，重新观察三角形。",
        ];
      return [
        reason,
        "三边为正，两短边之和须大于最长边。",
        "内角均须为正，两已知角之和须小于 180°。",
      ];
    }

    // Keep the same three rows and slider nodes between all five modes.
    function sync(i: number, edit: boolean) {
      const key = known[mode][i],
        angle = angleKey(key),
        n = values[i];
      const field = fields[i],
        range = ranges[i];
      if (!edit) {
        const name = (angle ? "角 " : "边 ") + key;
        const row = field.closest(".coeff")!;
        write(row.querySelector("label span")!, angle ? "角" : "边");
        write(row.querySelector("label i")!, key);
        write(row.querySelector(".tri-field span")!, angle ? "°" : "");
        field.setAttribute("aria-label", name + " 精确输入");
        range.setAttribute("aria-label", name);
        field.removeAttribute("aria-invalid");
        field.value =
          sketch && (n < 0.000001 || n >= 1000)
            ? numberLabel(n, true)
            : String(sketch ? Number(n.toFixed(6)) : n);
      }
      if (measured.has(i))
        range.setAttribute("aria-valuetext", "测量值 " + numberLabel(n));
      else range.removeAttribute("aria-valuetext");
      range.max = angle
        ? "180"
        : String(Math.min(100, Math.max(20, Math.ceil(n))));
      range.step = !sketch && Number.isInteger(n * 10) ? "0.1" : "0.000001";
      range.value = String(n);
    }

    function load(next: Mode, example = lessons[next].example) {
      mode = next;
      measured.clear();
      values = [...example];
      sketch = undefined;
      frozen = undefined;
      selected = 0;
      compare = true;
      guide = "height";
      focus = mode === "SSS" || mode === "SSA" ? 2 : 0;
      for (const i of indices) sync(i, false);
      result = solveTriangle(mode, values);
      render();
    }
    function read(changed: number, typing: boolean) {
      sketch = undefined;
      frozen = undefined;
      measured.delete(changed);
      ranges[changed].removeAttribute("aria-valuetext");
      const keys = known[mode];
      let malformed = false;
      values = triple((i) => {
        if (measured.has(i)) return values[i];
        const s = fields[i].value.trim().replace(",", ".").replace("−", "-");
        const ok =
          s.length <= 24 && /^[+-]?(?:\d+(?:\.\d{0,6})?|\.\d{1,6})$/.test(s);
        const n = ok ? Number(s) : NaN;
        malformed ||= !ok;
        fields[i].setAttribute("aria-invalid", String(!validKnown(keys[i], n)));
        return n;
      });
      if (typing && validKnown(keys[changed], values[changed]))
        sync(changed, true);
      result = malformed
        ? { solutions: [], issue: "input" }
        : solveTriangle(mode, values, measured);
      render();
    }
    for (const i of indices) {
      fields[i].onfocus = () => {
        if (measured.has(i)) fields[i].select();
      };
      fields[i].oninput = () => read(i, true);
      fields[i].onkeydown = (e) => {
        if (e.key === "Enter") fields[i].blur();
        if (e.key === "Escape") {
          fields[i].value = ranges[i].value;
          read(i, false);
        }
      };
      ranges[i].oninput = () => {
        fields[i].value = ranges[i].value;
        read(i, false);
      };
    }
    const select = (i: number) => {
      focus = i;
      render();
    };
    pairTabs.forEach((button, i) => (button.onclick = () => select(i)));
    modeTabs.forEach((button, i) => (button.onclick = () => load(modes[i])));
    solutions.forEach(
      (button, i) =>
        (button.onclick = () => {
          selected = i;
          render();
        }),
    );
    tools.forEach(
      (button, i) =>
        (button.onclick = () => {
          if (i === 2) compare = !compare;
          else {
            const next = i === 0 ? "height" : "circle";
            guide = guide === next ? "none" : next;
            frozen = undefined;
          }
          render();
        }),
    );
    all<HTMLButtonElement>(".tri-samples button").forEach(
      (button, i) =>
        (button.onclick = () => {
          if (i === 3) load("SAS", [6, 8, 90]);
          else load("SSA", [[4, 5, 7][i], 10, 30]);
        }),
    );
    const release = bindVertices(
      target,
      () => ({ points: result.solutions[selected]?.points ?? sketch, plane }),
      (points, locked) => {
        mode = "SSS";
        sketch = points;
        frozen = locked;
        const m = fromVertices(points);
        result = m
          ? { solutions: [m], issue: null }
          : { solutions: [], issue: "collinear" };
        values = triple((i) => {
          const p = points[(i + 1) % 3],
            q = points[(i + 2) % 3];
          return Math.hypot(p.x - q.x, p.y - q.y);
        });
        for (const i of indices) {
          measured.add(i);
          sync(i, false);
        }
        render();
      },
      select,
    );
    find<HTMLButtonElement>(".reset").onclick = () => {
      release();
      load("SSA");
    };
    load("SSA");
    return () => {
      release();
      plot.dispose();
    };
  },
};
