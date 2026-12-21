# MANHATTAN 2027 · Mathematics Superfactory

数学超级工厂 V0.1.1 · M2027-MATH-001

高中数学交互复习网站。十章目录按指定教材顺序排列。第一、二章各有一个模型，第三至十章仅有目录并标明待开发。所有计算在浏览器内完成，无服务端依赖、外部字体、统计脚本或付费 API。

## 从实验开始

| 入口 | 试一试 |
| --- | --- |
| 首页 `#home` | 查看精选实验，切换深浅主题 |
| 知识目录 `#catalog` | 展开第一章，打开动态数轴 |
| 模型工厂 `#models` | 选择集合或函数模型 |
| 方法库 `#methods` | 阅读数轴法、判别式法、配方法，跳转到实验 |
| 自由实验室 `#lab` | 在同一页面切换实验，切换后恢复默认参数 |
| 集合 `#sets` | 把 A、B 调成 [0, 2] 和 (2, 4]。闭合 B 左端，交集从 ∅ 变为 {2}。展开面板下方的知识讲解核对原因 |
| 函数 `#curve` | 从 y = x² − 2x − 3 开始，把 c 调到 1 再到 2。观察两个零点合为重根，随后消失 |

集合端点为 −10 到 10 的整数。函数系数范围为 −100 到 100，最多六位小数。根与顶点最多显示 12 位有效数字。自动视野分别缩放两轴，固定视野可能裁掉远处的零点。只有主题偏好保存在本机。没有账号、学习进度同步或三维模块。

## 本机运行

使用 Node.js 24 和 npm。在项目目录执行以下命令。

```sh
npm ci
npm run dev
```

首次浏览器测试需安装 Playwright 浏览器和系统库。Linux 上可在具备系统安装权限的环境使用下列命令。

```sh
npx playwright install --with-deps chromium webkit
npm run check
npm run preview
```

`npm test` 运行数学测试。`npm run build` 进行 TypeScript 检查并输出 dist。`npm run e2e` 在已有构建上启动本机服务器并测试。设置 CAPTURE 为项目外目录可保存截图。设置 SITE_URL 为以斜杠结尾的已发布站点根地址可执行线上回归。模拟浏览器不等于真机测试。

用 `npm run e2e -- tests/stability.spec.mjs` 可单独检查拖动过程中每帧的最大位移。新增读数时遵循[动态数值与布局稳定性规范](MODEL_GUIDE.md#动态数值与布局稳定性)。

## 发布与恢复

[独立仓库](https://github.com/Hauleon1750/manhattan-2027) · [查看测试和发布记录](https://github.com/Hauleon1750/manhattan-2027/actions/workflows/pages.yml)

首次发布需要仓库写入权限、允许上传工作流，并在 Pages 中启用 GitHub Actions 来源。目标地址和配置文件均不能作为部署成功的凭据。

`.github/workflows/pages.yml` 对主分支和指向主分支的拉取请求进行测试。只有主分支推送或在主分支手动触发的成功构建才可发布。发布后读取 revision.txt 核对 SHA，校验线上首页与测试构建的 SHA-256 一致，再执行 WebKit 与 Chromium 移动端回归。发布前测试失败不触及线上版本。发布后验收失败会尝试恢复最近一次成功主分支运行的构建包并复核版本。首次部署、构建包已过期、权限或平台故障都可能导致无法自动恢复。构建包设置保留 30 天，受仓库策略约束。

若需人工恢复，先在 Actions 中核实上一个通过线上验证的 SHA。在主分支上用 git revert 撤回故障提交并重新通过完整检查。禁止强推覆盖历史。仅有静态站点托管时，直接发布已验证的 dist 目录。Vite 使用相对路径，适合 Pages 项目子目录。

## 维护

参见 [工程约定](AGENTS.md)、[设计](DESIGN.md)、[架构](ARCHITECTURE.md)、[接入指南](MODEL_GUIDE.md)、[路线图](ROADMAP.md) 和 [更新记录](CHANGELOG.md)。
