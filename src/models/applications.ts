import "./applications.css";
import {
  acceptsShift,
  analyzeApplication,
  applicationIds,
  applications,
  relations,
  shifted,
  type Application,
  type Sign,
} from "../math/applications.ts";
import {
  applicationFrame,
  applicationPlot,
  type Display,
} from "../draw/applications.ts";
import {
  applicationsExamples,
  explain,
  numberText,
} from "../lessons/applications.ts";
import { segments, watchPlot, type Model } from "../ui/controls.ts";
import {
  bindParameters,
  parameterInputs,
  type ParameterRules,
} from "../ui/parameters.ts";
import { icon } from "../ui/icons.ts";

const rules: ParameterRules = {
  signed: true,
  range: (n) => [-6, 6, Number.isInteger(n * 10) ? 0.1 : 0.000001],
  accepts: acceptsShift,
  error: "限 −6 到 6，最多六位小数。",
};
const read = (key: string) =>
  '<span class="readout" data-ap="' + key + '"></span>';
const fact = (name: string, key: string) =>
  "<div><dt>" + name + "</dt><dd>" + read(key) + "</dd></div>";
const demos = applicationsExamples
  .map(
    ({ title }, i) =>
      '<button data-ap-example="' +
      (i + 1) +
      '"><b>例 ' +
      (i + 1) +
      "</b><span>" +
      title +
      "</span>" +
      icon("play") +
      "</button>",
  )
  .join("");
const html = `<section class="board ex-board ap-board">
  <div class="toolbar">
    <h2 class="ex-formulas">${read("formula")}${read("reference")}${read("rule")}</h2>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot ex-plot ap-plot"></div>
  <div class="ap-key"><b>↗ 增</b><b>↘ 减</b><b>● 相交　◎ 相切　◆ 端点</b></div>
  <dl class="ex-values" role="status" aria-atomic="true">
    ${fact("交点数", "count")}${fact("所有 x", "allNow")}${fact("至少一个 x", "someNow")}
  </dl>
</section>
<section class="panel ex-panel ap-panel">
  <div class="ap-controls">
    <div class="ap-presets" role="group" aria-label="函数预设">${segments(["三次", "指数", "对数", "反比", "缺口"], 0)}</div>
    ${parameterInputs([0], "a", undefined, rules)}
    <div class="ap-compare" role="group" aria-label="比较符号"><strong>f(x)</strong>${segments(["≥", "&gt;", "≤", "&lt;"], 0)}<strong>0</strong></div>
    <div class="ap-actions"><div role="group" aria-label="图像表示">${segments(["水平线", "原函数"], 0)}</div>
      <button class="ex-locate ap-locate">临界值</button>
    </div>
    <div class="coeff-note">
      <div class="error readout" role="alert"></div>
      <p class="hint readout">参数 a 限 −6 到 6，可输六位小数。上下拖动棕色虚线改变 a。点“临界值”依次定位。</p>
    </div>
  </div>
  <section class="ex-part ap-result">
    <h2>一　比较两种问法</h2>
    <dl class="ex-facts">
      ${fact("考察范围", "condition")}${fact("不等式", "compare")}
      ${fact("恒成立", "all")}${fact("能成立", "some")}
    </dl>
    <p class="hint">“恒成立”要求每一个允许的 x 都满足。“能成立”只需找到一个。下列推导给出全部实数参数的范围。</p>
  </section>
  <section class="ex-part">
    <h2>二　求导判号，找出上下界</h2>
    <table class="ex-table ap-table" aria-label="单调段及两端函数值"><thead><tr><th>单调区间</th><th>内部 f′</th><th>f 的两端值或极限</th></tr></thead>
    <tbody>${"<tr><td></td><td></td><td></td></tr>".repeat(3)}</tbody></table>
    <p class="hint ap-reason">${read("proof")}</p>
    <dl class="ex-facts">
      ${fact("极值", "turn")}${fact("下界", "min")}${fact("上界", "max")}
    </dl>
    <p class="ap-inference">${read("allReason")}${read("someReason")}</p>
    <p class="hint">上下界能取到时，就是最大值和最小值。只无限靠近某个数时，还要单独检查能否取等。</p>
  </section>
  <section class="ex-part">
    <h2>三　按单调段数交点</h2>
    <p>令 g(x) = f(x) − a。解 f(x) = 0 就是找 g(x) 与水平线 y = −a 的交点。上下两图横坐标对齐，纵轴分别定标。</p>
    <dl class="ex-facts">${fact("参考线", "level")}${fact("临界 a", "critical")}${fact("交点", "roots")}</dl>
    <p class="hint">连续且严格单调的一段，只有水平线高度进入它的值域才有一个交点。相邻段共用的极值点只算一次，空心端点不计。≈ 表示近似坐标，四舍五入到小数点后八位，末尾的零省略。</p>
    <p class="hint">交点很近时，“2点”表示两个不同的交点。同色双环表示一个相切交点。标有“0 不取”时，空心圈表示缺口，实点表示缺口右侧的交点。先用导数和端点证明个数，再用二分法不断缩小所在区间求近似坐标。</p>
  </section>
  <section class="ex-part">
    <h2>四　载入例题</h2>
    <div class="ex-demos">${demos}</div>
    <div class="ex-solution" hidden></div>
  </section>
  <section class="ex-part">
    <h2>方法与易错点</h2>
    <div class="set-guide">
      <details><summary>恒成立与能成立的比较方向</summary>
        <p>要求 f ≥ 0 恒成立，用最低处检验。要求 f ≥ 0 能成立，用最高处检验。若换成 f ≤ 0，两者对调。</p>
        <p>把 ≥ 换成 > 后，若下界为 0 却取不到，仍有 f > 0 恒成立。若上界为 0 却取不到，就连 f ≥ 0 也无法实现。</p>
      </details>
      <details><summary>从切线得到不等式，怎样证明？</summary>
        <p>用函数减去在指定点的切线，得到差函数。求导并判断整段上的增减，证明差的最小值为 0，或最大值为 0。解差函数为 0 的方程，写全等号点。仅凭图像相切不能推知整段的大小关系。</p>
      </details>
      <details><summary>哪些高度值得单独讨论？</summary>
        <p>列出端点、极值点的函数值和缺口的单侧极限。直线经过它们时，交点可能出现、合并或消失。先检查定义域，再分别讨论临界值和相邻开区间。</p>
        <p>以三次式为例，最小值是 a − 2，最大值是 a + 2。若 |a| &lt; 2 有三个不同零点，若 |a| = 2 有两个，若 |a| &gt; 2 没有。范围限于 [−2, 2]。</p>
      </details>
    </div>
    <div class="ap-links"><a href="#derivative">复习切线方程</a><a href="#extrema">复习导数与最值</a></div>
  </section>
</section>`;

export const applicationsLab: Model = {
  id: "applications",
  chapter: 3,
  section: "第三节",
  topic: "导数综合应用",
  title: "导数综合应用实验室",
  description: "移动水平线，比较恒成立与能成立，追踪零点怎样合并或消失。",
  preview() {
    const m = analyzeApplication("cubic", 0.8);
    return applicationPlot(applicationFrame(242, 154, m, "base", true), m);
  },
  mount(root, example) {
    root.innerHTML = html;
    const find = (s: string) => root.querySelector<HTMLElement>(s)!;
    const buttons = (s: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>(s));
    const node = find(".ap-plot"),
      data = root.querySelectorAll<HTMLElement>("[data-ap]");
    const presets = buttons(".ap-presets button"),
      signs = buttons(".ap-compare button"),
      views = buttons(".ap-actions .segments button");
    const rows =
      root.querySelectorAll<HTMLTableRowElement>(".ap-table tbody tr");
    const demos = buttons("[data-ap-example]");
    find("#num-a").setAttribute("aria-label", "参数 a");
    find("input[type=range]").setAttribute("aria-label", "参数 a 滑块");
    let id: Application = "cubic",
      sign: Sign = "≥",
      view: Display = "base",
      model = analyzeApplication(id, 0, sign);
    const params = [0];
    let frame: ReturnType<typeof applicationFrame>;
    const plot = watchPlot(
      node,
      (width) => {
        frame = applicationFrame(width, node.clientHeight || 232, model, view);
        const hit =
          view === "base"
            ? '<span class="ap-hit" aria-hidden="true" style="top:' +
              frame.upper.Y(-model.a) +
              'px"></span>'
            : "";
        return applicationPlot(frame, model) + hit;
      },
      true,
    );
    const select = (items: HTMLButtonElement[], current: number) =>
      items.forEach((b, i) =>
        b.setAttribute("aria-pressed", String(current === i)),
      );
    function render() {
      model = analyzeApplication(id, params[0], sign);
      const lesson = explain(model);
      const text = {
        ...lesson,
        reference:
          view === "base"
            ? "g = f − a　｜　" + lesson.level
            : "f 与横轴　｜　y = 0",
      };
      for (const el of data) {
        const line = text[el.dataset.ap as keyof typeof text];
        if (el.textContent !== line) el.textContent = line;
      }
      select(presets, applicationIds.indexOf(id));
      select(signs, relations.indexOf(sign));
      select(views, view === "base" ? 0 : 1);
      find(".ap-locate").setAttribute(
        "aria-label",
        "下一个临界参数，可取 " + text.critical,
      );
      node.dataset.view = view;
      rows.forEach((row, i) => {
        const p = model.pieces[i];
        row.hidden = !p;
        if (!p) return;
        const { start: l, end: r, increasing: inc } = p;
        row.dataset.tone = inc ? "up" : "down";
        row.cells[0].textContent =
          (l.mark === "open" ? "(" : "[") +
          numberText(l.x) +
          ", " +
          numberText(r.x) +
          (r.mark === "open" ? ")" : "]");
        row.cells[1].textContent = inc ? "+" : "−";
        row.cells[2].textContent =
          numberText(shifted(l.y, params[0])) +
          (inc ? " ↗ " : " ↘ ") +
          numberText(shifted(r.y, params[0]));
      });
      find(".ap-table").dataset.parts = String(model.pieces.length);
      plot.render();
    }
    const replace = bindParameters(root, params, render, rules);
    presets.forEach((b, i) => {
      b.title = applications[applicationIds[i]].formula;
      b.onclick = () => {
        id = applicationIds[i];
        render();
      };
    });
    signs.forEach(
      (b, i) =>
        (b.onclick = () => {
          sign = relations[i];
          render();
        }),
    );
    views.forEach(
      (b, i) =>
        (b.onclick = () => {
          view = i === 0 ? "base" : "shifted";
          render();
        }),
    );
    find(".ap-locate").onclick = () => {
      const next = model.critical.find((n) => n > model.a) ?? model.critical[0];
      replace([next]);
    };
    function load(i: number) {
      const lesson = applicationsExamples[i];
      id = lesson.id;
      sign = lesson.sign;
      view = "base";
      replace([lesson.a]);
      const box = find(".ex-solution");
      box.hidden = false;
      const title = document.createElement("h3"),
        list = document.createElement("ol");
      title.textContent = lesson.title;
      for (const step of lesson.steps) {
        const li = document.createElement("li");
        li.textContent = step;
        list.append(li);
      }
      box.replaceChildren(title, list);
    }
    demos.forEach((b, i) => (b.onclick = () => load(i)));
    find(".reset").onclick = () => {
      id = "cubic";
      sign = "≥";
      view = "base";
      find(".ex-solution").hidden = true;
      replace();
    };
    let drag:
      { id: number; start: number; a: number; scale: number } | undefined;
    const finish = () => {
      if (drag && node.hasPointerCapture(drag.id))
        node.releasePointerCapture(drag.id);
      drag = undefined;
    };
    node.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || view !== "base") return;
      const r = node.querySelector("svg")!.getBoundingClientRect(),
        scale = frame.height / r.height;
      if (Math.abs((e.clientY - r.top) * scale - frame.upper.Y(-model.a)) > 24)
        return;
      node.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        start: e.clientY,
        a: model.a,
        scale: scale / frame.upper.sy,
      };
    };
    node.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const n = Math.max(
        -6,
        Math.min(
          6,
          Math.round((drag.a + (e.clientY - drag.start) * drag.scale) * 20) /
            20,
        ),
      );
      if (n !== model.a) replace([n]);
    };
    node.onpointerup =
      node.onpointercancel =
      node.onlostpointercapture =
        finish;
    const index = applicationsExamples.findIndex((e) => e.example === example);
    if (index >= 0) load(index);
    else render();
    return () => {
      finish();
      plot.dispose();
    };
  },
};
