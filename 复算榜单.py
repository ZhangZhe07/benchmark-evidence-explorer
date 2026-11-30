"""复算 EvalPlus 固定成绩表的模型对。可传入已下载的同版本 results.json。"""

import argparse
import json
from collections import Counter
from itertools import combinations
from pathlib import Path
from urllib.request import urlopen


SNAPSHOT = (
    "https://raw.githubusercontent.com/evalplus/evalplus.github.io/"
    "4ebfa0d4b62edb942232c723b9d1641fe1d24780/results.json"
)
METRICS = ("humaneval", "humaneval+", "mbpp+")


def eligible_scores(records):
    for name, record in records.items():
        scores = record.get("pass@1", {})
        if record.get("prompted") is not True:
            continue
        if all(type(scores.get(metric)) in (int, float) and scores[metric] > 0
               for metric in METRICS):
            yield name, scores


def compare(records):
    models = list(eligible_scores(records))
    outcomes = Counter()
    reference = Counter()
    for (_, first), (_, second) in combinations(models, 2):
        base, enhanced, held = (first[m] - second[m] for m in METRICS)
        if not base or not enhanced:
            outcomes["tie_on_either"] += 1
        elif (base > 0) == (enhanced > 0):
            outcomes["same_order"] += 1
        else:
            outcomes["reversal"] += 1
            if not held:
                reference["tie"] += 1
            elif (base > 0) == (held > 0):
                reference["agrees_with_base"] += 1
            else:
                reference["agrees_with_enhanced"] += 1
    return {
        "snapshot_entries": len(records),
        "eligible_entries": len(models),
        "pairs": sum(outcomes.values()),
        "outcomes": dict(outcomes),
        "mbpp_plus_on_reversals": dict(reference),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", nargs="?", type=Path, help="本地同版本成绩文件")
    args = parser.parse_args()
    if args.snapshot:
        records = json.loads(args.snapshot.read_text(encoding="utf-8"))
    else:
        with urlopen(SNAPSHOT, timeout=30) as response:
            records = json.load(response)
    print(json.dumps(compare(records), indent=2))

