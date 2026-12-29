import { sectionsExamples } from "../lessons/sections.ts";
import { sectionPreset, sectionValid, maxCutAngle } from "../math/sections.ts";
import { icon } from "./icons.ts";
import { segments, slider } from "./controls.ts";
import { parameterInputs, type ParameterRules } from "./parameters.ts";

const s = (key: string) => `<span class="readout" data-sc="${key}"></span>`;
const fact = (name: string, key: string) =>
  `<div><dt>${name}</dt><dd>${s(key)}</dd></div>`;
const group = (key: string, name: string, labels: string[], active = 0) =>
  `<div class="sc-${key}" role="group" aria-label="${name}">${segments(labels, active)}</div>`;
const turn = (part: string) =>
  `<div><label for="sc-angle-${part}">${part} 倾角</label>${slider(part + " 方向倾角", 45, -maxCutAngle, maxCutAngle, "any").replace("<input", '<input id="sc-angle-' + part + '"')}<output></output></div>`;
const picker = (label: string, key: string) =>
  `<label>${label}<select id="sc-${key}" aria-label="${label}"></select></label>`;
const theorem = (title: string, content: string) =>
  `<details><summary>${title}</summary><p>${content}</p></details>`;
const demos = sectionsExamples
  .map(
    (e, i) =>
      `<button data-sc-example="${i + 1}"><b>例 ${i + 1}</b><span>${e.title}</span>${icon("play")}</button>`,
  )
  .join("");
export const cutRules: ParameterRules = {
  signed: true,
  range: (n, i) => {
    const bound = i === 0 ? 10 : 4;
    return [-bound, bound, Math.round(n * 20) / 20 === n ? 0.05 : 0.000001];
  },
  accepts: (n, i) => sectionValid(n, i ?? 0),
  error: "h 限 ±10，u、v 限 ±4，最多六位小数。",
};
export const motionRules: ParameterRules = {
  signed: false,
  range: (n) => [0, 1, Math.round(n * 100) / 100 === n ? 0.01 : 0.000001],
  accepts: (n) => sectionValid(n, 3),
  error: "t 限 0 到 1，最多六位小数。",
};
export const scInitial = [0, 1, 1];
export const sectionsHtml = `<section class="board ex-board sc-board">
  <div class="toolbar">
    <h2 class="sc-formula"><small>截平面 α</small>${s("equation")}</h2>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot sc-plot" role="group" tabindex="0" aria-label="可旋转的立体图板，方向键旋转，加减键缩放"></div>
  <dl class="ex-values sc-numbers" role="status">
    ${fact("公共部分", "name")}${fact("面积", "area")}<div><dt data-sc="lengthName"></dt><dd>${s("length")}</dd></div>
  </dl>
  ${group("views", "图板显示", ["空间截面", "截面独显", "位置关系"])}
</section>
<section class="panel ex-panel sc-panel">
  <div class="sc-controls">
    ${group("bodies", "选择几何体", ["正方体", "长方体", "棱柱", "四棱锥", "三棱锥"])}
    <div class="sc-presets" role="group" aria-label="正方体典型切法">${Object.keys(
      sectionPreset,
    )
      .map((k) => `<button>${k}</button>`)
      .join("")}</div>
    <div class="sc-plane">
      ${parameterInputs(scInitial, "huv", undefined, cutRules)}
      <div class="coeff-note"><div class="error readout" role="alert"></div>
      <p class="hint readout">h 控制轴截距，u、v 控制倾斜。h 限 ±10，其余限 ±4。点典型切法会载入正方体。</p></div>
    </div>
    <div class="sc-axis">${group("axes", "截距所在轴", ["z 轴", "x 轴", "y 轴"])}${s("axes")}</div>
    <div class="sc-angles">${turn("u")}${turn("v")}</div>
    <p class="hint">沿公式中的两个方向调倾角，斜率取角的正切，保留六位小数。倾角范围约 ±75.96°，更陡时可换轴。图中棕色圆钮可上下拖动，空白处可旋转，双指可缩放。</p>
    <div class="sc-options">
      <button class="sc-home">复原视角</button>
      <button aria-pressed="false" class="sc-perspective">透视</button>
      <button aria-pressed="true" class="sc-labels">点名</button>
      <button aria-pressed="true" class="sc-guides">辅助线</button>
    </div>
  </div>
  <section class="ex-part">
    <h2>一　找交点，连成截面</h2>
    <dl class="ex-facts">${fact("与水平面", "angle")}${fact("所在棱", "points")}${fact("整棱和面", "coplanar")}</dl>
    <p class="sc-derivation">${s("bounds")}</p>
    <p class="hint">设一条棱的两个端点代入平面方程左边减右边分别是 d₁、d₂。若异号，从第一端走全长的 d₁/(d₁ − d₂) 就到交点。一个为零只取那个端点，两个都为零则整条棱在面内。</p>
    <table class="ex-table sc-table" aria-label="按截面顺序排列的公共点">
      <thead><tr><th>点</th><th>来源</th><th>坐标（约）</th></tr></thead>
      <tbody>${"<tr><td></td><td></td><td></td></tr>".repeat(6)}</tbody>
    </table>
    <p class="sc-derivation">${s("breakdown")}</p>
    <p class="hint">独显时把正交坐标放在截平面内，各边等比例显示。面积与长度的近似值保留七位有效数字，坐标最多保留九位小数，角度最多保留六位小数。三个方向共用长度单位，面积用平方单位。</p>
    <div class="set-guide"><details><summary>查看几何体的顶点坐标</summary><p data-sc="coords"></p></details></div>
  </section>
  <section class="ex-part">
    <h2>二　比较点、线、面</h2>
    <p class="hint">选取两条直线和参考平面 β。蓝色实线是第一条直线，棕色虚线是第二条。金色三角形标出 β 的三个定点，绿色是截平面 α。图中各线只画出一段。</p>
    <div class="sc-choices">${picker("直线 m", "m")}${picker("直线 n", "n")}${picker("平面 β", "beta")}</div>
    <div class="sc-motion">
      ${parameterInputs([0.5], "t", undefined, motionRules)}
      <div class="coeff-note"><div class="error readout" role="alert"></div><p class="hint readout">t 表示动点从起点走过的全程比例，限 0 到 1。可直接拖动图上的 P 点。</p></div>
      <div class="sc-play"><button>播放轨迹</button><button>回到起点</button><button>查看关系</button></div>
    </div>
    <dl class="ex-facts sc-relations">${fact("轨迹", "trajectory")}${fact("点与线面", "p")}${fact("两条直线", "lines")}${fact("线与面", "linePlane")}${fact("两个平面", "planes")}</dl>
    <div class="sc-explain">${s("lineReason")}${s("planeReason")}${s("betaReason")}</div>
    <p class="hint">P 随 t 在两个端点之间匀速运动。T 标记直线 m 与 α 的唯一交点，仅当交点落在所画线段上时显示。图上距离很近的点名会并排标注，判断是否重合要用未舍入的坐标和方程，不能只看近似读数。</p>
  </section>
  <section class="ex-part">
    <h2>三　判定定理与易错点</h2>
    <div class="set-guide">
      ${theorem("怎样区分异面与相交？", "在同一个平面内，不平行且不同的两直线必有交点。若两直线不平行又没有交点，它们就不共面，称为异面直线。画纸上的交叉只说明投影相交。")}
      ${theorem("怎样证明线面平行？", "先确认直线不在该平面内，再找平面内一条直线与它平行。两条直线确定的平面与原平面的交线就是找到的那条线，故待证直线不与原平面相交。")}
      ${theorem("怎样证明线面垂直？", "若一条直线垂直于一个平面内的两条相交直线，它就垂直于这个平面。两条平行线只提供一个方向，不够。垂直于平面的非零向量称为法向量，它指明平面正对的方向。")}
      ${theorem("怎样判定两平面平行或垂直？", "一个平面内有两条相交直线都平行于另一个平面，则这两个平面平行。若一个平面包含另一个平面的一条垂线，则这两个平面垂直。判断平行前要排除重合。")}
      ${theorem("怎样按顺序连接截面交点？", "截面与一个面的公共边一定同时属于这两个平面。先在同一个面内找出相邻交点，再沿共用棱进入下一个面。经过顶点时多条棱共用同一点，只记一次。")}
    </div>
  </section>
  <section class="ex-part"><h2>四　载入例题</h2>
    <div class="ex-demos">${demos}</div>
    <div class="ex-solution" hidden></div>
    <a class="sc-related" href="#solids">复习立体几何体与表面积</a>
  </section>
</section>`;
