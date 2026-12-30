# RiboTrust 全栈项目约定

- 使用 GitHub Flow。先关联 Issue，从最新 main 创建短分支，按 Conventional Commits 提交，检查暂存区和 CI 后通过 PR 进行 Squash 合并。版本发布使用 SemVer 附注标签。详细步骤见 CONTRIBUTING.md。
- 首次提交前和每次发布前检查 `git diff --cached` 与 `npm run check:repo`。数据库、运行产物、私有凭据、模型权重和用户文件不得入库。保留原有第三方声明和内置样例来源。

- 保持首页、科研概览、结构库、对比、工作台、评估、热图、复核、报告九条可直接访问的路由。工作区共用 components/platform.tsx 和 lib/catalog.tsx，按条目 key 跳转，不把本地文件名或内容编码进链接。数据库导入可持久化，工作台打开临时文件的行为不变。
- 评估与复核的四个页面通过 API 读取 lib/server/fixtures.ts 中预置的模拟记录，仅适用于三份内置样例。保留模拟声明和样例边界，复核备注按工作区、结构和残基隔离。报告预览和导出须保留模拟声明。
- 初始三份结构源自当前仓库的 PDB 文件。修改样例时一起核对链、计数与 public/previews 预览图。首页缩略图加载不能写入最近访问。

- 本目录为独立的 Next.js App Router 工程。先读 DESIGN.md。修改三维视图、交互或样例加载时，使用项目 Skill `$ribotrust-viewer`，路径为 `.agents/skills/ribotrust-viewer/SKILL.md`。
- 前后端同源部署在本机。显式导入结构库的文件发送至本机 API，三维工作台临时打开的文件留在浏览器。旧库需主动复制。禁止将实际数据库、Cookie 或原始用户文件打包。测试用独立数据库。没有模型开发、远端计算或隐式采集文件的流程。
- UI 优先复用 components/ui 的 shadcn 组件、Tailwind 与 lib/utils.ts。特色点阵来自 21st.dev 收录的 Magic UI Dot Pattern，保留 licenses 中的出处。操作图标使用 Lucide，交互过渡使用 Motion。
- 使用 npm 与 package-lock.json，避免改动同级 RiboView 及研究材料。开发运行 `npm run dev`，Chrome 交互测试前先构建。测试脚本默认使用本机 3417 端口，已有服务时先确认服务对应当前代码。
- 交付前按修改范围运行 `npm run lint`、`npm run typecheck`、`npm run build` 与 `npm test`，并查看实际渲染。说明没能验证的环境及已知限制。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
