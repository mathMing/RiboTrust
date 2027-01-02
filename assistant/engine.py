"""RiboTrust 在线版。先选取年度和预算，再检索指标证据，最后校验模型生成的数字。"""

from pathlib import Path
from collections import Counter
import json
import math
import re
import unicodedata

ROOT = Path(__file__).resolve().parent
SNAPSHOT = json.loads((ROOT.parent / "lib/research.json").read_text(encoding="utf8"))
ROWS = SNAPSHOT["rows"]
YEARS = sorted({r["year"] for r in ROWS})
BUDGETS = [20, 50, 70]
LABELS = {
    "miss": ("调整后漏查数", "漏掉 漏检 没查到 错过 遗漏 未检出", "个"),
    "net": (
        "净增检出数",
        "增益 差额 多检出 多查出 增加多少 减少多少 少漏查 净变化",
        "个",
    ),
    "k": ("复核名额", "复查量 检查几个 名单容量 能查 名单数量 多少份 名额", "个"),
    "hits": ("调整后检出数", "命中 找出 检出多少 查出几个 发现几个", "个"),
    "recall": ("失败召回率", "查全率 检出率 覆盖比例 覆盖率", "%"),
    "precision": ("复核精确率", "查准率 命中率 入选中失败占比", "%"),
    "base": ("原名单检出数", "原始检出 换位前 基线检出 调整前 原先", "个"),
    "fail": ("失败总数", "失败目标数 失败样本 总共失败", "个"),
    "changed": ("换位次数", "替换次数 调换几次 换了几个 交换次数", "次"),
    "n": ("评测目标总数", "目标总量 样本量 样本数", "个"),
}


def aggregate(year, budget):
    rows = [
        r for r in ROWS if (year == 0 or r["year"] == year) and r["budget"] == budget
    ]
    if not rows:
        raise ValueError("这个年份与预算没有记录。")
    t = {
        k: sum(r[k] for r in rows)
        for k in ("n", "fail", "k", "base", "gain", "lost", "changed")
    }
    t["net"] = t["gain"] - t["lost"]
    t["hits"] = t["base"] + t["net"]
    t["miss"] = t["fail"] - t["hits"]
    t["recall"] = round(100 * t["hits"] / t["fail"], 1)
    t["precision"] = round(100 * t["hits"] / t["k"], 1)
    return t


def parse(q):
    q = unicodedata.normalize("NFKC", q.strip()).replace("％", "%")
    if not 1 <= len(q) <= 120:
        raise ValueError("请输入 1 到 120 个字符。")
    for a, b in {
        "一半": "50%",
        "半额": "50%",
        "五成": "50%",
        "两成": "20%",
        "二成": "20%",
        "七成": "70%",
        "百分之五十": "50%",
        "百分之二十": "20%",
        "百分之七十": "70%",
    }.items():
        q = q.replace(a, b)
    ys = re.findall(r"(?<!\d)(\d{4})(?!\d)", q)
    bs = re.findall(r"(\d+(?:\.\d+)?)\s*%", q)
    if (
        len(ys) > 1
        or len(bs) > 1
        or (ys and int(ys[0]) not in YEARS)
        or (bs and bs[0] not in {"20", "50", "70"})
    ):
        raise ValueError(
            "每次可选一个年份（2021、2022、2023、2024、2026）和一种预算（20%、50%、70%）。"
        )
    if re.search(r"[一二三四五六七八九十]成|百分之", q) or re.search(
        r"\d", re.sub(r"\d{4}|\d+\s*%", "", q)
    ):
        raise ValueError("请用“四位年份”和“百分数”指定查询范围。")
    return int(ys[0]) if ys else 0, int(bs[0]) if bs else 50, q


def grams(text):
    return [
        word[i : i + 2]
        for word in re.findall(r"[\u4e00-\u9fff]+", text)
        for i in range(len(word) - 1)
    ]


# 等价于先在总计 18 个时间/预算切片内过滤，再对 10 种指标卡进行 BM25 排序。
INDEX = {k: Counter(grams(v[0] + " " + v[1])) for k, v in LABELS.items()}
DF = Counter(w for doc in INDEX.values() for w in doc)
AVG = sum(sum(doc.values()) for doc in INDEX.values()) / len(INDEX)
# 复合词优先。例如“未检出”中的“检出”不能盖过否定词。
PHRASES = {
    "miss": ("漏查", "漏掉", "未检出", "没查到", "没被发现", "遗漏", "漏检"),
    "net": ("净增", "多检出", "多查出", "少漏查", "净变化", "减少多少", "变化量"),
    "k": ("复核名额", "名额", "能复核", "能查", "查几份", "检查几个"),
    "recall": ("召回率", "查全率", "检出率", "覆盖率"),
    "precision": ("精确率", "查准率", "命中率", "入选中失败占比"),
    "base": ("原名单", "调整前", "换位前", "基线检出", "原先"),
    "hits": ("调整后检出", "检出了", "检出多少", "实际检出", "共检出"),
    "changed": ("换位次数", "调换几次", "替换次数", "交换次数"),
    "n": ("样本量", "样本数", "评测目标", "目标总数"),
    "fail": ("失败总数", "失败样本数", "共有多少失败"),
}


def retrieve(question, phrase_bonus=True):
    year, budget, q = parse(question)
    terms = set(grams(q))

    def score(key):
        doc = INDEX[key]
        norm = 1.2 * (0.25 + 0.75 * sum(doc.values()) / AVG)
        bonus = (
            max([len(t) for t in PHRASES.get(key, ()) if t in q] or [0])
            if phrase_bonus
            else 0
        )
        return 8 * bonus + sum(
            math.log(1 + (len(INDEX) - DF[w] + 0.5) / (DF[w] + 0.5))
            * doc[w]
            * 2.2
            / (doc[w] + norm)
            for w in sorted(terms)
            if doc[w]
        )

    order = sorted(LABELS, key=score, reverse=True)
    if score(order[0]) == 0:
        raise ValueError(
            "请询问漏查数、净增检出数、复核名额、召回率或精确率等回测指标。"
        )
    # 时间限定和否定词优先于泛化的“检出”“失败样本”等双字词。
    explicit = [key for key, terms in PHRASES.items() if any(t in q for t in terms)]
    if len(explicit) > 1 and re.search("和|以及|分别|同时|、", q):
        raise ValueError("请一次查询一个指标，例如先问召回率，再问精确率。")
    t = aggregate(year, budget)
    key = order[0]
    if key in ("hits", "fail", "miss", "base"):
        if re.search("没被发现|未检出|遗漏|没查到|漏掉|漏查|漏检", q):
            if re.search("原先|原名单|调整前|换位前", q):
                raise ValueError("当前漏查数对应调整后名单，请查询原名单检出数。")
            key = "miss"
        elif re.search("原先|原名单|调整前|换位前", q):
            key = "base"
    label, _, unit = LABELS[key]
    scope = (str(year) + " 年" if year else "五年合计") + f" · {budget}% 预算"
    value = str(t[key])
    formula = {
        "miss": f"{t['fail']} − {t['hits']} = {value}",
        "net": f"{t['gain']} − {t['lost']} = {value}",
        "hits": f"{t['base']} + {t['gain']} − {t['lost']} = {value}",
        "recall": f"{t['hits']} ÷ {t['fail']} × 100% ≈ {value}%",
        "precision": f"{t['hits']} ÷ {t['k']} × 100% ≈ {value}%",
        "k": "每年先取整，再相加" if not year else f"向下取整（{t['n']} × {budget}%）",
        "n": "所选年度的评测目标合计",
        "base": "按 RNA 平均 ipTM 排序的检出数",
        "fail": "最差界面 iRMSD 大于 4 Å 的目标合计",
        "changed": "换入和换出各一项记一次换位",
    }[key]
    return dict(
        scope=scope,
        year=year,
        budget=budget,
        key=key,
        label=label,
        unit=unit,
        value=value,
        formula=formula,
        stats=t,
        version=SNAPSHOT["version"],
        context=f"{scope}，{label}为{value}{unit}。",
    )


def matches(raw, value):
    return bool(re.fullmatch(r"[+-]?\d+(?:\.\d+)?", raw)) and float(raw) == float(value)
