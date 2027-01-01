# RiboTrust 后端与数据库

以下说明针对默认本机模式。独立 ECS 版本见 [Linux 部署说明](deploy/README.md)。云端导入、复核和报告保存到服务器数据库，三维工作台临时打开的文件留在浏览器。科研证据另有独立只读聚合接口，见 [科研证据页](docs/research.md)。

## 运行方式

前端与 API 共用同一 Next.js 进程。Windows 用户双击 `start-local.cmd`。手动启动时，在源码目录运行以下命令。

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run start -- --port 3418
```

在浏览器打开 [首页](http://127.0.0.1:3418) 或 [健康检查](http://127.0.0.1:3418/api/health)。首次请求 API 时会在一个事务内执行 [建表脚本](db/001_initial.sql)，并从 `public/structures` 和 `lib/server/fixtures.ts` 导入内置样例及固定模拟记录。后续启动保留已有数据。模式版本记录在 `PRAGMA user_version`。新增数据版本时，应在 `lib/server/database.ts` 增加后续迁移，避免覆盖用户数据与历史报告。

开发环境使用 `npm.cmd run dev`。应用默认只监听 127.0.0.1。Node.js 22.20 自带的 `node:sqlite` 会显示实验性功能提醒。当前实现面向本机竞赛演示与个人使用，文件解析和数据库访问使用同一 Node.js 进程。大文件导入会暂时占用该进程。没有公网部署、账号登录和跨设备同步。

## 工作区与数据流

- 浏览器通过同源的 `/api/session` 获取匿名工作区 Cookie。Cookie 为 HttpOnly、SameSite=Strict，路径限定为 `/api`，按端口命名，有效期一年。正常访问会刷新有效期。数据库只保存令牌摘要。清除 Cookie 或丢失浏览器配置后，原数据仍在磁盘，但无法通过界面找回原工作区。
- 结构库导入将文件按份提交给本机服务。服务端读原文件、检查格式并提取结构元数据。元数据与原文件在同一事务入库。浏览器根据条目 key 请求文件，进行渲染。服务端按工作区过滤私有条目。内置样例所有工作区可见，不能移除。
- 临时工作台导入直接由浏览器读取，文件不写入数据库。首页预览不写访问历史。结构库与科研概览使用同一份目录数据。浏览器依据这些数据筛选、排序和计算当前图表。
- AI 评估接口只读取三份固定模拟数据。用户上传的文件不生成模拟评分，按其私有 key 访问评估接口时返回 404。报告中的评估与复核快照由服务端读取，客户端提交的评分字段不会被采纳。
- 复核按工作区、示例和残基保存，后一次成功保存覆盖同一条目的前一版。保存报告会新建独立的只读版本。未勾选复核章节时，快照中不写复核备注。下载 HTML 和打印 PDF 仍在浏览器完成，不会自动保存一个数据库版本。
- 旧版 IndexedDB 与 localStorage 仅供用户主动复制或载入旧记录。旧结构、收藏与历史的复制可重试，旧版备注先进入草稿。删除原结构或历史报告需要在界面中确认。

## API

下表路径相对站点根目录。除健康检查与会话初始化外，所有请求都需携带会话 Cookie。写请求默认使用 JSON，文件上传使用 multipart/form-data。所有响应禁用缓存。错误响应格式为 `{"error":{"message":"说明"}}`。常见错误包括 400 参数无效、401 缺少会话、403 来源或操作不允许、404 无权访问或记录不存在、411 未提供内容长度、413 请求过大、415 格式不支持、422 文件无法解析和 500 本机服务异常。

| 方法 | 路径 | 输入与结果 |
| --- | --- | --- |
| GET | `/api/health` | 数据库可用状态、模式版本与模拟模式 |
| GET | `/api/session` | 建立或恢复工作区，返回 Cookie 和 ready 标志 |
| GET | `/api/catalog` | 当前结构元数据 items、收藏 favorites 和最近访问 recent |
| POST | `/api/structures` | 表单字段 file，单文件最大 20 MB。支持 PDB、ENT、CIF、mmCIF，成功返回 201 与条目 |
| GET | `/api/structures/{key}/file` | 原始文件字节。内置 PDB 原文件可能包含多于展示范围的链 |
| DELETE | `/api/structures/{key}` | 移除自有结构，同步清理文件、收藏与历史 |
| PUT | `/api/favorites/{key}` | `{"favorite":true}` 添加收藏，设为 false 取消，返回收藏列表 |
| POST | `/api/recent/{key}` | 更新最近访问，最多保留 12 个不重复条目 |
| GET | `/api/assessments/{id}` | 仅支持 1URN、1M8Y、1B7F，返回 mock、版本、分数、维度、位点和复核项编号 |
| GET | `/api/assessments/{id}/reviews` | 当前工作区已提交的复核记录。未登记的条目视为待复核 |
| PUT | `/api/assessments/{id}/reviews/{site}` | `{"status":"confirmed","note":"演示备注"}`。状态为 pending、confirmed 或 dismissed，备注最多 500 字，site 必须来自 issueKeys |
| GET | `/api/assessments/{id}/reports` | 当前工作区的报告摘要，按保存时间倒序 |
| POST | `/api/assessments/{id}/reports` | 提交标题、作者及章节开关，成功返回 201 与新快照 |
| GET | `/api/reports/{reportId}` | 读取指定报告快照 |
| DELETE | `/api/reports/{reportId}` | 删除报告，保留复核记录 |

使用 PowerShell 验证读取流程。命令行会建立自己的工作区，不与浏览器共享 Cookie。

```powershell
$root = "http://127.0.0.1:3418/api"
Invoke-RestMethod -Uri "$root/health"
Invoke-RestMethod -Uri "$root/session" -SessionVariable workspace
$catalog = Invoke-RestMethod -Uri "$root/catalog" -WebSession $workspace
$catalog.items | Select-Object key, title, residues, atoms
$demo = Invoke-RestMethod -Uri "$root/assessments/1URN" -WebSession $workspace
$demo | Select-Object id, mock, version, score, issueKeys
```

保存报告的请求体如下。至少勾选一个章节，标题最多 80 字，作者最多 48 字。

```json
{
  "title": "演示报告",
  "author": "示例团队",
  "sections": { "overview": true, "dimensions": true, "reviews": true }
}
```

## 数据库维护

数据库默认位于 `data/ribotrust.sqlite`。可用环境变量 `RIBOTRUST_DB_NAME` 指定同目录下的其他库文件名，限英文字母、数字、下划线、短横线与 .sqlite 后缀。运行前须设置，服务和维护命令要使用同一个变量值。默认测试库为 `data/playwright.sqlite`。

| 表 | 内容 |
| --- | --- |
| workspaces | 匿名工作区标识与创建时间 |
| structures、structure_files | 元数据、链摘要与原始文件 |
| favorites、recent | 收藏与访问顺序 |
| assessments | 内置样例的模拟评估 JSON |
| reviews | 复核状态、备注与更新时间 |
| reports | 版本信息、章节、评估与已选复核内容快照 |

```powershell
npm.cmd run db:check
npm.cmd run db:backup
```

检查命令执行 SQLite 快速完整性检查、外键检查并输出各表计数。备份命令使用 `VACUUM INTO` 创建独立文件，在 `data/backups` 中保存带时间戳的副本并验证。运行时使用 WAL，单独复制正在使用的主文件可能遗漏刚提交的数据。备份包含全部工作区的原始文件和备注，应与源码分开保管。

验证备份时，可把副本以新名称放在 `data` 目录，设置 `$env:RIBOTRUST_DB_NAME='restore-check.sqlite'` 指向该副本，运行检查命令。要使用备份，请停止当前服务并以原地址和端口启动指向备份副本的实例，保留原始库和浏览器 Cookie。备份中必须已有该浏览器对应的工作区。数据库备份不包含浏览器令牌。

## 代码与验收

- `app/api` 定义路由，`lib/server/http.ts` 统一处理会话、请求来源和错误。共享接口类型位于 `lib/contracts.ts`，浏览器请求封装位于 `lib/api-client.ts`。
- `lib/server/catalog.ts` 负责结构与记录，`lib/server/assessments.ts` 负责模拟评估、复核和快照。
- 运行 `npm.cmd run lint`、`npm.cmd run typecheck`、`npm.cmd run build` 和 `npm.cmd test`。使用测试数据库验证工作区隔离、文件往返与清理、旧库复制、保存失败恢复、报告历史以及原有可视化功能。
