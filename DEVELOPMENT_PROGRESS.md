# MANHATTAN 2027 连续建设记录

## 当前状态

- 最新正式版 V0.4.1 · main · `c172985a8d2963383126338a76a8870dc27766f8`。已核对正式版本、公开页面和 revision.txt。
- 发布工作流 [52578871358](https://github.com/Hauleon1750/manhattan-2027/actions/runs/52578871358) 成功。
- 当前开发 V0.4.2 · `dev/derivative-applications`。本次记录前的提交 `2f992908e9bb11697106868f52c2327782f52b6d`。最新开发提交可用 `git rev-parse HEAD` 与 `git ls-remote origin refs/heads/dev/derivative-applications` 交叉核对。
- 修订版通过 229/229 项单元、类型检查和生产构建，WebKit 118/118 项通过，6,448 帧最大位移 0 CSS px，正执行 Chromium 手机与桌面回归。已核实其余八个实验室的独立开发分支。九个新实验室共准备 77 道例题，各自手算或独立复核的样本数另计，不并入自动化通过数量。下一步确认完整回归后创建 V0.4.2 PR。所有后续分支继续等待前一版本正式上线。

## 接续顺序

1. V0.4.2 导数综合应用
2. V0.5.0 数列基础与动态数列
3. V0.5.1 数列求和与递推
4. V0.6.0 立体几何基础与三维绘图
5. V0.6.1 空间位置关系与动态截面
6. V0.6.2 空间向量与立体几何综合
7. V0.7.0 直线与圆
8. V0.7.1 椭圆与双曲线
9. V0.7.2 抛物线与圆锥曲线综合
10. V0.7.3 全站综合验收与教学体验

各版本使用独立分支。数列、立体几何和解析几何可分别在 dev/sequence-basics、dev/solid-geometry 和 dev/lines-circles 隔离准备。合并前同步已发布主线，按上述顺序执行全量验收、PR 检查、合并、部署与线上核验。阶段记录中的测试数字只对应实际运行范围，浏览器设备模拟不代表实体机。

## 待集成的并行分支

以下是更新本记录时的远端快照。各分支的阶段通过数、具体问题和下一步见对应链接。恢复时先核对分支是否有更新，按版本顺序集成。

| 版本 | 开发分支 | 已推送的独立检查点 |
| --- | --- | --- |
| 0.5.0 | `dev/sequence-basics` | [`def6d2c686cedf6045191cc758a07b677eec16ca`](https://github.com/Hauleon1750/manhattan-2027/blob/def6d2c686cedf6045191cc758a07b677eec16ca/DEVELOPMENT_PROGRESS.md) |
| 0.5.1 | `dev/sequence-methods` | [`b3d78be995fbc15e952805096bc37491cdd195e3`](https://github.com/Hauleon1750/manhattan-2027/blob/b3d78be995fbc15e952805096bc37491cdd195e3/DEVELOPMENT_PROGRESS.md) |
| 0.6.0 | `dev/solid-geometry` | [`cd026d66548165ca977e577dbaa14c06b0dfc7dc`](https://github.com/Hauleon1750/manhattan-2027/blob/cd026d66548165ca977e577dbaa14c06b0dfc7dc/DEVELOPMENT_PROGRESS.md) |
| 0.6.1 | `dev/spatial-sections` | [`7693a183406355c8f81ffa532ece668012433c90`](https://github.com/Hauleon1750/manhattan-2027/blob/7693a183406355c8f81ffa532ece668012433c90/DEVELOPMENT_PROGRESS.md) |
| 0.6.2 | `dev/space-vectors` | [`b90267d59cb621d8dadb4ff8349cdd5a37f353ca`](https://github.com/Hauleon1750/manhattan-2027/blob/b90267d59cb621d8dadb4ff8349cdd5a37f353ca/DEVELOPMENT_PROGRESS.md) |
| 0.7.0 | `dev/lines-circles` | [`2f1c8025f8aff806d2a014e8ce3c90f4361df503`](https://github.com/Hauleon1750/manhattan-2027/blob/2f1c8025f8aff806d2a014e8ce3c90f4361df503/DEVELOPMENT_PROGRESS.md) |
| 0.7.1 | `dev/ellipse-hyperbola` | [`0d26ea7427d4eba86ea2a1b8908edc03292df27e`](https://github.com/Hauleon1750/manhattan-2027/blob/0d26ea7427d4eba86ea2a1b8908edc03292df27e/DEVELOPMENT_PROGRESS.md) |
| 0.7.2 | `dev/parabola-chords` | [`bb8c09678a12ea4e8917c0bf5740e881a3080e5b`](https://github.com/Hauleon1750/manhattan-2027/blob/bb8c09678a12ea4e8917c0bf5740e881a3080e5b/DEVELOPMENT_PROGRESS.md) |

## 阶段记录

- **0.4.2 · 先写导数综合应用的临界参数、重根、开端点与断点测试**（上一开发提交 `0445be68aa19d039c120b08b70e1085dad374ff0`）已先建立 11 个数学用例，包含 500 组独立三角公式交叉检验和五点差分。首次运行按预期因实现模块尚不存在而未通过。下一步实现分段和临界判定，没有合并或部署。

- **0.4.2 · 按单调段与边界可取性判定五类函数的零点与不等式**（上一开发提交 `898c2d5b9382269df35a43a09021c14c2c30799e`）11/11 项专项测试及 TypeScript 检查通过。用解析分段和端点取值判定，不依赖绘图取样。接下来实现双图、参数控件与分步推导。

- **0.4.2 · 用同一横轴联动水平线、原函数和导函数并区分交点类型**（上一开发提交 `565664dbed04ec69aabbf770096a51793d8104d1`）3/3 项新增绘图测试通过，覆盖两种视图、断点、空心端点、交点投影与拖动反解。复用原有曲线裁切函数，保留旧图板显示。下一步接入教学、控件、导航和专项浏览器测试。

- **0.4.2 · 加入七道导数综合例题和恒成立、能成立的分步判断**（上一开发提交 `1a5714da2a8e8717eb39e30fcc01cea87450d94e`）已写 7 道带分析、推导、答案、易错点的可载入例题。教学读数 3/3、原有导数图板 5/5 通过。新模块目前合计 17 个单元用例，尚待界面、浏览器及完整验收。

- **0.4.2 · 接入第三章第三节图板、参数与四个学习入口，准备 V0.4.2**（上一开发提交 `66ef3af4f4a815a28e1f3debb813333dbc1e98c4`）第三章第三节的五种模型、水平线拖动、四种比较符号、临界参数定位及例题载入已接入四个学习入口。TypeScript 与生产构建成功，尚待逐帧、交互和全量验证，正式站仍为 V0.4.1。

- **0.4.2 · 验证五类导数应用的实际拖动、临界切换及四个入口**（上一开发提交 `e1a3011b57a18d11e604d58f53ad21459ae8badf`）5 个浏览器场景在 WebKit mini、Chromium Android 和桌面模拟均通过，合计 15/15。含连续触摸事件、转屏、换肤、精确输入、全部入口及 7 个可载入例题的数量核对。下一步完成所有目标宽度的逐帧检测与旧模块全量验收。

- **0.4.2 · 建立两种引擎的九宽度和双横屏逐帧验收，补全 V0.4.2 文档**（上一开发提交 `a0b839053aba0ab4492d4682288495d4c819a275`）本地 11 种视口 × 2 引擎共 889 帧，所有监测尺寸、滚动和位置的最大意外变化均为 0 CSS px，未见横向溢出。更新六份设计、架构、模型、使用与版本说明。正在执行 npm run check。

- **0.4.2 · 核对七个独立开发分支并记录 V0.4.2 全站 WebKit 验收**（上一开发提交 `436e91463323046094f65caed22572452063ea72`）WebKit 手机模拟的 118 项全站交互与布局测试完成。核对并记录已存在的 7 个并行分支，详见上表。下一步等待本次全量检查的 Chromium 部分，再提交 PR。

- **0.4.2 · 区分极值与缺口，标清极近的两个交点并保留八位小数标识**（上一开发提交 `de096673c99cb630eca611c779026a7f07ebfee7`）首轮全量通过 226 项单元、352 项浏览器，记录 21,879 帧，最大位移 0 CSS px。独立按值域核对 11,060 组判定和七道例题，语义正确。审图后将已取到的极值改为实心、标记投影重叠的不同交点，并按八位小数显示极小近似根。三项新增测试先复现缺陷，修正后导数综合应用 20/20 项专项单元通过。下一步在最终构建复核浏览器、逐帧及全站用例，随后申请合并。尚未发布。

- **0.4.2 · 记录修订版 WebKit 验收并核对八个后续实验室的远端检查点**（上一开发提交 `2f992908e9bb11697106868f52c2327782f52b6d`）修订版通过 229/229 项单元、类型检查和生产构建，WebKit 118/118 项通过，6,448 帧最大位移 0 CSS px，正执行 Chromium 手机与桌面回归。已核实其余八个实验室的独立开发分支。九个新实验室共准备 77 道例题，各自手算或独立复核的样本数另计，不并入自动化通过数量。下一步确认完整回归后创建 V0.4.2 PR。所有后续分支继续等待前一版本正式上线。
