import { extremaExamples, extremaNotes } from "../content.ts";
import { families, type Family } from "../math/extrema.ts";
import { validParameter } from "../math/derivative.ts";
import { icon } from "./icons.ts";
import { segments } from "./controls.ts";
import { parameterInputs, type ParameterRules } from "./parameters.ts";

export const choices = Object.keys(families) as Family[];
export const parameterRules: ParameterRules = {
  signed: true,
  range: (n) => [
    -4,
    4,
    !validParameter(n) ? "any" : Number.isInteger(n * 10) ? 0.1 : 0.000001,
  ],
  accepts: (n) => validParameter(n),
  error: "限 ±4，最多六位小数。",
};
const defaults = [...families.cubic.initial];
const read = (key: string) =>
  '<span class="readout" data-ex="' + key + '"></span>';
const fact = (name: string, key: string) =>
  "<div><dt>" + name + "</dt><dd>" + read(key) + "</dd></div>";
const guide = extremaNotes
  .map(
    ({ title, lines }) =>
      "<details><summary>" +
      title +
      "</summary>" +
      lines.map((t) => "<p>" + t + "</p>").join("") +
      "</details>",
  )
  .join("");
const demos = extremaExamples
  .map(
    ({ title }, i) =>
      '<button data-demo="' +
      i +
      '"><b>例 ' +
      (i + 1) +
      "</b><span>" +
      title +
      "</span>" +
      icon("play") +
      "</button>",
  )
  .join("");
function table(id: string, label: string, cols: string[], count: number) {
  const cells = "<td></td>".repeat(cols.length);
  return (
    '<table class="ex-table ex-' +
    id +
    '" aria-label="' +
    label +
    '"><thead><tr>' +
    cols.map((s) => '<th scope="col">' + s + "</th>").join("") +
    "</tr></thead><tbody>" +
    ("<tr>" + cells + "</tr>").repeat(count) +
    `</tbody><tfoot><tr><td colspan="${cols.length}"><b>试一试</b><span data-ex="${id === "signs" ? "signCheck" : "rangeCheck"}"></span></td></tr></tfoot></table>`
  );
}

export const extremaMarkup = `<section class="board ex-board">
  <div class="toolbar">
    <h2 class="ex-formulas">${read("formula")}${read("rule")}</h2>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot ex-plot"></div>
  <div class="ex-legend">
    <span>↗ 递增</span><span>↘ 递减</span><span>┊观察点</span><span>选定范围</span>
  </div>
  <dl class="ex-values" role="status" aria-atomic="true">
    ${fact("观察点 x", "x")}${fact("f(x)", "y")}${fact("f′(x)", "slope")}
  </dl>
</section>
<section class="panel ex-panel">
  <div class="ex-presets" role="group" aria-label="函数预设">${segments(
    choices.map((k) => families[k].name),
    choices.indexOf("cubic"),
  )}</div>
  ${parameterInputs(defaults.slice(0, 2), "ax", undefined, parameterRules)}
  <div class="ex-views" role="group" aria-label="图板显示">${segments(["双图联动", "原函数", "导函数"], 0)}
    <button class="ex-locate" aria-label="定位下一个分界点">分界点</button>
  </div>
  <div class="coeff-note">
    <div role="alert" class="error readout"></div>
    <p class="hint readout" data-ex="notice"></p>
  </div>
  <section class="ex-part ex-analysis">
    <h2>一　判号与单调性</h2>
    <dl class="ex-facts">${fact("定义域", "domain")}${fact("导数零点", "roots")}</dl>
    ${table("signs", "单调性分析表", ["区间或点 x", "f′(x)", "f(x) 与趋势"], 7)}
    <dl class="ex-facts ex-trends">${fact("递增区间", "increasing")}${fact("递减区间", "decreasing")}</dl>
    ${read("proof")}
    <p class="hint">横拖任一图移动观察点，表中同步标出所在行。点“分界点”可依次定位窗口内的零点、折点或缺口。两图共用横坐标，纵轴各自定标。</p>
  </section>
  <section class="ex-part ex-range">
    <h2>二　闭区间最值</h2>
    <p class="hint readout" id="ex-range-help">用 u、v 指定两个端点，先取闭区间与定义域的交集。参数均限 ±4，可输入六位小数。</p>
    ${parameterInputs(defaults.slice(2), "uv", undefined, parameterRules)}
    <dl class="ex-facts">${fact("指定区间", "range")}${fact("有效范围", "scope")}</dl>
    ${table("comparisons", "最值候选点比较表", ["来源", "x", "f(x)", "比较"], 5)}
    <dl class="ex-facts ex-bounds">${fact("最大值", "max")}${fact("最小值", "min")}</dl>
    ${read("reason")}
    <p class="hint">“均取”表示同时取得最大值与最小值。≈ 标记近似读数，比较采用舍入前的数学关系。</p>
  </section>
  <section class="ex-part">
    <h2>三　载入例题</h2>
    <div class="ex-demos">${demos}</div>
    <div class="ex-solution" hidden></div>
  </section>
  <section class="ex-part">
    <h2>方法与易错点</h2>
    <p class="hint">第三章第二节 · 教材第 67—74 页</p>
    <div class="set-guide" aria-label="导数简单应用知识速查">${guide}</div>
  </section>
</section>`;
