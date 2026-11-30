"""Build the website's data from the verified, local evidence snapshot."""

import json
from collections import defaultdict
from pathlib import Path
import runpy


WEB = Path(__file__).resolve().parent
ROOT = WEB.parent
EVIDENCE = ROOT / "首轮证据"


def read(name):
    return json.loads((EVIDENCE / name).read_text(encoding="utf-8"))


def terminal_repeats(trials, default_model, expected):
    groups = defaultdict(dict)
    for trial in trials["runs"]:
        model, label, scores = trial["model"], trial["run"], trial["scores"]
        if label in groups[model]:
            raise ValueError(f"同一型号的运行标识重复：{model} / {label}")
        if any(score not in (None, 0, 100) for score in scores.values()):
            raise ValueError(f"发现非二元终端判分：{model} / {label}")
        groups[model][label] = scores

    labels = sorted(groups[default_model])
    tasks = sorted(set().union(*(scores.keys() for scores in groups[default_model].values())))
    models = []
    for model, group in groups.items():
        if set(group) != set(labels):
            continue
        unexpected = set().union(*(scores.keys() for scores in group.values())) - set(tasks)
        if unexpected:
            raise ValueError(f"发现不在当前任务集的记录：{model}")
        coverage = [sum(score is not None for score in group[label].values()) for label in labels]
        rows, common, inconsistent = [], 0, 0
        for task in tasks:
            values = [group[label].get(task) for label in labels]
            results = [None if value is None else value == 100 for value in values]
            rows.append({"task": task, "scores": results})
            if None not in results:
                common += 1
                inconsistent += len(set(results)) > 1
        if common:
            models.append({"id": model, "coverage": coverage, "common": common,
                           "inconsistent": inconsistent, "rows": rows})

    anchor = next(entry for entry in models if entry["id"] == default_model)
    if anchor["common"] != expected["common_tasks"] or anchor["inconsistent"] != expected["inconsistent"]:
        raise ValueError("多模型复跑与首轮锁定的示例结果不一致")
    return {
        "models": sorted(models, key=lambda entry: (-entry["common"], entry["id"])),
        "sourceModels": len(groups), "sourceRuns": len(trials["runs"]),
        "defaultModel": default_model, "labels": labels, "taskCount": len(tasks),
    }


def main():
    summary, _ = runpy.run_path(str(ROOT / "复算首轮.py"))["run"]()
    # Round-trip normalizes the integer keys used for pass counts.
    if json.loads(json.dumps(summary)) != read("复算摘要.json"):
        raise ValueError("冻结摘要与离线复算有差异，请先核对证据")

    snapshot = read("aihot_snapshot.json")
    terminal = summary["terminal"]
    trial_summary = terminal["trials"]
    trials = read("vals_trials.json")
    repeats = terminal_repeats(trials, trial_summary["target"], trial_summary)

    data = {
        "snapshotDate": "2026-11-22",
        "calibration": runpy.run_path(str(ROOT / "校准评测.py"))["calibrate"](),
        "qa": {
            "case": summary["cases"]["QA_correct_vs_net_counts"],
            "crossBenchmark": summary["cases"]["QA_Epoch_pct_vs_AA_net_points"],
            "audit": summary["audit"],
            "weights": [
                {"penalty": float(w), "reversals": count.get("reverse", 0),
                 "ties": count.get("tie", 0)}
                for w, count in summary["qa"]["weight_grid"].items()
            ],
            "pair": summary["qa"]["pair"],
            "threshold": summary["qa"]["weight_threshold"],
        },
        "terminal": {
            "example": terminal["primary_example"],
            "case": summary["cases"]["TB_all_visible_pct"],
            "matchedSettings": summary["cases"]["TB_matching_effort_no_flag_pct"],
            "repeats": repeats,
        },
        "sources": {
            "qa": "https://artificialanalysis.ai/evaluations/omniscience",
            "aa": "https://artificialanalysis.ai/evaluations/terminalbench-4-0",
            "vals": "https://www.vals.ai/benchmarks/terminal-bench-4",
            "trials": "https://www.vals.ai/benchmarks/terminal-bench-4/trajectories",
            "aihotAa": snapshot["terminal_aa"]["url"],
            "aihotVals": snapshot["terminal_vals"]["url"],
        },
    }
    target = WEB / "src" / "evidence.generated.json"
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    target.with_name("report.generated.md").write_bytes((ROOT / "首轮实证报告.md").read_bytes())


if __name__ == "__main__":
    main()
