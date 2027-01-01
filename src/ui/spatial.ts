import { spatialExamples } from "../lessons/spatial.ts";
import { pointKeys, type SpatialMode } from "../math/spatial.ts";
import { segments } from "./controls.ts";
import { icon } from "./icons.ts";
import { parameterInputs } from "./parameters.ts";
import "./spatial.css";

export const spatialModes = {
  vectors: {
    name: "向量运算",
    hint: "取 u = B − A，v = C − A。选择运算，或调节 λ 观察数乘。",
    tools: ["相加", "相减", "数乘", "点积"],
  },
  lines: {
    name: "两直线",
    hint: "比较 AB 与 PQ。选择示例，再移动端点，观察位置与夹角。",
    tools: ["平行", "相交", "异面", "重合"],
  },
  linePlane: {
    name: "线面角",
    hint: "比较直线 PQ 与平面 α（ABC）。选择示例，观察垂足 K、L。",
    tools: ["平行", "垂直", "斜交", "面内"],
  },
  planes: {
    name: "两平面",
    hint: "比较 α（ABC）与 β（PQR）。选择示例，观察两法向量。",
    tools: ["平行", "垂直", "斜交", "重合"],
  },
  dihedral: {
    name: "二面角",
    hint: "指定二面角 C−AB−P，棱为 AB。选择示例，观察截面内的两条射线。",
    tools: ["锐角", "直角", "钝角", "平角"],
  },
  distance: {
    name: "求距离",
    hint: "从 P 向 AB 和 α（ABC）作垂线。选择示例，观察垂足 H、K。",
    tools: ["在线", "面内", "面外", "延长线"],
  },
} as const satisfies Record<
  SpatialMode,
  { name: string; hint: string; tools: readonly string[] }
>;
export const spatialKeys = Object.keys(spatialModes) as SpatialMode[];
const help = [
  [
    "空间坐标与向量怎样读？",
    "坐标原点记作 O。x、y、z 轴两两垂直，长度单位相同。格线随投影变化，透视图上相等的长度也可能看起来不同。正视时朝 y 轴正向看，俯视时朝 z 轴负向看。图上投影重叠的点名会用间隔点合写，空间中它们未必重合。",
    "点 A 记录位置，从 A 到 B 的向量记录位移，写作 u = B − A。向量相加、相减、数乘，依次对三个分量进行同样的运算。相减时 u − v 是从 C 到 B 的向量。负数数乘把非零向量反向，长度乘以系数的绝对值。",
  ],
  [
    "怎样求长度与向量夹角？",
    "模就是向量的长度。在水平面内用一次勾股定理，再把高度加进去，得到 |u| = √(u₁² + u₂² + u₃²)。",
    "数量积也叫点积。u·v = u₁v₁ + u₂v₂ + u₃v₃。当两个向量均非零时，u·v = |u||v| cos θ，夹角 θ 在 [0°,180°] 内。点积为负意味着钝角或反向。有零向量时点积虽为 0，但夹角无定义。",
  ],
  [
    "怎样从三个点找法向量？",
    "平面 α 由不共线的 A、B、C 确定。若有重合点，或 C 在 AB 上，过这些点的平面有无数个。先排除这种情况，再设 n = (a,b,c)。",
    "令 u = B − A，v = C − A，解 n·u = 0 和 n·v = 0，取一组非零解。n 同时垂直于两条相交直线，所以垂直于 α，称为法向量。它不唯一，任意非零倍数都可用。图上法向箭头只表示方向。",
  ],
  [
    "异面直线怎样判断与求角？",
    "不同的两点决定一条直线，方向向量可取终点减起点。u = B − A 和 w = Q − P 若共线，检查 P 是否在 AB 上，区分重合与平行。",
    "若不共线，取非零 r 使 r·u = r·w = 0。过 A 作法向量为 r 的平面，AB 一定在面内。若 (P − A)·r = 0，则 PQ 也在面内，两线相交。否则 PQ 在面外且平行于该平面，两线异面。",
    "平移一条直线，使两线相交。所成角 θ 满足 cos θ = |u·w|/(|u||w|)。一般直线方向的小夹角为 [0°,90°]，异面直线不能平行，因此范围是 (0°,90°]。",
  ],
  [
    "线面角为什么用正弦？",
    "直线 PQ 的方向记为 w，平面 α 的法向量记为 n。线面角在 [0°,90°] 内。斜线与它在平面上的正射影成角 θ，这个角与斜线、法线所成的小夹角互余。",
    "所以 sin θ = |w·n|/(|w||n|)。若 w 与 n 共线，线面垂直，射影为一点。若 w·n = 0，则要继续检查 P 的位置，区分平行与包含。垂足 K、L 是 P、Q 沿法线方向投到 α 上的点。",
  ],
  [
    "两平面夹角与二面角有何不同？",
    "α 与 β 的法向量记为 n 与 m。两面的小夹角在 [0°,90°] 内，用 cos θ = |n·m|/(|n||m|)。法向量共线时检查 P 是否在 α 上，排除重合后才能判两面平行。法向量垂直时两面垂直。",
    "二面角 C−AB−P 以 AB 为棱，由 C、P 所在的两个半平面指定。过棱上同一点向两侧分别作垂直于棱的射线，求射线的夹角，保留点积符号。范围为 [0°,180°]，同侧重合取 0°，共面反侧取 180°。若 C 或 P 在棱上，无法指定相应半平面。",
  ],
  [
    "垂足怎么求？如何验算距离？",
    "点线距离先设 H = A + t u。令 (P − H)·u = 0，得 t = [(P − A)·u]/|u|²。把 t 代回就能求 PH。t 小于 0 或大于 1 表示 H 在线段延长线上。若 t 在 −100 到 100 之间且最多有六位小数，可令 λ = t，让辅助点 T = A + λu 移到 H。否则用原式验算垂直关系，不能凭近似读数认定两点重合。",
    "点面距离沿单位法向量 n/|n| 作标量投影，取绝对值得 PK = |(P − A)·n|/|n|。投影向量要再乘单位法向量，保留正负号。从 P 减去这个向量就是垂足 K。垂足可在三角形外，点已在目标上时距离为 0。",
  ],
  [
    "几何法和向量法怎么选？",
    "有正方体、直角三角形或已知垂足时，先试平移、找截面或勾股定理。坐标较清楚时，先选互相垂直的三条轴，写方向向量或法向量，再列数量积方程。",
    "证明题要补齐定线、定面的条件和排除重合的步骤。最后代回垂直或平行条件，核对夹角范围和距离单位。试载入例 3、4、6、8、9，用两种解法互相验证。",
  ],
];
const group = (
  key: string,
  label: string,
  items: readonly string[],
  active = 0,
) =>
  '<div class="sv-' +
  key +
  '" role="group" aria-label="' +
  label +
  '">' +
  segments(items, active) +
  "</div>";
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
const examples = spatialExamples
  .map(
    (item, i) =>
      "<button><b>例 " +
      (i + 1) +
      "</b><span>" +
      item.title +
      "</span>" +
      icon("play") +
      "</button>",
  )
  .join("");
export function spatialMarkup(values: number[]) {
  return `<section class="board sv-board">
      <div class="toolbar">
        <h2><span class="sv-title"></span><small class="sv-unit"></small></h2>
        <button class="reset">${icon("reset")}重置</button>
      </div>
      <div class="plot sv-plot" tabindex="0" role="group" aria-label="空间向量图板" aria-describedby="sv-move"></div>
      ${group("views", "观察方向", ["恢复视角", "正视", "侧视", "俯视"])}
      <div class="sv-metrics" role="status" aria-atomic="true">
        <span class="readout sv-result"></span><span class="readout sv-detail"></span>
      </div>
    </section>
    <section class="panel sv-panel">
      ${group(
        "modes",
        "研究对象",
        spatialKeys.map((k) => spatialModes[k].name),
      )}
      <p class="hint readout sv-intro"></p>
      ${group("tools", "向量运算", spatialModes.vectors.tools)}
      <div class="sv-selection"><h2>调整点 <span class="sv-current"></span></h2><span>可直接拖动图上的点</span></div>
      ${group("points", "选择要移动的点", pointKeys, 1)}
      <div class="sv-fields">
        ${parameterInputs(values, "xyzλ")}
        <div class="coeff-note">
          <div class="error readout" role="alert"></div>
          <p class="hint readout">−100 至 100，最多六位小数。± 用于变号。灰色点未参与当前计算。</p>
        </div>
      </div>
      <section class="sv-block sv-proof">
        <h2>分步计算与判断</h2>
        <div class="sv-steps">${Array.from({ length: 6 }, (_, i) => "<section><h3><span>0" + (i + 1) + '</span><b></b></h3><p class="readout"></p></section>').join("")}</div>
        <p class="hint">≈ 后保留至多七位有效数字。位置和角的分类使用原始坐标。过远的交点只列坐标。</p>
        <button class="sv-compare">回到图板查看辅助线${icon("play")}</button>
      </section>
      <section class="sv-block">
        <h2>视角与辅助线</h2>
        ${group("projection", "投影方式", ["正交投影", "透视投影"])}
        ${group("layers", "图层", ["坐标轴", "点名", "辅助线"])}
        <div class="sv-zoom">缩放<button aria-label="缩小图形">−</button><span class="sv-scale"></span><button aria-label="放大图形">＋</button></div>
        <p class="hint" id="sv-move">拖点时沿平行屏幕的平面移动，按图板尺度保留两至六位小数。正视改 x、z，侧视改 y、z，俯视改 x、y。重合时先点选字母。拖动空白处旋转，双指缩放，图外滚动页面。键盘方向键旋转，加减键缩放。</p>
      </section>
      <section class="sv-block">
        <h2>载入例题</h2>
        <div class="sv-demos">${examples}</div><div class="sv-solution" hidden></div>
      </section>
      <section class="sv-block">
        <h2>方法与易错点</h2>
        <div class="set-guide" aria-label="空间向量知识速查">${notes}</div>
        <div class="sv-links"><a href="#vectors">平面向量</a><a href="#dot-product">数量积与投影</a><a href="#solids">空间几何体</a><a href="#sections">动态截面</a></div>
      </section>
    </section>`;
}
