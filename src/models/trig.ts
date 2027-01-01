import { trigNotes } from "../content.ts";
import { circleGraph, waveGraph } from "../draw/trig.ts";
import {
  angleInputLimit,
  angleText,
  limit,
  parseAngle,
  trig,
  unwrap,
  valueLabel,
  type AngleUnit,
  type Trig,
} from "../math/trig.ts";
import { segments, watchPlot, type Model } from "../ui/controls.ts";
import { icon } from "../ui/icons.ts";
import { parameterInputs, type ParameterRules } from "../ui/parameters.ts";

const presets = [0, 30, 45, 60, 90];
const ratios = ["sin", "cos", "tan"] as const;
const defaultAngle = 30;
const rules: ParameterRules = {
  signed: true,
  range: (d) => {
    const span = Math.max(720, Math.ceil(Math.abs(d) / 360) * 360);
    return [-span, span, 1];
  },
  accepts: (d) => Math.abs(d) <= limit,
  error: "请输入 −3600° 至 3600° 内的数，最多九位小数。",
};
const memory = presets
  .map((degree) => {
    const m = trig(degree);
    return `<tr><th scope="row">${degree}°</th><td>${angleText(degree, "rad").text}</td>${ratios.map((k) => "<td>" + valueLabel(m, k) + "</td>").join("")}</tr>`;
  })
  .join("");

export const trigonometry: Model = {
  id: "trig",
  title: "三角函数与动态单位圆实验室",
  topic: "三角函数",
  chapter: 4,
  description: "转动单位圆上的点，对照正弦、余弦曲线和正切值。",
  preview: () => circleGraph(trig(defaultAngle), true),
  mount(root) {
    let unit: AngleUnit = "deg",
      model = trig(defaultAngle);
    root.innerHTML = `<section class="board trig-board">
      <div class="toolbar"><div class="trig-heading">
        <h2 class="readout trig-angle"></h2><div class="readout trig-other"></div>
      </div><button class="reset">${icon("reset")}重置</button></div>
      <div class="circle-section">
        <div class="unit-circle"></div>
        <div class="trig-values">
          <div class="readout location"></div>
          ${ratios.map((k) => `<div class="ratio ${k}"><span>${k} θ</span><b class="readout"></b></div>`).join("")}
        </div>
      </div>
      <div class="plot waves"></div>
      <output class="readout point-coordinates"></output>
    </section>
    <section class="panel trig-panel">
      <div role="group" aria-label="角的度量单位" class="units">${segments(["角度制", "弧度制"], 0)}</div>
      ${parameterInputs([defaultAngle], "θ", ["角度"], rules)}
      <div role="group" aria-label="特殊角" class="common-angles">${segments(
        presets.map((d) => d + "°"),
        1,
      )}</div>
      <div class="full-turns"><button aria-label="减一周">− 减一周</button><button aria-label="加一周">＋ 加一周</button></div>
      <div class="coeff-note" id="angle-note"><div class="error" role="alert"></div><p class="hint"></p></div>
      <section class="terminal">
        <h2>从坐标读三角值</h2>
        <p>P = (cos θ, sin θ)</p>
        <dl>
          <div><dt>旋转方向</dt><dd class="readout rotation"></dd></div>
          <div><dt>同终边角</dt><dd class="readout coterminal"></dd></div>
        </dl>
        <p class="readout signs"></p>
        <p class="readout quotient"></p>
      </section>
      <section class="set-guide" aria-label="三角函数知识速查">
        <details open><summary>特殊角速记</summary>
          <p>从 0° 到 90°，依次将 0、1、2、3、4 开平方再除以 2，得到正弦值。倒过来读就是余弦值。</p>
          <table aria-label="特殊角三角函数值"><thead><tr><th>角度</th><th>弧度</th><th>sin θ</th><th>cos θ</th><th>tan θ</th></tr></thead><tbody>${memory}</tbody></table>
        </details>
        ${trigNotes.map(({ title, lines }) => `<details><summary>${title}</summary>${lines.map((line) => "<p>" + line + "</p>").join("")}</details>`).join("")}
      </section>
    </section>`;
    const field = root.querySelector<HTMLInputElement>("input[type=text]")!;
    const slider = root.querySelector<HTMLInputElement>("input[type=range]")!;
    const units = root.querySelectorAll<HTMLButtonElement>(".units button");
    const examples = root.querySelectorAll<HTMLButtonElement>(
      ".common-angles button",
    );
    const turns =
      root.querySelectorAll<HTMLButtonElement>(".full-turns button");
    const circle = root.querySelector<HTMLElement>(".unit-circle")!;
    const waves = watchPlot(root.querySelector(".waves")!, (w) =>
      waveGraph(w, model, unit),
    );
    const write = (selector: string, text: string) => {
      root.querySelector(selector)!.textContent = text;
    };
    const ratioSign = (v: number | null) =>
      v === null ? "无定义" : v === 0 ? "为零" : v > 0 ? "为正" : "为负";
    const inUnit = (d: number) => (unit === "deg" ? d : (d * Math.PI) / 180);
    const display = (d: number, u: AngleUnit) => {
      const a = angleText(d, u);
      return (
        (a.exact ? "" : "≈ ") +
        a.text +
        (u === "rad" && !(a.text.includes(".") && a.text.includes("π"))
          ? " 弧度"
          : "")
      );
    };
    field.setAttribute("aria-describedby", "angle-note");
    slider.setAttribute("aria-describedby", "angle-note");
    // The selected angle can be a fractional multiple of π. The slider snaps
    // on user movement only, not when synchronizing a typed value.
    slider.step = "any";
    function update(
      angle: number | Trig,
      source: "field" | "slider" | "control" = "control",
    ) {
      model = typeof angle === "number" ? trig(angle) : angle;
      const d = model.degrees;
      const { cos, sin, tan, location, normalized, special } = model;
      const primary = angleText(d, unit),
        radians = unit === "rad";
      const text = primary.text.replace("−", "-").replace("°", "");
      if (source !== "field") field.value = text;
      field.removeAttribute("aria-invalid");
      write(".error", "");
      if (source !== "slider") {
        const [min, max] = rules.range(d);
        slider.min = String(inUnit(min));
        slider.max = String(inUnit(max));
      }
      slider.value = String(inUnit(d));
      slider.setAttribute("aria-valuetext", display(d, unit) + "，" + location);
      units.forEach((b, i) =>
        b.setAttribute("aria-pressed", String(i === Number(radians))),
      );
      examples.forEach((b, i) => {
        b.textContent = angleText(presets[i], unit).text;
        b.setAttribute("aria-pressed", String(presets[i] === d));
      });
      turns[0].disabled = !rules.accepts(d - 360);
      turns[1].disabled = !rules.accepts(d + 360);
      write(".trig-angle", "θ " + (primary.exact ? "= " : "≈ ") + primary.text);
      write(".trig-other", display(d, radians ? "deg" : "rad"));
      write(".location", location);
      for (const k of ratios) {
        write("." + k + " b", (special ? "" : "≈ ") + valueLabel(model, k));
      }
      write(
        ".point-coordinates",
        `P ${special ? "=" : "≈"} (${valueLabel(model, "cos")}, ${valueLabel(model, "sin")})`,
      );
      const whole = Math.floor(Math.abs(d) / 360);
      write(
        ".rotation",
        d === 0
          ? "零角"
          : (d < 0 ? "顺时针" : "逆时针") +
              (whole ? " · 已转满 " + whole + " 圈" : ""),
      );
      write(".coterminal", display(normalized, unit));
      write(
        ".signs",
        `正弦${ratioSign(sin)}，余弦${ratioSign(cos)}，正切${ratioSign(tan)}。`,
      );
      write(
        ".quotient",
        tan === null
          ? "cos θ = 0，不能用它作分母。"
          : "tan θ = sin θ / cos θ " +
              (special ? "= " : "≈ ") +
              valueLabel(model, "tan"),
      );
      circle.innerHTML = circleGraph(model);
      waves.render();
    }
    function setUnit(next: AngleUnit) {
      unit = next;
      const rad = next === "rad";
      field.inputMode = rad ? "text" : "decimal";
      const name = rad ? "弧度" : "角度";
      write(".coeff label span", name);
      field.setAttribute("aria-label", name + " θ");
      slider.setAttribute("aria-label", name + " θ");
      write(
        ".hint",
        rad
          ? "拖动点 P 或滑块。可输入小数、π/2 或 −3pi/4，范围为 −20π 到 20π。"
          : "拖动点 P 或滑块，按 1° 调整。可输入 −3600° 到 3600°，点 ± 变号。",
      );
      update(model);
    }
    field.oninput = () => {
      const d = parseAngle(field.value, unit);
      if (d !== null) update(d, "field");
      else {
        field.setAttribute("aria-invalid", "true");
        write(
          ".error",
          (field.value.length > angleInputLimit
            ? `输入不能超过${angleInputLimit}个字符。`
            : unit === "deg"
              ? rules.error
              : "请输入 −20π 到 20π 内的弧度，如 π/2 或 1.5。") +
            "保留上次有效角。",
        );
      }
    };
    field.onkeydown = (e) => {
      if (e.key === "Escape") update(model);
      if (e.key === "Enter") field.blur();
    };
    slider.oninput = () =>
      update(Math.round(slider.valueAsNumber / inUnit(1)), "slider");
    slider.onkeydown = (e) => {
      const step = ["ArrowLeft", "ArrowDown"].includes(e.key)
        ? -1
        : ["ArrowRight", "ArrowUp"].includes(e.key)
          ? 1
          : 0;
      if (!step) return;
      e.preventDefault();
      const max = Math.round(Number(slider.max) / inUnit(1));
      update(
        Math.min(max, Math.max(-max, Math.round(model.degrees) + step)),
        "slider",
      );
    };
    root.querySelector<HTMLButtonElement>(".coeff button")!.onclick = () =>
      update(trig(-model.initial, -model.turns));
    units.forEach((b, i) => (b.onclick = () => setUnit(i ? "rad" : "deg")));
    examples.forEach((b, i) => (b.onclick = () => update(presets[i])));
    turns.forEach(
      (b, i) =>
        (b.onclick = () =>
          update(trig(model.initial, model.turns + (i ? 1 : -1)))),
    );

    // Capture on the permanent wrapper, not the point replaced at each draw.
    let pointer: number | undefined;
    function rotate(e: PointerEvent) {
      const b = circle.getBoundingClientRect();
      const dx = e.clientX - b.left - b.width / 2,
        dy = b.top + b.height / 2 - e.clientY;
      if (Math.hypot(dx, dy) < 12) return;
      const d = unwrap(model.degrees, (Math.atan2(dy, dx) * 180) / Math.PI);
      if (d !== model.degrees || field.hasAttribute("aria-invalid")) update(d);
    }
    circle.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId;
      circle.setPointerCapture(pointer);
      rotate(e);
    };
    circle.onpointermove = (e) => {
      if (pointer === e.pointerId) rotate(e);
    };
    circle.onpointercancel =
      circle.onpointerup =
      circle.onlostpointercapture =
        () => {
          pointer = undefined;
        };
    root.querySelector<HTMLButtonElement>(".reset")!.onclick = () => {
      pointer = undefined;
      model = trig(defaultAngle);
      setUnit("deg");
    };
    setUnit("deg");
    return waves.dispose;
  },
};
