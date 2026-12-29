# 新增模型和方法

## 接入位置

1. 在 src/content.ts 确认章节，chapter 使用从 1 开始的教材序号。不要为已有章节创建别名。
2. 在 src/math 新增纯计算函数。先在 tests/*.test.mjs 定义正常值、退化情况、无解、非法输入策略与极限值。Node 测试导入源文件时写全 .ts 后缀。
3. 在 src/draw 实现绘图。优先复用 svg、line、dot 和 label。用 CSS 变量响应主题。宽度来自容器，避免依赖固定手机宽度。
4. 在 src/models 实现 Model 并加入 src/models/index.ts 的 models 数组。路由、实验卡、目录和自由实验室由注册表生成。id 只用英文小写和短横线，不得占用 home、catalog、models、methods、lab 或现有模型 ID。
5. 向 src/content.ts 的 methods 添加 title、model 和 steps。model 必须等于已注册的 id。解题步骤应有适用条件和一个可在实验中复现的例子。
6. 在 tests/mobile.spec.mjs 覆盖入口、一次操作、一次退化、重置和旋转。新增模型时把依赖固定数量或位置的测试调整为按目标选择。更新 README、路线图与变更记录。

复用二次式时参考 `src/models/inequality.ts`。用 `coefficientInputs` 生成控件，给 `bindCoefficients` 传入本次挂载的系数副本和更新函数。解集保持为有序区间数组，先用 `appendCell` 合并，再交给 `graph` 和 `intervalRow` 绘制。一个模型有多张图时，每张图分别监听宽度，卸载时逐一调用 `dispose`。

复用多参数输入时参考 `src/models/transform.ts`。按相同顺序传入数值数组、参数符号与中文标签，使用 `parameterInputs`、`parameterNote` 和 `bindParameters`。绑定函数返回的更新器无参调用会重置，传入等长新数组会同步所有字段并只通知一次。多条曲线对照时共用一个 `coordinatePlane`，先计算能容纳全部特征点的范围，再绘制各条路径。

对于有额外约束的数值，向 `parameterInputs` 和 `bindParameters` 传入同一份 `ParameterRules`。用 `signed` 决定是否提供变号按钮，用 `range` 返回量程和步长，用 `accepts` 验证六位小数解析后的数值，`error` 提供中文提示。默认沿用原系数规则。若量程中有单个禁用刻度，滑块会按移动方向跳过一步。见 `src/models/exp-log.ts` 中的底数 1。

双点交互可参考 `src/models/properties.ts`。取点在交叉时保持原编号，计算区间时再排序。保持滑块可单独操作，让位置重合的点也能分开。用同一组分段结果绘制曲线和生成文字，断点两侧分别画路径。比较两点的读数与证明整个区间的性质要分开呈现。

角度输入参考 `src/models/trig.ts`。统一保存未取模的角度，只在判断终边与绘制曲线时选取周期。切换单位时从同一数值生成读数，避免反复解析舍入后的文本。若拖动需要纵向手势，将触摸捕获限制在图形区域，并提供能完成同样操作的滑块和输入框。

教材给出具体节次时，在模型元数据中添加可选的 `section`，如“第五节”。卡片、知识目录和模型页路径会同步显示节次。没有节次的模型继续使用原有章名和主题。

带数学符号的输入可参考 `src/models/sine.ts`。用 `ParameterRules.parseSymbol` 限定字段和语法，用 `fieldText` 回填可再次输入的文字。输入 π 分数时，滑块用 `step="any"` 接收精确值，用户拖动后才按十进制刻度取值。为符号往返、变号、无效分母、长公式和重置添加用例。

对多解几何模型，可参考 `src/math/triangle.ts` 和 `src/models/triangle.ts`。先定义各条件的字段顺序和解的顺序，区分格式错误、无解、退化和有效解。让图形、代入式和数据表共用解对象。切换条件时更新同一组输入的标签、单位和范围，减少解数时回到有效列。自由测量期间从顶点坐标计算，保留未舍入的边角值。

拖动测试可复用 `tests/geometry-actions.mjs` 中的屏幕坐标读取与指针轨迹。先检查未选顶点的数学坐标保持不动、选中顶点的读数确实变化，再测控件位置。WebKit 项目使用触控点按与鼠标拖动，Android 项目还发送连续触摸事件。对同一条件构造两个都满足约束的解，独立验证它们的方程和图上距离。

多组坐标可参考 `src/models/vectors.ts`。每组分别调用 `bindParameters`，有效输入、滑动或变号时回调能取得组内下标。批量写入、错误或撤销时下标为空。拖动端点时调用 `replace([x, y], start)` 只替换该端点的两个值，保留其他输入和错误提示。用相同的投影生成箭头与拖动控制点。重合时提供独立选择入口。

## 示例骨架

以下为接入形式，示例中的计算与绘图函数需要在相应模块实现后导入。

```ts
import { slider, watchPlot, type Model } from "../ui/controls.ts";

export const lineModel: Model = {
  id: "line",
  chapter: 2,
  topic: "函数",
  title: "直线与斜率",
  description: "改变斜率，观察直线方向。",
  preview: () => drawLine(242, 1),
  mount(root) {
    let k = 1;
    root.innerHTML = `<section class="board"><div class="plot"></div></section>
      <section class="panel">${slider("斜率", k, -5, 5, 0.1)}<output class="readout"></output></section>`;
    const input = root.querySelector("input")!;
    const plot = watchPlot(root.querySelector(".plot")!, w => drawLine(w, k));
    function update() {
      k = Number(input.value);
      root.querySelector("output")!.textContent = describeSlope(k);
      plot.render();
    }
    input.oninput = update;
    update();
    return plot.dispose;
  }
};
```

## 动态数值与布局稳定性

1. 在 `.board` 或 `.panel` 内给动态读数加 `.readout`。它按字号预留一行并留出字形空间，`output` 默认两行。用 `--lines` 指定所需行数，用 `@container` 适应分栏后的实际宽度。根据最长合法值设计，不能依赖初始值或只设置最小高度。
2. 标签和数字分开。固定按钮和端点读数的列宽，数字采用等宽数字特性。两个根可以在逗号后换行，单个根保持完整。常用宽度下所有有效数字都应直接可见。用户放大文字时允许局部滚动，禁止省略、裁切或降低计算精度来换取空间。
3. 输入值保留原精度。一次状态更新计算一次，文字和图形共享同一份解。用 `textContent` 更新读数，保留滑块和指针捕获节点。手动输入可扩展量程，拖动中保持上下限和步长不变。错误和提示共用预留区域。
4. 在 `tests/stability.spec.mjs` 复用 `measure` 和 `drag`。先定位控件，等字体和布局就绪，使用真实指针事件往返拖动。再用精确输入补足正负跨零、长小数、空集、根数变化、退化和错误恢复。旋转、主动滚动或展开讲解后重新建立基准。
5. 每帧比较全部滑块、画板、绘图区、符号数轴、分段按钮组、结果栏和面板的位置及尺寸，同时核对滚动偏移和页面高度。任何一项相对基准的最大变化须小于 0.5 CSS 像素。检查读数无溢出、控件未被替换、数值和图形确实发生变化。WebKit 与 Chromium 均覆盖手机横竖屏、深浅主题和 320 像素窄屏。

6. 多解表预留最多解数所需列，保持选项与读数节点固定。解三角形还会逐帧测量数值格、所选底边标签、公式、分步说明和整张表。极小角度使用科学记数法，测试应包含接近相切的两侧、无解与恢复、超长数值和自由拖动进入共线。

7. 向量模型同时测量坐标、系数与目标输入、法则按钮、简读、分步推导和精确分数。覆盖重合端点、负数数乘、两个零向量、极小非零差、无解和无穷多解。保留两分量同为 −0.012345 的 320 像素回归用例。

构建后用 `npm run e2e -- tests/stability.spec.mjs` 单独复测。发布前运行 `npm run check`，检查每组日志中的帧数与最大位移。

### 同一模型的多组已知量

参考 `dot-product`。若一组内的输入域不同，`ParameterRules.range` 和 `accepts` 可读取第二个参数即组内下标。初次绘制、键入校验、滑块同步和拖动都遵守同一规则。每组独立保存用户数值，切换输入方式时保留原始精度。若拖动需要改用坐标表示，首次移动才转换，并说明量化精度。

用 `VectorSketch.guides` 绘制辅助图元。把每个可见箭头的起点和终点传入 `vectorPlane`，保持横纵等比例。用 SVG 箭头尖端和已知坐标独立反算图形，不从读数字符串推回结果。临界值用精确判别式，像素阈值只影响标记的可见性。

### 复数的精确结果与周期操作

- 参考 `src/math/complex.ts`，先用原分量确定输入类型和分母是否为零，再生成精确结果、绘图坐标和教学步骤。零分母要清除旧结果并保留可编辑的原数。长分数优先在分数线后换行，读数与其容器保持稳定。用商乘除数还原被除数，并独立核对模与方向。
- 固定高度图板可用 `watchPlot(node, draw, true)` 监听容器宽高。仅当 CSS 独立决定高度时才启用，避免 SVG 更新触发自身缩放。视野切换不修改用户数据。路由卸载时停止连播并释放触摸捕获。
- 周期滑块不能只数不同的输入值。例如快速拖动 iⁿ 时，轨迹可能经过多个周期却遗漏所有余数为 3 的指数。给 `drag` 的第三个参数传入额外的相对位置，使同一次拖动覆盖每个整数刻度。复数实验逐一核对 0 到 12 和四种图形，继续使用公共的位移、溢出与节点复用检查。
- 用 `npm run e2e -- tests/stability.spec.mjs --grep 复数` 复测三组逐帧场景。除坐标与幂次面板外，覆盖精确长分数、相消、共轭、重叠点分离、零除数与恢复、连播及停止。

### 双点拖动与极限演示

- 参考 `src/math/derivative.ts`，把输入精度、采样步长与解析结果分开。零增量、缺失端点、不可导和函数断点各自建模。用五点差分独立核对光滑点的导数，再将两点代回割线，验证切线过切点。
- 在稳定的图板外层捕获指针。按下时保留 SVG 触摸目标，首次移动后再更新图形。否则 Chromium 可能在触摸中途发出 `pointercancel`。重合点提供明确的优先选取顺序，滑块和精确输入须能独立操作。
- 参考 `tests/mobile.spec.mjs` 的导数场景，用浏览器时钟逐步检查暂停、续播、切换方向与停止。以 `getBBox()` 核对点名、增量与刻度，验证应出现的标注均在图中且互不覆盖。再用真实计时器、滑块和指针轨迹运行 `npm run e2e -- tests/stability.spec.mjs --grep 导数`，同时检查页面滚动、读数溢出和控件位移。

## 检查清单

- 计算结果不依赖控件所在位置和 SVG 像素。所有舍入限于显示层。
- 在 root 内查找控件。若使用全局监听、定时器或渲染循环，返回统一清理函数。
- 用户输入以文本节点显示。图形有中文名称和等价数值。拖动有按钮、滑块或数字输入替代。
- 新题型先明确参数、合法域、答案判定和错误解释。需要多个变体时拆成独立数据，不复制页面。尚未实现的内容不进入可运行模型列表。
