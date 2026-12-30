# 参与 RiboTrust 开发

本指南适用于获授权的项目协作者。请先阅读 [README](README.md)、[设计约定](DESIGN.md) 和 [后端说明](BACKEND.md)。涉及安全问题时请使用[安全报告流程](SECURITY.md)。

## 从任务开始

1. 检索已有 Issue。若没有重复任务，使用缺陷报告或功能建议模板，写明使用场景、范围和可验证的验收条件。
2. 用 `bug` 或 `enhancement` 区分任务类型。需要时由维护者补充隐私、性能等标签，并按计划关联里程碑。
3. 保持每个 PR 聚焦一个问题。大型改动可先拆分数据迁移、接口和界面任务，在对应 Issue 里记录依赖。

## 同步与开发

采用 GitHub Flow。先检查本地改动，再从最新的 `main` 创建短期分支。分支名使用 `类型/简短描述`，如 `fix/report-history` 或 `feat/library-filter`。请勿直接推送或强制推送到 `main`。

```bash
git status --short
git switch main
git pull --ff-only origin main
git switch -c fix/report-history
npm ci
npm run dev
```

推荐使用 Node.js 22.20 和 npm 10。Windows PowerShell 可将 `npm` 写成 `npm.cmd`。依赖变更应同步更新 `package-lock.json`。

## 验证变更

修复缺陷时添加复现原问题的回归测试。执行下面的命令，并在 PR 中填写实际结果。

```bash
npm run lint
npm run typecheck
npm run build
npm test
```

Playwright 默认使用 Chrome，在 3417 端口启动生产构建并写入独立测试库 `data/playwright.sqlite`。请保持该端口空闲，避免将 `PREVIEW_URL` 指向日常工作区。测试会写入数据。使用 Edge 时可将 `BROWSER_CHANNEL` 设为 `msedge`。

- **界面与三维交互**　用内置样例核对桌面和手机布局、定位和导出。只在 PR 中附脱敏截图。
- **文件与接口**　核对临时导入不会上传文件，结构库导入需要明确操作。验证两个独立工作区的读取、写入和删除互不影响。
- **复核与报告**　保留模拟数据标识。确认修改复核意见后，已保存的报告快照保持不变。
- **数据库迁移**　先用独立测试库验证迁移和恢复，说明版本变化和回滚方法。不要将数据库文件提交到仓库。

## 提交与评审

提交和 PR 标题使用 Conventional Commits 格式 `type(scope): 简短摘要`。常用类型有 `feat`、`fix`、`docs`、`test`、`refactor`、`perf`、`ci`、`chore`。破坏兼容性的变更在类型或范围后加 `!` 并在正文说明迁移方案。

以下命令演示一次报告修复，请替换成实际分支名、文件和摘要。

```bash
git status --short
git add -- components/report.tsx tests/storage.spec.ts
git diff --cached --stat
git diff --cached
npm run check:repo
git commit -m "fix(reports): 保留历史报告的复核状态"
git push -u origin fix/report-history
```

1. 通过 GitHub 向 `main` 发起 PR。按模板填写动机、改动、验证结果与风险。完整解决时使用 `Closes #12`，仅推进部分工作时使用 `Refs #12`，替换为实际编号。
2. 等待必要的 CI 检查全部通过，解决评审意见。团队协作时至少由一位其他成员批准。若检查未触发，先核实仓库设置并说明原因。
3. 使用 **Squash and merge**，检查最终标题与提交说明。合并后删除已合入的远程分支，再同步本地 `main` 并清理本地分支。Squash 后若 Git 提示未合并，先核对 PR 的合并状态和分支上是否还有未提交到 PR 的改动。

## 发布

首个工程基线为 `v0.1.0`。维护者按 SemVer 记录版本，修复缺陷递增 PATCH，兼容的新功能递增 MINOR，不兼容的正式接口变更递增 MAJOR。发布前同步 `package.json`、锁文件根版本和更新日志，核对变更范围与迁移说明。

完成验证后，由维护者在确认的提交上创建附注标签 `vMAJOR.MINOR.PATCH`。发布说明列出功能、限制和实际验证范围。获准分发的大型演示视频和数据包可作为 Release 附件。源码仓库只保留必要样例、脚本和出处。请勿上传真实用户数据、未授权材料或密钥。
