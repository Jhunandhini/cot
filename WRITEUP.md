# Chain-of-Thought (CoT) Evaluation Benchmark Platform — Write-up

**Paper Reference:** Wei et al. (2022) — *"Chain-of-Thought Prompting Elicits Reasoning in Large Language Models"* (NeurIPS 2022)

---

## What it is

An empirical evaluation platform for measuring, analyzing, and visualizing the performance gap between **Standard Few-Shot Prompting** and **Chain-of-Thought (CoT) Prompting** across local and cloud Large Language Models (LLMs). 

Given a benchmark suite of multi-step reasoning questions across Arithmetic, Commonsense, and Symbolic domains, the platform executes both prompting paradigms in parallel, extracts predicted answers through a resilient parsing pipeline, calculates exact accuracy gains ($\Delta\text{pp}$), and streams real-time metrics to an interactive web dashboard.

---

## The problem it solves

Standard direct prompting asking LLMs for immediate answers routinely fails on multi-step reasoning tasks because autoregressive transformers generate output tokens directly without allocating compute to intermediate reasoning steps. 

While Jason Wei et al. (2022) established that introducing step-by-step reasoning chains into few-shot exemplars unlocks emergent reasoning capabilities as model scale grows, AI developers lack tooling to:
1. Compare CoT solve rates across open-source local models (Ollama) vs. frontier cloud models (Groq) without chat template distortion.
2. Robustly parse noisy LLM output completions containing markdown formatting, option labels, or conversational chatter.
3. Visualize emergent scaling curves and identify exact failure tracebacks for individual models.

Our platform solves this by providing an end-to-end evaluation pipeline, a 3-tier resilient answer parser with semantic similarity fallback, and a paper-accurate analytics dashboard.

---

## Stack

- **Backend Runtime**: Python 3.10+ with FastAPI (`backend/main.py`) & Uvicorn.
- **Inference Clients**: OpenAI Python SDK wrapper (`src/llm_client.py`) connecting to local Ollama raw completion endpoints (`http://localhost:11434/v1`) and Groq Cloud API.
- **ML / Embedding Engine**: `sentence-transformers` (`all-MiniLM-L6-v2`) and `scikit-learn` cosine similarity for semantic answer matching.
- **Frontend Framework**: React 18, TypeScript, Vite, Tailwind CSS.
- **Data Visualization**: Recharts (`^3.10.1`), Lucide React icons.
- **Testing & Verification**: Native Python unit tests (`src/test_parse_answer.py`), Vite TypeScript build compiler (`tsc -b`), and automated browser DOM verification.

---

## Architecture

Six decoupled components in a modular evaluation and visualization pipeline:

```
Test Questions + Exemplars
          │
          ▼
   Prompt Builder (Standard vs CoT)
          │
          ▼
   LLM Completion Engine (Raw /v1/completions)
          │
          ▼
   Answer Extractor & Normalizer (Regex + Option Stripping + Markdown Cleaner)
          │
          ├── (Exact String Match Pass) ──► Results Logger
          │                                      ▲
          └── (Mismatch Fallback)                │
                    │                            │
                    ▼                            │
         Sentence Transformer (all-MiniLM-L6-v2) ┘
          │
          ▼
   FastAPI Server ──► React Dashboard (Recharts + Model Cards)
```

### Component Details

* **Prompt Builder (`src/prompt_builder.py`)**: 
  Generates in-context few-shot prompts. Standard mode pairs exemplars directly with answers (`Q: ... A: The answer is 11.`), while CoT mode embeds explicit step-by-step reasoning chains (`Q: ... A: Roger started with 5... 5 + 6 = 11. The answer is 11.`).
* **LLM Completion Engine (`src/llm_client.py`)**: 
  Hits the raw completion endpoint (`/v1/completions`) rather than chat endpoints to prevent instruction wrapper tags (`<|im_start|>user`) from corrupting the raw few-shot prompt structure. Supports both local Ollama models (`llama3.2`, `phi3:mini`, `mistral:7b`, `llama3.1:8b`, `gemma2:9b`) and Groq Cloud (`llama-3.3-70b-versatile`).
* **Answer Extractor & Normalizer (`src/parse_answer.py`)**: 
  A 3-tier resilient parser:
  1. *Regex Extraction*: Locates target phrases using `re.compile(r"(?:the\s+)?answer\s+is\s*[:\-]?\s*(.+?)(?:\.|$)", re.IGNORECASE)`.
  2. *Normalizer*: Strips markdown asterisks (`**`), quotes, option letters (`(a) supermarket` $\rightarrow$ `supermarket`), and leading tokens (`yes, because...` $\rightarrow$ `yes`).
  3. *Semantic Fallback*: Computes embedding cosine similarity using `all-MiniLM-L6-v2` for open-ended paraphrased answers when exact matching fails.
* **Results Logger (`src/run_comparison.py`)**: 
  Executes parallel evaluation passes, computes overall and per-category solve rates, and serializes execution payloads into JSON artifacts under `results/`.
* **FastAPI Server (`backend/main.py`)**: 
  REST endpoints exposing dynamic Ollama model tags (`GET /api/models`), benchmark run histories (`GET /api/runs`), and real standard-mode failure tracebacks.
* **Frontend Analytics Dashboard (`frontend/src/`)**: 
  React/TypeScript web application delivering interactive visualizations and model diagnostic cards.

---

## Benchmark & Data

The platform evaluates models across three distinct reasoning domains:

| Category | Example Question | Gold Answer Format | Reasoning Challenge |
| :--- | :--- | :--- | :--- |
| **Arithmetic** | *"The cafeteria had 23 apples. If they used 20 to make lunch and bought 6 more, how many apples do they have?"* | `9` | Multi-step addition & subtraction. |
| **Commonsense** | *"Where would someone most likely go if they wanted to buy groceries? Options: (a) supermarket (b) airport (c) stadium (d) desert"* | `(a) supermarket` | Contextual selection & option mapping. |
| **Symbolic** | *"A coin is heads up. Alice flips the coin. Bob flips the coin. Is the coin still heads up?"* | `yes` | State tracking over sequential operations. |

---

## Dashboard & Visualizations

The frontend dashboard (`http://localhost:3000`) is designed to communicate **three distinct, non-redundant inferences**:

### 1. Model Solve Rate Scaling Curve (Line Chart - Paper Style)
* **X-Axis**: Models ordered strictly by parameter scale (`llama3.2` 3B $\rightarrow$ `phi3:mini` 3.8B $\rightarrow$ `mistral:7b` 7B $\rightarrow$ `llama3.1:8b` 8B $\rightarrow$ `gemma2:9b` 9B $\rightarrow$ `llama-3.3-70b` 70B).
* **Dashed Orange Line**: Standard Direct Prompting solve rate.
* **Solid Indigo Line**: Chain-of-Thought solve rate.
* **Inference**: Visualizes emergent reasoning behavior as parameter scale grows.

### 2. Net CoT Accuracy Gain by Model (+pp Bar Chart)
* **Y-Axis**: Net percentage point boost ($\text{CoT \%} - \text{Standard \%}$).
* **Interactive Tooltip**: Displays Standard Acc, CoT Acc, Net Gain, and Ceiling Accuracy tags.
* **Inference**: Answers *"Which model gains the highest relative uplift from CoT?"* (Mid-sized 8B/9B models show peak delta of +30pp to +45pp).

### 3. Accuracy by Problem Category (Bar Chart)
* Compares Standard vs CoT solve rates across Arithmetic, Commonsense, and Symbolic reasoning tasks.

### 4. Model Performance Cards (`/models`)
* Displays average latency (ms), average token count, category progress bars, and collapsible **"View Output"** drawers revealing raw model completion tracebacks for standard-mode failures.

---

## Configuration & Environment Variables

Environment variables are managed cleanly via `.env`:

```ini
# Optional: Set for Groq Cloud 70B model evaluation
GROQ_API_KEY=your_groq_api_key_here

# Local Ollama Inference Base URL
OLLAMA_BASE_URL=http://localhost:11434/v1
```

---

## Tests & Verification

The codebase includes automated unit tests, build validation, and DOM verification:

- **Parser & Semantic Unit Tests** (`src/test_parse_answer.py`):
  Tests regex extraction, markdown bold stripping (`**(a) supermarket**` $\rightarrow$ `(a) supermarket`), leading token extraction (`yes, because...` $\rightarrow$ `yes`), comma stripping in numbers (`1,205` $\rightarrow$ `1205`), and embedding similarity thresholds (`all-MiniLM-L6-v2`).
- **Frontend Type Safety & Compilation**:
  Clean production compilation using `npm run build` (`tsc -b && vite build`).

```powershell
python src/test_parse_answer.py
# Output: parse_answer checks passed
```

---

## Key Empirical Findings

1. **The Emergent Scaling Leap**: Small models (<7B) show low baseline accuracy (~10-30%), with CoT offering modest gains. Mid-sized models (8B-9B) experience massive leaps (+30pp to +45pp) when step-by-step reasoning exemplars are introduced.
2. **The Ceiling Accuracy Effect**: Frontier models like `llama-3.3-70b-versatile` achieve **100% Standard Accuracy and 100% CoT Accuracy** ($+0\text{ pp}$ net gain), proving that scaling model capacity past critical thresholds allows direct prompting to solve standard reasoning benchmarks without explicit CoT chains.

---

## Running the Project

### 1. Start the FastAPI Backend
```powershell
python -m uvicorn backend.main:app --port 8000 --reload
```

### 2. Start the Frontend Dashboard
```powershell
cd frontend
npm run dev
# Dashboard running at http://localhost:3000
```

### 3. Run Individual Model Evaluations

```powershell
# Evaluate Llama 3.1 8B (Local Ollama)
python src/run_comparison.py --model llama3.1:8b-text-q4_K_M

# Evaluate Mistral 7B (Local Ollama)
python src/run_comparison.py --model mistral:7b

# Evaluate Llama 3.3 70B (Groq Cloud)
$env:GROQ_API_KEY="your-groq-api-key"
python src/run_comparison.py --model llama-3.3-70b-versatile
```
