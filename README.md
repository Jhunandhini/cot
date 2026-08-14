# Chain-of-Thought Prompting (from scratch)

Implements **Wei et al., 2022** — *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models* — for the agentic patterns assessment.

Built from scratch in pure Python without high-level agent frameworks (no LangChain, LangGraph, CrewAI, or AutoGen). Uses the standard `openai` Python SDK to communicate with local **Ollama** models or OpenAI-compatible endpoints (e.g. Groq).

---

## Key Features & Fixes

1. **In-Context CoT Prompting**: Few-shot exemplars with worked step-by-step solutions (`Q -> reasoning steps -> A`).
2. **Standard Prompting Baseline**: Identical few-shot exemplars without reasoning steps (`Q -> A`) for fair A/B comparison.
3. **Leakage Prevention**: Uses `stop=["Q:"]` generation stop sequence and first-match answer extraction in `parse_answer.py` to eliminate prompt contamination.
4. **Embedding Semantic Matching**: Optional embedding-based evaluation (`--use-semantic-matching`) using `SentenceTransformer("all-MiniLM-L6-v2")` and Cosine Similarity for commonsense reasoning paraphrases.
5. **Multi-Model Scaling Benchmark**: Easy testing across parameter scale tiers (3B, 8B, 70B) to verify the paper's emergent scaling curve.

---

## Project Layout

```text
cot-prompting/
  data/exemplars.json        # 10 hand-written few-shot ⟨Q, CoT, A⟩ worked examples
  data/test_questions.json   # 10 held-out multi-step maths + logic questions
  src/prompt_builder.py      # Standard vs CoT prompt builders
  src/llm_client.py          # OpenAI SDK wrapper with stop=["Q:"] support
  src/parse_answer.py        # First-answer extraction & SentenceTransformer similarity
  src/run_comparison.py      # A/B comparison benchmark & accuracy logger
  src/test_parse_answer.py   # Unit tests for answer parsing & semantic matching
  results/                   # Exported JSON and CSV benchmark reports
  .env                       # Environment configuration (base URL, API key, default model)
  requirements.txt           # Project dependencies
```

---

## Setup

```bash
cd cot-prompting
python -m venv venv
venv\Scripts\activate        # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
```

Ensure Ollama is running locally and pull your target models:

```bash
ollama pull llama3.1:8b-text-q4_K_M
ollama pull phi3:mini
```

---

## Usage

### 1. Run Unit Tests
```bash
python src/test_parse_answer.py
```

### 2. Run Comparison Benchmark

```bash
# Full comparison (10 test questions × 2 modes = 20 queries)
python src/run_comparison.py

# Smoke test (Dry run - build prompts only without calling LLM)
python src/run_comparison.py --dry-run

# Limit run to first 2 test questions
python src/run_comparison.py --limit 2

# Enable embedding-based semantic similarity for answer matching
python src/run_comparison.py --use-semantic-matching --semantic-threshold 0.75
```

### 3. Evaluate Across Model Parameter Tiers

```bash
# Tier 1 (Small 3.8B Model)
python src/run_comparison.py --model phi3:mini

# Tier 2 (Medium 8B Model)
python src/run_comparison.py --model llama3.1:8b-text-q4_K_M

# Tier 3 (Frontier 70B Model via Groq API)
$env:OPENAI_BASE_URL="https://api.groq.com/openai/v1"
$env:OPENAI_API_KEY="gsk_your_groq_api_key"
python src/run_comparison.py --model llama-3.3-70b-versatile
```

Results are saved to `results/run_YYYYMMDD_HHMMSS.json` and `.csv`.

---

## How This Maps to the Paper (Wei et al., 2022)

| Paper Concept | Implementation in Code |
|---|---|
| Few-shot CoT ⟨input, chain of thought, output⟩ | `build_cot_prompt()` + [`data/exemplars.json`](file:///c:/Users/JHUNANDHINI/Downloads/cot-prompting-fixed/data/exemplars.json) |
| Standard Few-shot ⟨input, output⟩ | `build_standard_prompt()` |
| Identical exemplars for fair baseline | Shared exemplar dataset in [`data/exemplars.json`](file:///c:/Users/JHUNANDHINI/Downloads/cot-prompting-fixed/data/exemplars.json) |
| Low-randomness / greedy decoding | `temperature=0.0` in [`src/llm_client.py`](file:///c:/Users/JHUNANDHINI/Downloads/cot-prompting-fixed/src/llm_client.py) |
| Generation bounds & stop sequence | `stop=["Q:"]` in `call_llm()` |
| Answer extraction & scoring | `parse_answer()` + `answers_match()` in [`src/parse_answer.py`](file:///c:/Users/JHUNANDHINI/Downloads/cot-prompting-fixed/src/parse_answer.py) |

---

## Notes for Markers / Video Walkthrough

- **Worked Solutions**: Exemplars contain complete worked steps, not just "think step by step."
- **Zero Overlap**: Test questions in `data/test_questions.json` are strictly held-out from exemplars.
- **Robust Parsing**: Includes first-completion pattern extraction to prevent multi-question generation leakage and sentence-transformer semantic matching for free-text answers.
