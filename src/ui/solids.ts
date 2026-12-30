import { solidsExamples } from "../lessons/solids.ts";
import { solidsData, type SolidId } from "../math/solids.ts";
import { icon } from "./icons.ts";
import { segments, slider } from "./controls.ts";
import { parameterInputs, type ParameterRules } from "./parameters.ts";
import "./solids.css";

export const solidChoices = Object.keys(solidsData) as SolidId[];
export const sizeRules: ParameterRules = {
  signed: false,
  range: (n) =>
    n >= 0.1 && Number.isInteger(n * 10)
      ? [0.1, Math.max(10, Math.ceil(n)), 0.1]
      : [0.000001, Math.max(10, Math.ceil(n)), 0.000001],
  accepts: (n) => n >= 0.000001 && n <= 100,
  error: "限正数至 100，最多六位小数。",
};
const demos = solidsExamples
  .map(
    (d, i) =>
      '<button data-sl-demo="' +
      i +
      '"><b>例 ' +
      (i + 1) +
      "</b><span>" +
      d.title +
      "</span>" +
      icon("play") +
      "</button>",
  )
  .join("");
const group = (label: string, klass: string, names: string[], active = 0) =>
  '<div class="sl-' +
  klass +
  '" role="group" aria-label="' +
  label +
  '">' +
  segments(names, active) +
  "</div>";
const info = (key: string) =>
  '<span class="readout sl-' + key + '" data-sl-read="' + key + '"></span>';
const help = [
  [
    "怎样读三视图？",
    "正视、侧视、俯视分别沿前后、左右、上下方向观察。选择正交投影并保持相同比例，核对正视与俯视的长、正视与侧视的高、侧视与俯视的宽。",
    "透视投影让近处的物体看起来更大。屏幕上两条线相交或重合，不能证明空间中也相交或重合。点名之间的间隔点表示它们投影重合或很近。",
  ],
  [
    "底面、侧面和高怎么找？",
    "柱体和台体有两个平行的底面，锥体有一个底面和一个顶点。除底面以外的各面合称侧面。高要沿垂直于底面的方向量。",
    "这里 B 表示一个底面积，S 是所有面的总面积，V 是占据空间的大小。长度用同一单位，面积用平方单位，体积用立方单位。",
  ],
  [
    "展开图和母线有什么关系？",
    "把圆柱、圆锥或圆台沿轴截开，截面一侧边所在的线段就是母线。沿母线剪开侧面再摊平，母线长与边界弧长都不变。",
    "展开时圆形底面仅保留一个连接点。曲面与折线的颜色用于辨认对应部分。已经剪开的顶点只标记一份，展开姿态不用于判断原实体的遮挡关系。",
  ],
  [
    "内切球和外接球怎么判？",
    "与每个平面都相切的内切球，球心到各面的距离相等。外接球经过全部顶点，球心到各顶点的距离相等。遇到圆形底面，外接球要通过整个圆周。",
    "对圆柱、圆锥和圆台，这里只讨论同轴内切球。球心在轴上，球面与底面相切，且与侧面沿整圆相切。偏轴的球即使接触各面，也不属于这个模型。",
    "例如半径为 3、高为 4 的圆柱，半径为 2 的球若在中间高度偏离轴线 1 个单位，能同时切两底并在一点接触侧面。这不满足沿整圆相切的条件。",
    "轴截面是过旋转轴的平面截得的图形。把圆锥或圆台的问题转到这个截面里，常能用相似三角形、面积或勾股定理求半径。",
  ],
  [
    "怎样用截面积比较体积？",
    "若两个几何体等高，并且在相同高度用平行于底面的平面去截，所得截面积处处相等，则两者体积相等。这就是祖暅原理。",
    "锥体的体积等于同底等高柱体的三分之一。遇到台体，可先补成一个大锥体，再减去顶端的小锥体。",
  ],
];
const notes = help
  .map(
    ([title, ...lines]) =>
      "<details><summary>" +
      title +
      "</summary>" +
      lines.map((line) => "<p>" + line + "</p>").join("") +
      "</details>",
  )
  .join("");
export function solidsMarkup(values: number[]) {
  return `<section class="board sl-board">
    <div class="toolbar">
      <h2><span class="sl-title"></span><small class="sl-badge"></small></h2>
      <button class="reset">${icon("reset")}重置</button>
    </div>
    <div class="plot sl-plot" tabindex="0" role="group" aria-label="三维观察区" aria-describedby="sl-gestures"></div>
    ${group("观察方向", "views", ["恢复视角", "正视", "侧视", "俯视"])}
    <div class="sl-metrics" role="status" aria-atomic="true">
      <div><span>表面积 S</span>${info("area")}</div>
      <div><span>体积 V</span>${info("volume")}</div>
    </div>
  </section>
  <section class="panel sl-panel">
    ${group(
      "空间几何体",
      "choices",
      solidChoices.map((k) => solidsData[k].name),
    )}
    <div class="sl-dimensions">
      ${parameterInputs(values, "abc", ["棱长", "宽", "高"], sizeRules)}
      <div class="coeff-note">
        <div class="error readout" role="alert"></div>
        <p class="hint readout">输入 0.000001 至 100，最多六位小数。≈ 后保留至多八位有效数字。图板自动适配尺寸。</p>
      </div>
    </div>
    <section class="sl-block">
      <h2>一　观察空间关系</h2>
      ${group("投影方式", "projection", ["正交投影", "透视投影"])}
      ${group("显示图层", "layers", ["隐棱虚线", "点名", "辅助线"])}
      <div class="sl-row"><span>透明度</span>${slider("表面透明度", 38, 0, 100, 1)}<span class="sl-alpha"></span></div>
      <div class="sl-row sl-zoom"><span>缩放</span><button aria-label="缩小图形">−</button><span class="sl-scale"></span><button aria-label="放大图形">＋</button></div>
      <p class="hint" id="sl-gestures">在图内拖动旋转，双指捏合缩放。也可聚焦图板，用方向键转动，用加减键缩放。图外可滚动页面。</p>
    </section>
    <section class="sl-block">
      <h2>二　从立体到展开图</h2>
      <div class="sl-row"><span>进度</span>${slider("展开进度", 0, 0, 100, 1)}<span class="sl-progress"></span></div>
      <div class="sl-net-actions">
        <button>折好</button><button>展开</button><button>摊平</button>
      </div>
      ${info("net")}
      <p class="hint">展开时自动转向俯视。随时拖动可改变视角，配球演示会收回展开图。</p>
    </section>
    <section class="sl-block">
      <h2>三　找内切球和外接球</h2>
      ${group("球与几何体", "relations", ["单体", "内切球", "外接球"])}
      ${info("relation")}
    </section>
    <section class="sl-block sl-derivation">
      <h2>四　列式与检验</h2>
      ${info("scope")}
      <button class="sl-check sl-surface" aria-label="在图上查看表面积">${info("areaRule")}${icon("play")}</button>
      <button class="sl-check sl-volume-check" aria-label="在图上查看体积">${info("volumeRule")}${icon("play")}</button>
      ${info("auxiliary")}
      ${info("reason")}
      <p class="hint">点 S 查看展开面，点 V 回到立体并观察高。球面用大圆和半径作对照。</p>
    </section>
    <section class="sl-block">
      <h2>五　载入例题</h2>
      <div class="sl-demos">${demos}</div>
      <div class="sl-solution" hidden></div>
    </section>
    <section class="sl-block">
      <h2>方法与易错点</h2>
      <div class="set-guide" aria-label="空间几何知识速查">${notes}</div>
      <div class="sl-links"><a href="#triangle">复习解三角形</a><a href="#extrema">用导数求最值</a></div>
    </section>
  </section>`;
}
