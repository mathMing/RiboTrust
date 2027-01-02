import unittest
from unittest.mock import Mock
from server import answer
from engine import retrieve


class AssistantTest(unittest.TestCase):
    def test_metrics(self):
        for q, key, value in [
            ("五年合计，50% 预算下还漏查了多少个失败目标？", "miss", "59"),
            ("五年合计，70% 预算的命中率是多少？", "precision", "76.3"),
            ("2026 年五成预算，净增检出几个？", "net", "0"),
            ("2024 年 50% 预算下的召回率是多少？", "recall", "74.4"),
            ("2024 年七成预算，净增检出几个？", "net", "-1"),
            ("2021年两成预算，原先检出多少例？", "base", "6"),
            ("2026年只查两成，有多少失败样本没被发现？", "miss", "26"),
        ]:
            with self.subTest(q=q):
                result = answer(q, None)
                self.assertEqual((result["key"], result["answer"]), (key, value))
                self.assertIsNone(result["model"])

    def test_invalid(self):
        for q in [
            "",
            "2025年召回率",
            "预算30%精确率",
            "天气",
            "三成预算漏查数",
            "召回率和精确率",
            "a" * 121,
        ]:
            with self.assertRaises(ValueError):
                retrieve(q)

    def test_check(self):
        model = Mock()
        for value, status in [("0", "已用汇总表校正"), ("59", "模型输出通过数值校验")]:
            model.create_chat_completion.return_value = {
                "choices": [{"message": {"content": value}}]
            }
            result = answer("五成预算漏查数", model)
            self.assertEqual(
                (result["raw"], result["answer"], result["status"]),
                (value, "59", status),
            )
        model.create_chat_completion.side_effect = RuntimeError()
        self.assertIsNone(answer("漏查数", model)["model"])
