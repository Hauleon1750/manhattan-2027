import { linesExamples, linesNotes } from "../lessons/lines.ts";
import {
  initialLines,
  type LineMode,
  type LinesInput,
  type LinesState,
} from "../math/lines.ts";
import { icon } from "./icons.ts";
import { segments } from "./controls.ts";
import { parameterInputs } from "./parameters.ts";

export const modeNames = ["线与圆", "两直线", "两圆", "作切线"];
export const samples: {
  name: string;
  mode: LineMode;
  values: Partial<LinesInput>;
}[] = [
  {
    name: "竖直线",
    mode: "lines",
    values: { ab: [-2, -2, -2, 4], mn: [3, 1, -5, 1] },
  },
  {
    name: "两线重合",
    mode: "lines",
    values: { ab: [-3, -3, 3, 3], mn: [-2, -2, 4, 4] },
  },
  {
    name: "线圆相切",
    mode: "lineCircle",
    values: { ab: [-4, 3, 4, 3], c: [0, 0, 9] },
  },
  {
    name: "过点切线",
    mode: "tangent",
    values: { ab: [3, 4, 0, 0], c: [0, 0, 9] },
  },
  { name: "同心圆", mode: "circles", values: { c: [0, 0, 25], d: [0, 0, 9] } },
  { name: "内切", mode: "circles", values: { c: [0, 0, 25], d: [2, 0, 9] } },
  { name: "外切", mode: "circles", values: { c: [0, 0, 25], d: [8, 0, 9] } },
  {
    name: "无实圆",
    mode: "lineCircle",
    values: { c: [2, -3, -1], ab: [5, -4, 5, 1] },
  },
];
const directions: { [key in LineMode]: string } = {
  lineCircle:
    "拖 A、B 改变直线。拖 C 移动圆心，拖 R 调半径。相交时 X、Y 是交点，H 是垂足。",
  lines:
    "拖 A、B 与 M、N 改变直线。开启辅助线看 A 处倾斜角与 M 在 AB 上的垂足 H。",
  circles:
    "拖 C、D 移圆心，拖 R、S 改半径。相交时 H 是公共弦中点。重叠时先点字母。",
  tangent:
    "拖 A 改变给定点，拖 C、R 改变圆。观察 A 在圆外、圆上、圆内时，切线条数怎样变化。",
};
export function lineHint(state: LinesState, limited: boolean) {
  const { mode, c, d, result } = state;
  const shapes = mode === "lines" ? [] : mode === "circles" ? [c, d] : [c];
  if (shapes.some((t) => t.q < 0n))
    return "配方右端为负时，只标配方中心。将右端改为正数后，即可拖动对应的半径点。";
  if (shapes.some((t) => t.q === 0n))
    return (
      "半径为零，圆退化成一个点。选 " +
      (c.q === 0n ? "R" : "S") +
      " 拖离中心，或输入正半径恢复实圆。"
    );
  if (
    mode === "circles" &&
    (result.kind === "internal" || result.kind === "external")
  )
    return "两圆只有一个切点 X。过 X 的公切线垂直于连心线 CD。拖 C、D 或调半径再比较。";
  if (mode === "lineCircle" && result.kind === "tangent")
    return "切点 X 与垂足 H 重合，半径 CX 垂直于 AB。拖动圆心 C，观察交点个数。";
  return limited
    ? "交点在远处。点“全景”查看交点，再次点按回到近处编辑原始点。"
    : directions[mode];
}

const read = (key: string) =>
  '<span class="readout" data-lc="' + key + '"></span>';
const note = (text: string) =>
  '<div class="coeff-note"><p role="alert" class="error readout"></p><p class="hint readout">' +
  text +
  "</p></div>";
function lineEditor(key: "ab" | "mn") {
  const [p, q] = key.toUpperCase();
  return `<section data-editor="${key}" class="lc-editor">
  <h2>${"直线 " + p + q}</h2>
  <div class="lc-rows">
    ${parameterInputs([...initialLines[key]], key === "ab" ? "xyuv" : "zwij", [p, p, q, q])}
    ${key === "ab" ? '<div class="lc-point-guide"><p>设切点为 T。半径 CT 垂直于切线，先比较 AC 与半径，再求切点。</p></div>' : ""}
  </div>${note(key === "ab" ? "坐标限 ±100，最多六位小数。点 ± 变号。" : "若两线接近平行，点“全景”可查看远处交点。")}
  </section>`;
}
function circleEditor(key: "c" | "d") {
  const center = key.toUpperCase(),
    r = key === "c" ? "r" : "s";
  const [x, y, q] = initialLines[key];
  return `<section data-editor="${key}" class="lc-editor">
    <h2>圆 ${center}</h2>
    ${parameterInputs([x, y, Math.sqrt(q)], key === "c" ? "hkr" : "pqs", [center, center, "半径"])}
    <div class="lc-units" role="group" aria-label="圆 ${center} 输入方式">${segments(["半径 " + r, "配方右端"], 0)}</div>
    ${note("半径限 0 到 10。配方右端可为负，此时无实圆。")}
  </section>`;
}
const guide = linesNotes
  .map(
    ([title, ...lines]) =>
      "<details><summary>" +
      title +
      "</summary>" +
      lines.map((t) => "<p>" + t + "</p>").join("") +
      "</details>",
  )
  .join("");
const demos = linesExamples
  .map(
    ({ title, example }) =>
      '<button data-lc-example="' +
      example +
      '"><b>例 ' +
      example +
      "</b><span>" +
      title +
      "</span>" +
      icon("play") +
      "</button>",
  )
  .join("");
const rows = Array.from(
  { length: 9 },
  () => '<div><dt></dt><dd class="readout"></dd></div>',
).join("");
export const linesMarkup = `<section class="board lc-board">
  <div class="toolbar">
    <div class="lc-tools" role="group" aria-label="图板辅助">${segments(["辅助线", "全景"], 0)}</div>
    <button class="reset">${icon("reset")}重置</button>
  </div>
  <div class="plot lc-plot"></div>
  <div class="lc-picks" role="group" aria-label="选择拖动点">${segments(["A", "B", "C", "R"], 0)}</div>
  <div class="lc-brief" role="status" aria-atomic="true">${read("status")}${read("metric")}</div>
</section>
<section class="panel lc-panel">
  <div class="lc-mode" role="group" aria-label="研究对象">${segments(modeNames, 0)}</div>
  <p class="hint readout lc-hint"></p>
  <section class="lc-stack">${lineEditor("ab")}${circleEditor("d")}</section>
  <section class="lc-stack">${circleEditor("c")}${lineEditor("mn")}</section>
  <section class="lc-part">
    <h2>临界情形</h2>
    <div class="lc-samples">${samples.map(({ name }) => "<button>" + name + "</button>").join("")}</div>
  </section>
  <section class="lc-part">
    <h2>坐标与距离</h2>
    <div class="lc-metrics">${read("distance")}${read("measure")}</div>
    <dl class="lc-points">${["x", "y", "foot"].map((key, i) => "<div><dt>" + ["X", "Y", "H"][i] + "</dt><dd>" + read(key) + "</dd></div>").join("")}</dl>
    <p class="hint">≈ 表示近似值，通常保留至多十位有效数字。交点极近时，坐标最多显示十四位有效数字，仍可能相同。应根据原式判断交点个数，不能根据图上重叠或近似读数判定相切。</p>
  </section>
  <section class="lc-part">
    <h2>方程对照</h2>
    <dl class="lc-formulas">${rows}</dl>
  </section>
  <section class="lc-part">
    <h2>分步判断</h2>
    <ol class="lc-proof"><li>${read("first")}</li><li>${read("second")}</li><li>${read("third")}</li></ol>
  </section>
  <section class="lc-part">
    <h2>载入例题</h2>
    <div class="lc-demos">${demos}</div>
    <div class="lc-solution" hidden></div>
  </section>
  <section class="lc-part">
    <h2>知识速查与易错点</h2>
    <div class="set-guide" aria-label="直线与圆知识速查">${guide}</div>
    <div class="lc-links"><a href="#dot-product">数量积与垂直</a><a href="#curve">二次方程与零点</a></div>
  </section>
</section>`;
