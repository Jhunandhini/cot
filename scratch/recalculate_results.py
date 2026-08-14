import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from parse_answer import parse_answer, answers_match

results_dir = ROOT / "results"

for path in results_dir.glob("*.json"):
    with path.open(encoding="utf-8") as f:
        data = json.load(f)

    changed = False
    tallies = {"standard": {"correct": 0, "total": 0}, "cot": {"correct": 0, "total": 0}}

    for row in data.get("results", []):
        raw = row.get("raw_output", "")
        mode = row.get("mode", "cot")
        gold = row.get("gold_answer", "")

        # Reparse predicted answer from raw output if needed
        re_predicted = parse_answer(raw, mode=mode)
        row["predicted_answer"] = re_predicted

        is_correct = answers_match(re_predicted, gold)
        if row.get("correct") != is_correct:
            row["correct"] = is_correct
            changed = True

        if mode in tallies:
            tallies[mode]["total"] += 1
            if is_correct:
                tallies[mode]["correct"] += 1

    summary = {}
    for mode in ("standard", "cot"):
        c = tallies[mode]["correct"]
        t = tallies[mode]["total"]
        acc = (c / t * 100) if t else 0.0
        summary[mode] = {"correct": c, "total": t, "accuracy_pct": round(acc, 2)}

    data["summary"] = summary

    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    print(f"Updated {path.name}: CoT Acc={summary.get('cot', {}).get('accuracy_pct')}%, Std Acc={summary.get('standard', {}).get('accuracy_pct')}%")
