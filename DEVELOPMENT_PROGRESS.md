# MANHATTAN 2027 连续建设记录

## 当前状态

- 最新正式版 V0.4.1 · main · `c172985a8d2963383126338a76a8870dc27766f8`。已核对正式版本、公开页面和 revision.txt。
- 发布工作流 [52578871358](https://github.com/Hauleon1750/manhattan-2027/actions/runs/52578871358) 成功。
- 当前开发 V0.4.2 · `dev/derivative-applications`。本次记录前的提交 `436e91463323046094f65caed22572452063ea72`。最新开发提交可用 `git rev-parse HEAD` 与 `git ls-remote origin refs/heads/dev/derivative-applications` 交叉核对。
- 已完成导数综合应用的数学、双图、交互、教学、四个入口及全部新增检查。226/226 单元、类型及生产构建通过。正在执行全站浏览器回归，WebKit 项目 118/118 通过，等待 Chromium 手机与桌面结果。未发现待修缺陷，尚未合入或发布。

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
| 0.5.0 | `dev/sequence-basics` | [`3a82cef26aff1398ac8d7230126f9a8db2525366`](https://github.com/Hauleon1750/manhattan-2027/blob/3a82cef26aff1398ac8d7230126f9a8db2525366/DEVELOPMENT_PROGRESS.md) |
| 0.5.1 | `dev/sequence-methods` | [`1bb7bc7b911552459c26e0114745618a79ec02c8`](https://github.com/Hauleon1750/manhattan-2027/blob/1bb7bc7b911552459c26e0114745618a79ec02c8/DEVELOPMENT_PROGRESS.md) |
| 0.6.0 | `dev/solid-geometry` | [`2577156602de0ac86a11592c32335ba8dd55e13e`](https://github.com/Hauleon1750/manhattan-2027/blob/2577156602de0ac86a11592c32335ba8dd55e13e/DEVELOPMENT_PROGRESS.md) |
| 0.6.1 | `dev/spatial-sections` | [`d7ed18f1b681b564823d619055cb1d95acdad637`](https://github.com/Hauleon1750/manhattan-2027/blob/d7ed18f1b681b564823d619055cb1d95acdad637/DEVELOPMENT_PROGRESS.md) |
| 0.6.2 | `dev/space-vectors` | [`90da14d1afdc383b25e8f515301e174e6fd4e3b5`](https://github.com/Hauleon1750/manhattan-2027/blob/90da14d1afdc383b25e8f515301e174e6fd4e3b5/DEVELOPMENT_PROGRESS.md) |
| 0.7.0 | `dev/lines-circles` | [`eba18654089c6ecbca93227932440585f91870e8`](https://github.com/Hauleon1750/manhattan-2027/blob/eba18654089c6ecbca93227932440585f91870e8/DEVELOPMENT_PROGRESS.md) |
| 0.7.1 | `dev/ellipse-hyperbola` | [`8f2aab49d4b26f85204ab8ea1da916759081f5d9`](https://github.com/Hauleon1750/manhattan-2027/blob/8f2aab49d4b26f85204ab8ea1da916759081f5d9/DEVELOPMENT_PROGRESS.md) |

## 阶段记录

- **0.4.2 · 先写导数综合应用的临界参数、重根、开端点与断点测试**（上一开发提交 `0445be68aa19d039c120b08b70e1085dad374ff0`）已先建立 11 个数学用例，包含 500 组独立三角公式交叉检验和五点差分。首次运行按预期因实现模块尚不存在而未通过。下一步实现分段和临界判定，没有合并或部署。

- **0.4.2 · 按单调段与边界可取性判定五类函数的零点与不等式**（上一开发提交 `898c2d5b9382269df35a43a09021c14c2c30799e`）11/11 项专项测试及 TypeScript 检查通过。用解析分段和端点取值判定，不依赖绘图取样。接下来实现双图、参数控件与分步推导。

- **0.4.2 · 用同一横轴联动水平线、原函数和导函数并区分交点类型**（上一开发提交 `565664dbed04ec69aabbf770096a51793d8104d1`）3/3 项新增绘图测试通过，覆盖两种视图、断点、空心端点、交点投影与拖动反解。复用原有曲线裁切函数，保留旧图板显示。下一步接入教学、控件、导航和专项浏览器测试。

- **0.4.2 · 加入七道导数综合例题和恒成立、能成立的分步判断**（上一开发提交 `1a5714da2a8e8717eb39e30fcc01cea87450d94e`）已写 7 道带分析、推导、答案、易错点的可载入例题。教学读数 3/3、原有导数图板 5/5 通过。新模块目前合计 17 个单元用例，尚待界面、浏览器及完整验收。

- **0.4.2 · 接入第三章第三节图板、参数与四个学习入口，准备 V0.4.2**（上一开发提交 `66ef3af4f4a815a28e1f3debb813333dbc1e98c4`）第三章第三节的五种模型、水平线拖动、四种比较符号、临界参数定位及例题载入已接入四个学习入口。TypeScript 与生产构建成功，尚待逐帧、交互和全量验证，正式站仍为 V0.4.1。

- **0.4.2 · 验证五类导数应用的实际拖动、临界切换及四个入口**（上一开发提交 `e1a3011b57a18d11e604d58f53ad21459ae8badf`）5 个浏览器场景在 WebKit mini、Chromium Android 和桌面模拟均通过，合计 15/15。含连续触摸事件、转屏、换肤、精确输入、全部入口及 7 个可载入例题的数量核对。下一步完成所有目标宽度的逐帧检测与旧模块全量验收。

- **0.4.2 · 建立两种引擎的九宽度和双横屏逐帧验收，补全 V0.4.2 文档**（上一开发提交 `a0b839053aba0ab4492d4682288495d4c819a275`）本地 11 种视口 × 2 引擎共 889 帧，所有监测尺寸、滚动和位置的最大意外变化均为 0 CSS px，未见横向溢出。更新六份设计、架构、模型、使用与版本说明。正在执行 npm run check。

- **0.4.2 · 核对七个独立开发分支并记录 V0.4.2 全站 WebKit 验收**（上一开发提交 `436e91463323046094f65caed22572452063ea72`）WebKit 手机模拟的 118 项全站交互与布局测试完成。核对并记录已存在的 7 个并行分支，详见上表。下一步等待本次全量检查的 Chromium 部分，再提交 PR。
