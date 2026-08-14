"""
Comparison harness: standard prompting vs chain-of-thought prompting.

Runs the same 15 test questions under both modes, parses answers,
logs accuracy, and writes results to ../results/.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# Allow `python src/run_comparison.py` from project root or from src/
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from llm_client import call_llm, DEFAULT_MODEL
from parse_answer import answers_match, parse_answer
from prompt_builder import build_cot_prompt, build_standard_prompt


DATA_DIR = ROOT / "data"
RESULTS_DIR = ROOT / "results"


def load_json(path: Path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def run_one(mode: str, exemplars: list, question: str, model: str | None) -> dict:
    """Build prompt, call LLM API, parse answer."""
    if mode == "standard":
        prompt = build_standard_prompt(exemplars, question)
    elif mode == "cot":
        prompt = build_cot_prompt(exemplars, question)
    else:
        raise ValueError(f"Unknown mode: {mode}")

    raw = call_llm(prompt, model=model, stop=["Q:"])
    predicted = parse_answer(raw, mode=mode)
    return {
        "mode": mode,
        "prompt": prompt,
        "raw_output": raw,
        "predicted_answer": predicted,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="CoT vs standard prompting comparison")
    parser.add_argument(
        "--model",
        default=None,
        help=f"OpenAI model id (default: env OPENAI_MODEL or {DEFAULT_MODEL})",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Optional: only run first N test questions (smoke test)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Build prompts only; do not call the API",
    )
    parser.add_argument(
        "--no-semantic-matching",
        action="store_false",
        dest="use_semantic_matching",
        help="Disable embedding semantic similarity (all-MiniLM-L6-v2) for answer evaluation",
    )
    parser.set_defaults(use_semantic_matching=True)
    parser.add_argument(
        "--semantic-threshold",
        type=float,
        default=0.75,
        help="Cosine similarity threshold for semantic matching (default: 0.75)",
    )
    args = parser.parse_args()

    exemplars = load_json(DATA_DIR / "exemplars.json")
    tests = load_json(DATA_DIR / "test_questions.json")
    if args.limit is not None:
        tests = tests[: args.limit]

    if len(exemplars) < 1:
        raise SystemExit("exemplars.json is empty")
    if len(tests) < 1:
        raise SystemExit("test_questions.json is empty")

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    run_id = f"run_{stamp}"

    rows = []
    tallies = {"standard": {"correct": 0, "total": 0}, "cot": {"correct": 0, "total": 0}}

    print(f"Exemplars: {len(exemplars)} | Test questions: {len(tests)}")
    print(f"Modes: standard vs cot | dry_run={args.dry_run}")
    print("-" * 60)

    for item in tests:
        qid = item["id"]
        question = item["question"]
        gold = item["gold_answer"]

        for mode in ("standard", "cot"):
            if args.dry_run:
                prompt = (
                    build_standard_prompt(exemplars, question)
                    if mode == "standard"
                    else build_cot_prompt(exemplars, question)
                )
                result = {
                    "mode": mode,
                    "prompt": prompt,
                    "raw_output": "",
                    "predicted_answer": "",
                }
                correct = False
            else:
                print(f"[{qid}] {mode} ...", flush=True)
                result = run_one(mode, exemplars, question, args.model)
                correct = answers_match(
                    result["predicted_answer"],
                    gold,
                    use_semantic=args.use_semantic_matching,
                    similarity_threshold=args.semantic_threshold,
                )

            tallies[mode]["total"] += 1
            if correct:
                tallies[mode]["correct"] += 1

            row = {
                "run_id": run_id,
                "id": qid,
                "type": item.get("type", ""),
                "question": question,
                "gold_answer": gold,
                "mode": mode,
                "predicted_answer": result["predicted_answer"],
                "correct": correct,
                "raw_output": result["raw_output"],
            }
            # Keep prompts in JSON only (CSV stays smaller)
            row_for_json = {**row, "prompt": result["prompt"]}
            rows.append(row_for_json)

            mark = "[PASS]" if correct else "[FAIL]"
            if not args.dry_run:
                print(
                    f"  {mark} gold={gold!r} pred={result['predicted_answer']!r}"
                )

    # Summary
    print("-" * 60)
    summary = {}
    for mode in ("standard", "cot"):
        c = tallies[mode]["correct"]
        t = tallies[mode]["total"]
        acc = (c / t * 100) if t else 0.0
        summary[mode] = {"correct": c, "total": t, "accuracy_pct": round(acc, 2)}
        print(f"{mode:10s}: {c}/{t} = {acc:.1f}%")

    if not args.dry_run:
        gap = summary["cot"]["accuracy_pct"] - summary["standard"]["accuracy_pct"]
        print(f"CoT gain: {gap:+.1f} percentage points (on this test set only)")

    model_name = args.model or os.getenv("MODEL_NAME", DEFAULT_MODEL)
    out = {
        "run_id": run_id,
        "model_name": model_name,
        "paper": "Wei et al. 2022 — Chain-of-Thought Prompting",
        "num_exemplars": len(exemplars),
        "num_test_questions": len(tests),
        "dry_run": args.dry_run,
        "summary": summary,
        "results": rows,
    }

    json_path = RESULTS_DIR / f"{run_id}.json"
    csv_path = RESULTS_DIR / f"{run_id}.csv"

    with json_path.open("w", encoding="utf-8") as f:
        json.dump(out, f, indent=2, ensure_ascii=False)

    csv_fields = [
        "id",
        "type",
        "mode",
        "gold_answer",
        "predicted_answer",
        "correct",
        "question",
        "raw_output",
    ]
    with csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=csv_fields, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow(row)

    print(f"Wrote {json_path}")
    print(f"Wrote {csv_path}")


if __name__ == "__main__":
    main()
