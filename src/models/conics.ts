import {
  analyticPlane,
  visible,
  type AnalyticPlane,
} from "../draw/analytic.ts";
import {
  conicGraph,
  conicScene,
  defaultLayers,
  type ConicSequence,
} from "../draw/conics.ts";
import { conicsExamples } from "../lessons/conics.ts";
import {
  motionFrame,
  projectConic,
  solveConic,
  sweepBounds,
  validConicParameter,
  type Branch,
  type ConicAxis,
  type ConicKind,
  type ConicMotion,
} from "../math/conics.ts";
import { validInput } from "../math/vectors.ts";
import { bindPlotHandles } from "../ui/analytic.ts";
import { conicsMarkup } from "../ui/conics.ts";
import { watchPlot, type Model } from "../ui/controls.ts";
import { bindParameters, type ParameterRules } from "../ui/parameters.ts";
import { writeReadout as write } from "../ui/readout.ts";
import { readConic } from "./conics-lesson.ts";
import "./conics.css";

const initial = { ellipse: [5, 3, 60], hyperbola: [3, 4, 0.75] } as const;
const kinds = ["ellipse", "hyperbola"] as const;
const axes = ["x", "y"] as const;
const motions = ["trace", "eccentricity"] as const;
const layerKeys = ["axes", "triangle", "guides", "wide"] as const;
const pressed = (node: Element, active: boolean) =>
  node.setAttribute("aria-pressed", String(active));

export const conics: Model = {
  id: "conics",
  title: "椭圆与双曲线实验室",
  topic: "椭圆、双曲线",
  chapter: 8,
  section: "第三、四节",
  description: "拖动曲线上的点，追踪两条焦半径，观察离心率怎样改变曲线形状。",
  preview() {
    const scene = conicScene(solveConic("ellipse", "x", initial.ellipse));
    return conicGraph(scene, analyticPlane(242, 154, scene.bounds, true));
  },
  mount(root, example) {
    const values: number[] = [...initial.ellipse];
    root.innerHTML = conicsMarkup(values);
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const buttons = (s: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(s));
    const board = find(".cn-plot"),
      editor = find(".cn-editor");
    const modes = buttons(".cn-mode button"),
      directions = buttons(".cn-axis button"),
      branches = buttons(".cn-branch button"),
      shows = buttons(".cn-layers button"),
      steps = buttons(".cn-steps button"),
      demos = buttons(".cn-demos button"),
      animations = buttons(".cn-motion button"),
      [play] = buttons(".cn-play");
    const progress = root.querySelector<HTMLProgressElement>(".cn-progress")!;
    const formulas = Array.from(
      root.querySelectorAll<HTMLElement>(".cn-formulas > div"),
    );
    const rows = Array.from(editor.querySelectorAll<HTMLElement>(".coeff"));
    for (const row of rows.slice(0, 2)) row.querySelector("button")!.remove();
    const cache: Record<ConicKind, readonly number[]> = { ...initial };
    let kind: ConicKind = "ellipse",
      axis: ConicAxis = "x",
      branch: Branch = 1;
    let layers = { ...defaultLayers },
      mode: ConicMotion = "trace";
    let run: ConicSequence | undefined;
    let playing = false,
      frame = 0,
      start = 0,
      last = 0;
    const duration = 9000;
    let state = solveConic(kind, axis, values, branch);
    let scene = conicScene(state, layers);
    let plane: AnalyticPlane, frozen: AnalyticPlane | undefined;
    const plot = watchPlot(
      board,
      (width) => {
        const height = board.clientHeight || 220;
        if (frozen?.width !== width || frozen?.height !== height)
          frozen = undefined;
        plane = frozen ?? analyticPlane(width, height, scene.bounds);
        return conicGraph(scene, plane);
      },
      true,
    );

    function render() {
      state = solveConic(kind, axis, values, branch);
      const s = state.shape,
        ellipse = kind === "ellipse",
        circle = s.status === "circle";
      const info = readConic(state);
      const fields = {
        ...info,
        first: info.proof[0],
        second: info.proof[1],
        third: info.proof[2],
      };
      root
        .querySelectorAll<HTMLElement>("[data-cn]")
        .forEach((node) =>
          write(node, String(fields[node.dataset.cn! as keyof typeof fields])),
        );
      formulas.forEach((row, i) => {
        write(row.querySelector("dt")!, info.formulas[i][0]);
        write(row.querySelector("dd")!, info.formulas[i][1]);
      });
      const turn = axis === "x";
      const pointOptions = ellipse
        ? circle
          ? turn
            ? ["正 x 轴", "正 y 轴"]
            : ["正 y 轴", "正 x 轴"]
          : ["长轴端", "短轴端"]
        : turn
          ? ["右支", "左支"]
          : ["上支", "下支"];
      const current = ((state.parameter % 360) + 360) % 360;
      branches.forEach((b, i) => {
        b.disabled = !s.usable;
        write(b, pointOptions[i]);
        pressed(
          b,
          s.usable && (ellipse ? current === i * 90 : branch === (i ? -1 : 1)),
        );
      });
      modes.forEach((b, i) => pressed(b, kinds[i] === kind));
      directions.forEach((b, i) => pressed(b, axes[i] === axis));
      animations.forEach((b, i) => pressed(b, motions[i] === mode));
      shows.forEach((b, i) => pressed(b, layers[layerKeys[i]]));
      const changing = run?.kind === "eccentricity";
      shows[3].disabled = changing || !s.usable || circle;
      pressed(shows[3], !shows[3].disabled && layers.wide);
      const invalid = !!editor.querySelector('[aria-invalid="true"]');
      const tooSmall = mode === "eccentricity" && !sweepBounds(s);
      const blocked = invalid || !s.usable || tooSmall;
      const position = run?.progress ?? 0;
      progress.value = position;
      play.disabled = blocked;
      write(
        play,
        playing ? "暂停" : position === 1 ? "重播" : position ? "继续" : "播放",
      );
      steps.forEach(
        (b, i) =>
          (b.disabled =
            blocked ||
            (i === 1 && position === 0) ||
            (i === 2 && position === 1)),
      );
      write(
        find(".cn-hint"),
        !s.usable
          ? s.status === "swapped"
            ? "椭圆应满足 a ≥ b。可互换半轴与方向，再观察原来的两条轴。"
            : "标准方程的分母必须大于零。请增大为零的半轴，或向下查看退化原因。"
          : ellipse
            ? "拖动蓝点 P，观察两段距离之和。θ 用角度表示，控制点在椭圆上的位置。"
            : "拖动蓝点 P 或选择分支，比较两段距离。t 表示沿虚轴方向的坐标除以 b。",
      );
      write(
        find(".cn-help"),
        invalid
          ? "先修正红框中的输入，或按退出键恢复有效值。"
          : !s.usable
            ? "调到有效半轴后可播放。下方解读保留距离定义的特殊情形。"
            : tooSmall
              ? "当前 a 太小，可用的正 b 只有一个。请增大 a 后再播放。"
              : mode === "trace"
                ? ellipse
                  ? "从 θ = 0° 开始，每步转过 45°。观察 P 如何画完整个椭圆。"
                  : "在每支上从 t = −2 描到 2。画完一支再换另一支，两支独立延伸。"
                : ellipse
                  ? "固定 a，从 b = a 开始减小 b。观察焦点分开，离心率从 0 增大到接近 1。"
                  : "固定 a，逐渐增大 b。观察焦点、渐近线和离心率 e > 1 怎样变化。",
      );
      scene = conicScene(state, layers, run);
      plot.render();
      const distant =
        s.directrix !== null &&
        state.point?.foot &&
        !visible(plane, state.point.foot);
      write(
        find(".cn-view"),
        !s.usable
          ? s.status === "undetermined"
            ? "两个焦点重合，图内任一点到它们的距离差都是 0。整个平面都符合条件。"
            : "退化轨迹按两段距离的原始条件绘制。参数矛盾时只显示坐标系。"
          : !layers.guides
            ? "打开“准线与渐近线”，查看曲线与辅助直线的关系。"
            : circle
              ? "两焦点在 O 处重合，没有有限准线。"
              : changing
                ? "演示期间固定视野以便比较形状。过远的准线可在调节参数后用全景查看。"
                : distant
                  ? "准线在画面外。打开“全景”，查看准线与垂足 H 的位置。"
                  : ellipse
                    ? "绿色虚线是准线。H 是 P 在同侧准线上的垂足。"
                    : "绿色虚线是准线。穿过中心的斜虚线是两条渐近线。",
      );
    }
    const rules: ParameterRules = {
      signed: true,
      error: "",
      accepts(n, i) {
        return i === 2 ? validConicParameter(kind, n) : n >= 0 && validInput(n);
      },
      range(n, i) {
        const step = (unit: number) =>
          Number.isInteger(n / unit) ? unit : 0.000001;
        if (i === 2)
          return kind === "ellipse"
            ? [-360, 360, step(1)]
            : [-4, 4, step(0.01)];
        const sweep =
          i === 1 && run?.kind === "eccentricity"
            ? sweepBounds(run.initial.shape)
            : null;
        return [
          0,
          Math.max(10, Math.ceil(sweep ? Math.max(sweep.from, sweep.to) : n)),
          step(0.1),
        ];
      },
    };
    function setNames() {
      const ellipse = kind === "ellipse";
      const labels = ellipse
        ? ["长半轴", "短半轴", "角度"]
        : ["实半轴", "虚半轴", "动点"];
      const symbols = ellipse ? "abθ" : "abt";
      rows.forEach((row, i) => {
        const letter = symbols[i];
        const title = labels[i] + " " + letter;
        const label = row.querySelector("label")!,
          t = row.querySelector<HTMLInputElement>("input[type=text]")!;
        t.dataset.symbol = letter;
        label.htmlFor = t.id = "cn-" + letter;
        write(label.querySelector("span")!, labels[i]);
        write(label.querySelector("i")!, letter);
        t.setAttribute("aria-label", title);
        row
          .querySelector("input[type=range]")!
          .setAttribute("aria-label", title + "滑块");
        row.querySelector("button")?.setAttribute("aria-label", title + "变号");
      });
      rules.error =
        "半轴限 0 到 100，" +
        (ellipse ? "θ 限 ±360°" : "t 限 ±4") +
        "，最多六位小数。";
      write(find(".cn-editor .hint"), rules.error + "滑块可随输入扩展。");
    }

    function pause() {
      cancelAnimationFrame(frame);
      playing = false;
    }
    function endMotion() {
      pause();
      run = undefined;
    }
    let programmatic = false;
    const replace = bindParameters(
      editor,
      values,
      () => {
        if (!programmatic) endMotion();
        render();
      },
      rules,
    );
    function setValues(numbers: readonly number[], offset = 0) {
      programmatic = true;
      try {
        replace(numbers, offset);
      } finally {
        programmatic = false;
      }
    }
    function seek(to: number) {
      if (!run) run = { kind: mode, initial: state, progress: 0 };
      run.progress = Math.max(0, Math.min(1, to));
      const m = motionFrame(run.initial, mode, run.progress);
      branch = m.branch;
      if (mode === "trace") setValues([m.parameter], 2);
      else setValues([m.b], 1);
    }
    function tick(now: number) {
      if (!playing) return;
      if (now - start >= duration) {
        pause();
        seek(1);
        return;
      }
      if (now - last >= 1000 / 24) {
        last = now;
        seek((now - start) / duration);
      }
      frame = requestAnimationFrame(tick);
    }
    function suspend() {
      if (playing) {
        pause();
        render();
      }
    }
    const visibility = () => {
      if (document.hidden) suspend();
    };
    document.addEventListener("visibilitychange", visibility);
    editor.addEventListener("focusin", suspend);
    board.addEventListener(
      "pointerdown",
      (e) => {
        if ((e.target as Element).matches(".cn-hit")) suspend();
      },
      true,
    );
    play.onclick = () => {
      if (playing) {
        suspend();
        return;
      }
      playing = true;
      const from = run && run.progress < 1 ? run.progress : 0;
      start = performance.now() - duration * from;
      last = performance.now();
      seek(from);
      frame = requestAnimationFrame(tick);
    };
    steps.forEach(
      (b, i) =>
        (b.onclick = () => {
          pause();
          const p = run?.progress ?? 0;
          seek([0, p - 0.125, p + 0.125, 1][i]);
        }),
    );
    animations.forEach(
      (b, i) =>
        (b.onclick = () => {
          if (mode === motions[i]) return;
          endMotion();
          mode = motions[i];
          render();
        }),
    );
    const cancel = bindPlotHandles<"P">(
      board,
      () => ({
        plane,
        focus: "P",
        handles: state.point ? [{ name: "P", point: state.point.p }] : [],
      }),
      (_, p, original) => {
        const projected = projectConic(state, p);
        if (!projected) return;
        frozen = original;
        endMotion();
        branch = projected.branch;
        let parameter = projected.parameter;
        if (kind === "hyperbola") {
          // Keep the projected point inside the same frozen frame until release.
          const horizontal = axis === "x";
          const maxU =
            ((horizontal ? original.width : original.height) / 2 - 8) /
            original.scale;
          const maxV =
            ((horizontal ? original.height : original.width) / 2 - 8) /
            original.scale;
          const maxT = Math.min(
            Math.sqrt(Math.max(0, (maxU - values[0]) * (maxU + values[0]))) /
              values[0],
            maxV / values[1],
          );
          const limit = Math.floor(maxT * 1e6) / 1e6;
          parameter = Math.max(-limit, Math.min(limit, parameter));
        }
        setValues([parameter], 2);
      },
      () => {
        frozen = undefined;
        render();
      },
    );
    function change(next: ConicKind, input?: (typeof conicsExamples)[number]) {
      endMotion();
      cancel();
      frozen = undefined;
      if (input) {
        Object.assign(cache, initial);
        axis = input.axis;
        branch = input.branch;
        layers = { ...defaultLayers };
        mode = "trace";
      } else cache[kind] = values.slice();
      kind = next;
      setNames();
      setValues(input?.values ?? cache[kind]);
    }
    modes.forEach(
      (b, i) =>
        (b.onclick = () => {
          if (kind !== kinds[i]) change(kinds[i]);
        }),
    );
    directions.forEach(
      (b, i) =>
        (b.onclick = () => {
          axis = axes[i];
          render();
        }),
    );
    branches.forEach(
      (b, i) =>
        (b.onclick = () => {
          endMotion();
          if (kind === "ellipse") setValues([i * 90], 2);
          else {
            branch = i === 0 ? 1 : -1;
            render();
          }
        }),
    );
    shows.forEach(
      (b, i) =>
        (b.onclick = () => {
          const key = layerKeys[i];
          layers[key] = !layers[key];
          if (key === "wide" && layers.wide) layers.guides = true;
          render();
        }),
    );
    find(".cn-swap").onclick = () => {
      endMotion();
      axis = axis === "x" ? "y" : "x";
      setValues([values[1], values[0]]);
    };
    find(".reset").onclick = () => {
      branch = 1;
      axis = "x";
      mode = "trace";
      layers = { ...defaultLayers };
      change("ellipse");
      Object.assign(cache, initial);
      setValues(initial.ellipse);
    };
    const lessons =
      root.parentElement!.querySelectorAll<HTMLDetailsElement>(".lesson");
    function load(i: number) {
      const item = conicsExamples[i];
      change(item.kind, item);
      if (lessons[i]) lessons[i].open = true;
      else {
        const box = find(".cn-solution"),
          title = document.createElement("h3"),
          list = document.createElement("ol");
        box.hidden = false;
        title.textContent = item.title;
        for (const step of item.steps) {
          const li = document.createElement("li");
          li.textContent = step;
          list.append(li);
        }
        box.replaceChildren(title, list);
      }
    }
    demos.forEach(
      (b, i) =>
        (b.onclick = () => {
          load(i);
          root.scrollIntoView({ block: "start" });
        }),
    );
    const index = conicsExamples.findIndex((item) => item.example === example);
    if (index >= 0) load(index);
    else {
      setNames();
      setValues(initial.ellipse);
    }
    return () => {
      endMotion();
      cancel();
      plot.dispose();
      document.removeEventListener("visibilitychange", visibility);
    };
  },
};
