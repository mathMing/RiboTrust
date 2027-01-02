# AI 复核问答

[在线体验](https://8.133.201.236:8443/assistant) · [年度研究数据](../lib/research.json)

从首页、工作区或科研证据页进入。科研证据页会带入当前的年份和预算。单次查询一个指标，例如「2024 年七成预算净增检出几个？」。调整后名单比按 ipTM 排序少检出 1 个，答案为 −1。问题默认采用五年合计、50% 预算。

## 在本机运行

在项目根目录开两个终端。第一个执行 `python assistant/server.py`，第二个按主 README 启动 Next.js，访问 `/assistant`。Python 3.11 或 3.12 用标准库即可查表。运行 `python -m unittest discover -s assistant` 检查数值、越界处理和输出校验。

启用语言模型时先创建虚拟环境，执行 `python -m pip install -r assistant/requirements.txt`。Linux 可使用 CMake、G++ 和 `--no-binary=llama-cpp-python` 本机编译。下载 [Qwen 官方量化文件](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf)，SHA-256 应为 `74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db`。将环境变量 `RIBOTRUST_GGUF` 设为该文件的绝对路径，再启动服务。模型不随 Git 分发。

## 数据与运行边界

- 先按年与预算过滤，使用双字词 BM25 和短语匹配检索指标。五年合计按原始计数相加后计算比例。召回率的分母是失败总数，复核精确率的分母是名单容量。
- 模型只接收所选指标和公开证据，通过单个示例提取数值。页面显示原始输出、计算值及校验状态。程序可修正数字错误，用户还应核对选中的指标。模型繁忙时直接显示计算结果。
- 服务只在回环地址 3429 监听。接口为 POST /api/assistant，仅接收 JSON 对象 `{"q":"五成预算漏查数"}`，上限 1 KB、120 个字符。原文不写入数据库或应用日志。
- 静态演示版部署使用 [服务单元](../deploy/ribotrust-assistant.service) 和 [精确匹配的代理位置](../deploy/assistant.nginx)。安装目录中保留 assistant/、lib/research.json、env/ 和 qwen.gguf。先检查本机推理，再将 /assistant 加入页面白名单，允许只读脚本透传此 POST。HTTP 层定义 `limit_req_zone $binary_remote_addr zone=ribotrust_assistant:1m rate=1r/s;` 和原有连接数区域。原站 GET/HEAD 约束仅对这个 API 放行 POST。必须保留固定 Host 校验，避免把私有工作区的其他写接口暴露到公网。
