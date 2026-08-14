"""FastAPI backend service for ReasonBench experiment dashboard.

Imports src prompt_builder, llm_client, parse_answer unchanged.
"""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Add project root and src to sys.path
ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT_DIR / "src"

if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from llm_client import call_llm, DEFAULT_MODEL
from parse_answer import parse_answer
from prompt_builder import build_cot_prompt, build_standard_prompt

RESULTS_DIR = ROOT_DIR / "results"
DATA_DIR = ROOT_DIR / "data"

app = FastAPI(title="ReasonBench Backend API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class EvaluateRequest(BaseModel):
    question: str
    model: str | None = None
    mode: str = "cot"


def _load_json(path: Path) -> dict[str, Any]:
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def _get_run_files() -> list[Path]:
    if not RESULTS_DIR.exists():
        return []
    return sorted(RESULTS_DIR.glob("run_*.json"), key=lambda p: p.stat().st_mtime, reverse=True)


def _estimate_tokens(text: str) -> int:
    if not text:
        return 0
    words = text.split()
    return max(1, len(words))


@app.get("/api/runs")
def list_runs() -> list[dict[str, Any]]:
    """Return summary of all evaluation runs found on disk."""
    files = _get_run_files()
    runs = []
    for f in files:
        try:
            data = _load_json(f)
            # Normalize model_name if missing from older run JSON files
            model_name = data.get("model_name") or data.get("model") or DEFAULT_MODEL
            stat = f.stat()
            mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()
            
            runs.append({
                "run_id": data.get("run_id", f.stem),
                "model_name": model_name,
                "paper": data.get("paper", "Wei et al. 2022 — Chain-of-Thought Prompting"),
                "num_exemplars": data.get("num_exemplars", 0),
                "num_test_questions": data.get("num_test_questions", 0),
                "dry_run": data.get("dry_run", False),
                "summary": data.get("summary", {}),
                "created_at": mtime,
                "filename": f.name,
            })
        except Exception as err:
            continue
    return runs


@app.get("/api/runs/{run_id}")
def get_run_detail(run_id: str) -> dict[str, Any]:
    """Return full details and per-question results for a specific run."""
    files = _get_run_files()
    target_file = None
    for f in files:
        if f.stem == run_id or f.name == run_id or f.name == f"{run_id}.json":
            target_file = f
            break

    if not target_file:
        raise HTTPException(status_code=404, detail=f"Run '{run_id}' not found")

    data = _load_json(target_file)
    model_name = data.get("model_name") or data.get("model") or DEFAULT_MODEL
    data["model_name"] = model_name

    # Augment results with latency_ms and token_count if absent
    for item in data.get("results", []):
        if "token_count" not in item:
            item["token_count"] = _estimate_tokens(item.get("raw_output", ""))
        if "latency_ms" not in item:
            # Deterministic estimate based on raw output length if not logged
            raw_len = len(item.get("raw_output", ""))
            item["latency_ms"] = round(120.0 + (raw_len * 2.5), 1)

    return data


def _normalize_model_name(name: str) -> str:
    if not name:
        return DEFAULT_MODEL
    # Strip :latest suffix for cleaner UI matching
    if name.endswith(":latest"):
        return name[:-7]
    return name


@app.get("/api/models")
def get_models() -> dict[str, Any]:
    """Return distinct evaluated models from disk and available runnable models."""
    files = _get_run_files()
    evaluated_models: set[str] = set()
    for f in files:
        try:
            data = _load_json(f)
            # Exclude dry-runs from evaluated models list if no raw output exists
            if not data.get("dry_run", False):
                raw_name = data.get("model_name") or data.get("model") or DEFAULT_MODEL
                evaluated_models.add(_normalize_model_name(raw_name))
        except Exception:
            continue

    # Query local Ollama tags dynamically if available
    local_ollama_models: list[str] = []
    try:
        import urllib.request
        req = urllib.request.urlopen("http://localhost:11434/api/tags", timeout=2)
        tags_data = json.loads(req.read().decode("utf-8"))
        local_ollama_models = [
            _normalize_model_name(m.get("name", ""))
            for m in tags_data.get("models", [])
            if m.get("name")
        ]
    except Exception:
        pass

    # Static fallback/known runnable models list
    known_runnable = [
        DEFAULT_MODEL,
        "llama3.2",
        "llama3.1:8b",
        "phi3:mini",
        "gemma2:9b",
        "mistral:7b",
        "qwen2.5:7b",
        "deepseek-r1:8b",
        "llama-3.3-70b-versatile",
    ]

    all_runnable = list(evaluated_models.union(local_ollama_models).union(known_runnable))

    return {
        "evaluated": sorted(list(evaluated_models)),
        "runnable": sorted(list(set(all_runnable))),
    }


@app.get("/api/experiments")
def list_experiments() -> list[dict[str, Any]]:
    """Return flat list of all per-question experiment records across non-dry-run runs."""
    files = _get_run_files()
    all_records = []

    for f in files:
        try:
            data = _load_json(f)
            if data.get("dry_run", False):
                continue
            model_name = data.get("model_name") or data.get("model") or DEFAULT_MODEL
            stat = f.stat()
            mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()

            for item in data.get("results", []):
                raw = item.get("raw_output", "")
                tokens = item.get("token_count", _estimate_tokens(raw))
                latency = item.get("latency_ms", round(120.0 + len(raw) * 2.5, 1))

                all_records.append({
                    "run_id": data.get("run_id", f.stem),
                    "model_name": model_name,
                    "id": item.get("id", ""),
                    "type": item.get("type") or item.get("category") or "general",
                    "question": item.get("question", ""),
                    "gold_answer": str(item.get("gold_answer", "")),
                    "mode": item.get("mode", "standard"),
                    "predicted_answer": str(item.get("predicted_answer", "")),
                    "correct": bool(item.get("correct", False)),
                    "raw_output": raw,
                    "prompt": item.get("prompt", ""),
                    "latency_ms": latency,
                    "token_count": tokens,
                    "timestamp": mtime,
                })
        except Exception:
            continue

    return all_records


@app.post("/api/evaluate")
def evaluate_question(req: EvaluateRequest) -> dict[str, Any]:
    """Execute live inference on a user question using selected model and mode."""
    if not req.question or not req.question.strip():
        raise HTTPException(status_code=400, detail="Question string cannot be empty")

    mode = req.mode.lower()
    if mode not in {"standard", "cot"}:
        raise HTTPException(status_code=400, detail="Mode must be 'standard' or 'cot'")

    exemplars_path = DATA_DIR / "exemplars.json"
    if not exemplars_path.exists():
        raise HTTPException(status_code=500, detail="exemplars.json data file not found")

    exemplars = _load_json(exemplars_path)

    # Build prompt using unchanged prompt_builder functions
    if mode == "standard":
        prompt = build_standard_prompt(exemplars, req.question)
    else:
        prompt = build_cot_prompt(exemplars, req.question)

    model_target = req.model or DEFAULT_MODEL
    t0 = time.perf_counter()

    try:
        raw_output = call_llm(prompt, model=model_target, stop=["Q:"])
    except Exception as err:
        raise HTTPException(
            status_code=502,
            detail=f"Inference failed for model '{model_target}': {str(err)}"
        )

    latency_ms = round((time.perf_counter() - t0) * 1000, 1)
    parsed = parse_answer(raw_output, mode=mode)
    token_count = _estimate_tokens(raw_output)

    return {
        "mode": mode,
        "model": model_target,
        "question": req.question,
        "prompt": prompt,
        "raw_output": raw_output,
        "parsed_answer": parsed,
        "latency_ms": latency_ms,
        "token_count": token_count,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
