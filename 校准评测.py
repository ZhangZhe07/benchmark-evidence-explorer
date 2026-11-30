"""用 EvalPlus 固定快照做跨发布方留出的权重校准。"""

from collections import Counter, defaultdict
from fractions import Fraction
from hashlib import sha256
from itertools import combinations
from json import dumps, loads
from pathlib import Path
import re


SNAPSHOT = Path(__file__).resolve().parent / "首轮证据" / "evalplus_results.json"
SNAPSHOT_SHA = "e6837dc3b94f32cb1da0ced012e52edc4a722007b684df5b63da029bbd3b46d2"
SOURCE = "https://github.com/evalplus/evalplus.github.io/blob/4ebfa0d4b62edb942232c723b9d1641fe1d24780/results.json"
METRICS = ("humaneval", "humaneval+", "mbpp+")
PUBLISHERS = {
    "Anthropic": r"^claude",
    "DeepSeek": r"^deepseek-",
    "Google": r"^(gemini|gemma|codegemma)",
    "Meta": r"^(codellama|llama3)",
    "Mistral": r"^(mistral[ -]|mixtral-|codestral-)",
    "OpenAI": r"^(gpt[ -]|o1 )",
    "Qwen": r"^(qwen|codeqwen)",
}


def known_scores(records):
    grouped = defaultdict(list)
    for name, entry in records.items():
        if entry.get("prompted") is not True:
            continue
        scores = [entry.get("pass@1", {}).get(metric) for metric in METRICS]
        if not all(type(score) in (int, float) and 0 <= score <= 100 for score in scores):
            continue
        matched = [publisher for publisher, pattern in PUBLISHERS.items()
                   if re.match(pattern, name, re.IGNORECASE)]
        if len(matched) == 1:
            # 先将发布方公布的一位小数转成整数，再判断平局。
            grouped[matched[0]].append(tuple(round(score * 10) for score in scores))
    return grouped


def differences(scores):
    pairs = [tuple(a - b for a, b in zip(first, second)) for first, second in combinations(scores, 2)]
    return [pair for pair in pairs if pair[2]], sum(pair[2] == 0 for pair in pairs)


def metrics(pairs, weight):
    outcome = Counter()
    for base, enhanced, target in pairs:
        diff = (10 - weight) * base + weight * enhanced
        status = "tie" if diff == 0 else "correct" if diff * target > 0 else "wrong"
        outcome[status] += 1
    return {field: outcome[field] for field in ("correct", "wrong", "tie")}


def accuracy(pairs, weight):
    # 预测平局保留在分母，所有方案在相同的测试模型对上评分。
    return Fraction(metrics(pairs, weight)["correct"], len(pairs))


def calibrate():
    raw = SNAPSHOT.read_bytes()
    if sha256(raw).hexdigest() != SNAPSHOT_SHA:
        raise ValueError("EvalPlus 快照校验失败")
    grouped = known_scores(loads(raw))
    pair_groups = {name: differences(scores) for name, scores in sorted(grouped.items())}
    totals = {name: Counter() for name in ("base", "enhanced", "equal", "learned")}
    folds = []
    for publisher, (test, target_ties) in pair_groups.items():
        training = [pairs for name, (pairs, _) in pair_groups.items() if name != publisher and pairs]
        if not training or not test:
            raise ValueError(f"发布方缺少可用的训练或测试模型对：{publisher}")
        weight = max(range(11), key=lambda w: (
            sum(accuracy(pairs, w) for pairs in training), -abs(w - 5), -w,
        ))
        results = {key: metrics(test, value)
                   for key, value in (("base", 0), ("enhanced", 10), ("equal", 5), ("learned", weight))}
        for key, outcome in results.items():
            totals[key].update(outcome)
        folds.append({"publisher": publisher, "models": len(grouped[publisher]), "pairs": len(test),
                      "targetTies": target_ties, "weight": weight / 10, "correct": results["learned"]["correct"]})
    return {
        "source": SOURCE,
        "models": sum(fold["models"] for fold in folds),
        "pairs": sum(fold["pairs"] for fold in folds),
        "targetTies": sum(fold["targetTies"] for fold in folds),
        "folds": folds,
        "results": {key: dict(outcome) for key, outcome in totals.items()},
    }


if __name__ == "__main__":
    print(dumps(calibrate(), ensure_ascii=False, indent=2))
