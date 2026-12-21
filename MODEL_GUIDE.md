# 新增模型和方法

## 接入位置

1. 在 src/content.ts 确认章节，chapter 使用从 1 开始的教材序号。不要为已有章节创建别名。
2. 在 src/math 新增纯计算函数。先在 tests/*.test.mjs 定义正常值、退化情况、无解、非法输入策略与极限值。Node 测试导入源文件时写全 .ts 后缀。
3. 在 src/draw 实现绘图。优先复用 svg、line、dot 和 label。用 CSS 变量响应主题。宽度来自容器，避免依赖固定手机宽度。
4. 在 src/models 实现 Model 并加入 src/models/index.ts 的 models 数组。路由、实验卡、目录和自由实验室由注册表生成。id 只用英文小写和短横线，不得占用 home、catalog、models、methods、lab 或现有模型 ID。
5. 向 src/content.ts 的 methods 添加 title、model 和 steps。model 必须等于已注册的 id。解题步骤应有适用条件和一个可在实验中复现的例子。
6. 在 tests/mobile.spec.mjs 覆盖入口、一次操作、一次退化、重置和旋转。新增模型时把依赖固定数量或位置的测试调整为按目标选择。更新 README、路线图与变更记录。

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
      <section class="panel">${slider("斜率", k, -5, 5, 0.1)}<output></output></section>`;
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

## 检查清单

- 计算结果不依赖控件所在位置和 SVG 像素。所有舍入限于显示层。
- 在 root 内查找控件。若使用全局监听、定时器或渲染循环，返回统一清理函数。
- 用户输入以文本节点显示。图形有中文名称和等价数值。拖动有按钮、滑块或数字输入替代。
- 新题型先明确参数、合法域、答案判定和错误解释。需要多个变体时拆成独立数据，不复制页面。尚未实现的内容不进入可运行模型列表。
