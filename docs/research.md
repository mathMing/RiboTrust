# 科研证据页
从科研概览或导航打开 /research。固定快照不读用户结构、模拟分数或复核记录。页面和只读 GET /api/research/review 共用 lib/research.ts。支持 year=all 或 2021、2022、2023、2024、2026，budget=20、50、70，format=json 或 csv。默认五年合计、50%、JSON。额外参数与重复参数返回 400。数据校验失败时拒绝展示。导出仅含选中年度汇总，浏览器可打印当前选择，原有模拟报告保持原样。

## 数据边界
[数值来源](https://doi.org/10.5281/zenodo.23870599)为 Tennie 等的 AF3 研究归档。仅保存按年度和预算汇总的本项目统计量。年度名额分别向下取整，失败条件为完整跨类型界面中最大 iRMSD 严格大于 4 Å。复核假设等成本且全部识别。不得用于评价上传文件。跨历史共享簇的敏感性分析保留当年测试集。没有独立同终点外测。

## 更新
内部研究目录 phase14/benchmark.py 从冻结分数生成 results/annual.csv 和 results/research.json。核对协议与年度表的 SHA-256 后复制 JSON 到 lib/research.json，复核导出字段与展示用区间后一起提交。区间仅用于本版本五年半额。测试应覆盖全部组合、数据边界和移动布局。回滚该功能提交无需数据库迁移。

n、fail、k、base 分别为目标、失败、复核名额和原检出。changed、gain、lost、net、ceiling 对应换位、找回、挤掉、净增与事后上限。equal、rf、et、lr10 是全体候选等换位下的五指标回归、随机森林、极端随机树、十指标回归净增。direct 与 swaps 是五指标直接排序净增与换位数。clean 是去除历史共享簇后分歧策略的净增，cleanCount 是对应换位数。cleanEqual、cleanRF、cleanET、clean10 为此条件下各基线的净增。
