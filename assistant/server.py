"""Loopback-only, stateless Qwen service for the public review dataset."""

import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from engine import retrieve, matches

MODEL = "Qwen2.5-0.5B-Instruct · Q4_K_M"
slot = threading.Lock()


def load():
    path = os.getenv("RIBOTRUST_GGUF")
    if not path:
        return None
    from llama_cpp import Llama

    return Llama(
        model_path=path,
        n_ctx=512,
        n_batch=64,
        n_threads=2,
        n_threads_batch=2,
        chat_format="chatml",
        verbose=False,
    )


def answer(question, model):
    data = retrieve(question)
    data.update(answer=data["value"], raw="", model=None, status="离线查表")
    if model is None:
        return data
    if not slot.acquire(blocking=False):
        return dict(data, status="模型忙，已按汇总表计算")
    try:
        # 只将已选中的公开字段交给模型，原始问题不进入提示词。
        response = model.create_chat_completion(
            messages=[
                {
                    "role": "system",
                    "content": "从资料中提取指定指标的数值。只输出一个数字，保留小数和负号，不加单位。",
                },
                {
                    "role": "user",
                    "content": "资料：调整后漏查数为18个。请提取调整后漏查数。",
                },
                {"role": "assistant", "content": "18"},
                {
                    "role": "user",
                    "content": f"资料：{data['context']}请提取{data['label']}。",
                },
            ],
            temperature=0,
            max_tokens=12,
            stop=["\n"],
        )
        raw = response["choices"][0]["message"]["content"].strip()
        data.update(
            model=MODEL,
            raw=raw,
            status="模型输出通过数值校验"
            if matches(raw, data["value"])
            else "已用汇总表校正",
        )
    except (RuntimeError, ValueError, TypeError, KeyError, IndexError, AttributeError):
        data["status"] = "推理暂不可用，已按汇总表计算"
    finally:
        slot.release()
    return data


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/assistant":
            return self.reply(404, {"error": "接口不存在"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if (
                self.headers.get_content_type() != "application/json"
                or not 0 < n <= 1024
            ):
                raise ValueError("请提交长度不超过 1 KB 的 JSON 数据。")
            obj = json.loads(self.rfile.read(n).decode("utf-8"))
            if (
                not isinstance(obj, dict)
                or set(obj) != {"q"}
                or not isinstance(obj["q"], str)
            ):
                raise ValueError("请填写问题。")
            self.reply(200, answer(obj["q"], self.server.model))
        except (UnicodeError, json.JSONDecodeError, RecursionError):
            self.reply(400, {"error": "请求格式错误。"})
        except ValueError as exc:
            self.reply(400, {"error": str(exc)})


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 3429), Handler) as server:
        server.model = load()
        print(MODEL if server.model else "离线查表", flush=True)
        server.serve_forever()
