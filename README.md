<h1 align="center"><img src="public/mark.svg" width="34" alt=""> RiboTrust</h1>

<p align="center"><strong>蛋白质–RNA 复合物的三维探索与置信度复核</strong></p>

<p align="center">
  <a href="https://github.com/mathMing/RiboTrust/actions/workflows/ci.yml"><img alt="主分支持续集成" src="https://github.com/mathMing/RiboTrust/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/mathMing/RiboTrust/releases/latest"><img alt="最新发布版本" src="https://img.shields.io/github/v/release/mathMing/RiboTrust?color=177769"></a>
</p>

<p align="center">
  <a href="https://8.133.201.236:8443/"><strong>在线体验</strong></a> ·
  <a href="https://8.133.201.236:8443/assistant"><strong>在线 AI 复核问答</strong></a> ·
  <a href="https://github.com/mathMing/RiboTrust/releases/download/v0.1.2/RiboTrust-Mandarin.mp4"><strong>下载两分钟演示</strong></a> ·
  <a href="https://github.com/mathMing/RiboTrust/releases/download/v0.1.2/RiboTrust-Mandarin.srt">中文字幕</a> ·
  <a href="#科研结果">科研结果</a> ·
  <a href="#参赛经历">参赛经历</a> ·
  <a href="#本地运行">本地运行</a>
</p>

[![RiboTrust 三维工作台入口，青色为蛋白质，紫色为 RNA](docs/images/banner.png)](https://8.133.201.236:8443/workbench?id=1URN)

**如果只能复核一半的预测结构，应该先看哪些？** RiboTrust 用公开的 AlphaFold 3 预测结果比较复核名单，再用独立的三维样例演示如何定位残基、记录判断和生成报告。

> 在线版通过 HTTPS 免登录访问，仅提供公开样例和只读数据。三维交互需要 WebGL 2，设备不支持时可下载上方普通话演示。保存复核记录请使用本机版。

## [在线提问](https://8.133.201.236:8443/assistant)

试问“五年合计，50% 预算下还漏查了多少个失败目标？” 页面会显示 **59 个**，并列出计算过程（181 − 122）、对应年份和复核名单的召回率。支持 5 个年份、3 档预算和 10 项指标。

问答服务从年度汇总检索数据，由 Qwen2.5-0.5B-Instruct 量化模型提取数字，程序再核对计算值。模型原文和校验状态可以展开查看。问题只用于当次查询，服务不访问私人工作区。[部署与本地运行](assistant/README.md)

## 用 1URN 走完一次复核

[1URN](https://www.rcsb.org/structure/1URN) 是 U1A 蛋白与 RNA 发夹的实验结构。打开下方示例，可以从一处风险提示追踪到具体的残基。

| ① 查看复合物 | ② 定位 B 链第 23 位赖氨酸 |
| :--- | :--- |
| [![1URN 三维工作台与链序列](docs/images/workbench.png)](docs/images/workbench.png) | [![热图选中 B 链 LYS 23，三维视图同步聚焦](docs/images/heatmap.png)](docs/images/heatmap.png) |
| [打开三维工作台](https://8.133.201.236:8443/workbench?id=1URN)，旋转结构，切换丝带、球棍和空间填充。 | [打开残基热图](https://8.133.201.236:8443/heatmap?id=1URN&site=B-23)，查看选中的 LYS 23 和周围结构。 |

**③ 记录与导出**　从[复核队列](https://8.133.201.236:8443/review?id=1URN&site=B-23)查看该位点的邻近残基。在本机版保存判断后，可在[报告页](https://8.133.201.236:8443/reports?id=1URN)导出 HTML 或打印为 PDF。

还可以[并排对比两份结构](https://8.133.201.236:8443/compare)，联动旋转和缩放。视角同步不会自动对齐坐标。

三维坐标、链和残基编号来自 PDB。[AI 评估](https://8.133.201.236:8443/assessment?id=1URN)与热图中的风险分数为**模拟数据**，仅用于三个内置样例。平台不对上传文件运行结构预测或置信度推理。

## 科研结果

[打开科研证据页](https://8.133.201.236:8443/research) · [查看回测方法与对照实验](docs/research.md) · [查看年度数据](lib/research.json) · [原始数据来源](https://doi.org/10.5281/zenodo.23870599)

### 同样复核 141 个目标，能少漏查多少个？

回测包含五个存档年度的 **286 个预测目标**。其中 181 个目标的最差蛋白质–RNA 界面 iRMSD 超过 4 Å，按本实验标准判为失败。每年先按 RNA 链平均 ipTM 从低到高选满名额，再在 ipTM 与 RNA 平均 pLDDT 排序有分歧的目标之间换位。

| 复核预算 | 复核名额 | 原名单检出 | 换位后检出 | 漏查变化 |
| ---: | ---: | ---: | ---: | ---: |
| 20% | 55 | 53 | 55 | 128 → 126 |
| **50%** | **141** | **118** | **122** | **63 → 59** |
| 70% | 198 | 145 | 151 | 36 → 30 |

50% 预算下，12 次换位找回 9 个失败目标，同时换出了 5 个失败目标，**净增检出 4 个**。净增的 95% 簇重抽样区间为 −1 至 14 个，包含零。同样换位 12 次，从全体候选中换位的逻辑回归净增 5 个。现有结果还不能证明分歧策略稳定优于基线。

名额按年度分别向下取整。以上数字来自公开预测评分的回顾性分析，独立外部验证尚未完成。页面展示固定汇总数据，与上方模拟复核样例相互独立。

## 参赛经历

第四届世界科学智能大赛「生物结构预测赛道：RNA-蛋白复合物结构预测」共有 3,475 支队伍参赛。**pre 队（段明达）获初赛第 44 名**。参赛排名与本项目的复核回测分别统计。

<p align="center">
  <a href="docs/images/world-ai4s-pre-certificate.png"><img src="docs/images/world-ai4s-pre-certificate.png" width="216" alt="第四届世界科学智能大赛参赛证明，pre 队初赛第 44 名"></a><br>
  <a href="docs/images/world-ai4s-pre-certificate.png">查看参赛证明原图</a>
</p>

## 本地运行

推荐使用 **Node.js 22.20、npm 10** 和支持 **WebGL 2** 的浏览器。主分支包含科研证据页，早期发布包功能有所不同。

**Windows**　[下载当前主分支源码](https://github.com/mathMing/RiboTrust/archive/refs/heads/main.zip)，解压后双击 [`start-local.cmd`](start-local.cmd)。首次运行会安装依赖并构建，显示 Ready 后访问 `http://127.0.0.1:3418/`。

**命令行**　安装 Git 后执行以下命令。若 Windows PowerShell 禁止运行 npm 脚本，可将 `npm` 换成 `npm.cmd`。

```bash
git clone https://github.com/mathMing/RiboTrust.git
cd RiboTrust
npm ci
npm run dev
```

打开 `http://127.0.0.1:3000/`。首次请求 API 时自动初始化 SQLite 与三份内置样例。工作台临时文件只在当前标签页处理，显式导入结构库的文件会写入本机数据库。

## 项目实现

| 模块 | 技术与实现 | 代码入口 |
| --- | --- | --- |
| 三维工作台 | Three.js 与 WebGL 2 渲染分子，链、序列和画布共享残基定位 | [坐标读取](lib/coordinates.js) · [三维渲染](lib/stage.js) · [标注](lib/overlay.ts) |
| 结构管理与对比 | Next.js、React 和 TypeScript 管理结构库，双视窗可同步视角 | [结构库](lib/catalog.tsx) · [双模型对比](components/comparison.tsx) |
| 复核与报告 | 同源 API 与 SQLite 按工作区保存复核记录和报告快照 | [接口](app/api) · [建表脚本](db/001_initial.sql) · [模拟数据](lib/server/fixtures.ts) |
| 回测结果 | 按年份和预算校验并汇总数据，支持 CSV 导出 | [汇总逻辑](lib/research.ts) · [证据页](components/evidence.tsx) · [回归测试](tests/research.spec.ts) |

[功能与操作指南](docs/guide.md) · [后端与数据库](BACKEND.md) · [Linux 部署](deploy/README.md) · [测试与贡献](CONTRIBUTING.md)

## 数据与授权

内置实验结构来自 RCSB PDB，分别为 [1URN](https://www.rcsb.org/structure/1URN)、[1M8Y](https://www.rcsb.org/structure/1M8Y) 和 [1B7F](https://www.rcsb.org/structure/1B7F)。[样例链与显示范围](docs/guide.md#数据范围)列出了各条目的展示子集。演示视频录制于 `eafc3dc`，随 [v0.1.2](https://github.com/mathMing/RiboTrust/releases/tag/v0.1.2) 附件提供。

[版本记录](CHANGELOG.md) · [安全说明](SECURITY.md) · [第三方声明](licenses/README.md) · [授权状态](LICENSE)
