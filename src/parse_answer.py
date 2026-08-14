"""Extract a final answer from model output for scoring.

We follow the paper style: prefer the last 'The answer is X' phrase.
Both standard and CoT modes are parsed with the same rules.
"""

import re


ANSWER_PATTERNS = [
    # "The answer is 11." / "answer is no"
    re.compile(r"(?:the\s+)?answer\s+is\s*[:\-]?\s*(.+?)(?:\.|$)", re.IGNORECASE),
    # "Final answer: 11"
    re.compile(r"final\s+answer\s*[:\-]?\s*(.+?)(?:\.|$)", re.IGNORECASE),
]


def normalize_answer(text: str) -> str:
    """Make answers comparable (strip markdown, quotes, punctuation, lowercase yes/no)."""
    if text is None:
        return ""
    cleaned = text.strip()
    # Strip markdown bold/italic/code formatting: **x**, *x*, __x__, `x`
    cleaned = re.sub(r"^[\*_`]+|[\*_`]+$", "", cleaned).strip()
    cleaned = cleaned.strip("\"'`")
    cleaned = cleaned.rstrip(".")
    # remove thousands separators in numbers like 1,205
    if re.fullmatch(r"[\d,]+", cleaned):
        cleaned = cleaned.replace(",", "")
    # yes/no normalize: extract leading yes/no even if trailing explanation is attached
    lower = cleaned.lower()
    m_yn = re.match(r"^(yes|y|true|no|n|false)\b", lower)
    if m_yn:
        val = m_yn.group(1)
        return "yes" if val in {"yes", "y", "true"} else "no"

    # if the capture still has trailing words, keep first token for short answers
    return cleaned.strip().lower()


def parse_answer(raw_text: str, mode: str = "cot") -> str:
    """Pull the predicted final answer out of free-form model text.

    Extracts the first explicit answer phrase ('The answer is X') or first answer token
    from the target completion to prevent prompt leakage from subsequent questions.
    """
    if not raw_text:
        return ""

    text = raw_text.strip()

    # Prefer the *first* explicit answer phrase from the completion.
    matches = []
    for pattern in ANSWER_PATTERNS:
        for match in pattern.finditer(text):
            matches.append(match)

    if matches:
        # Sort by start position to get the earliest match in the text
        matches.sort(key=lambda m: m.start())
        return normalize_answer(matches[0].group(1))

    # Fallback: first standalone number in the text (do NOT take the last number)
    numbers = re.findall(r"-?\d+(?:,\d{3})*(?:\.\d+)?", text)
    if numbers:
        return normalize_answer(numbers[0])

    # Fallback: first yes/no word
    yn = re.findall(r"\b(yes|no)\b", text, flags=re.IGNORECASE)
    if yn:
        return normalize_answer(yn[0])

    # First non-empty line as weak fallback
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if lines:
        return normalize_answer(lines[0])

    return ""


_transformer_model = None


def _get_transformer_model():
    global _transformer_model
    if _transformer_model is None:
        from sentence_transformers import SentenceTransformer

        _transformer_model = SentenceTransformer("all-MiniLM-L6-v2")
    return _transformer_model


def semantic_match(gold: str, prediction: str, threshold: float = 0.75) -> tuple[bool, float]:
    """Compute embedding semantic similarity using all-MiniLM-L6-v2."""
    if not gold or not prediction:
        return False, 0.0
    from sklearn.metrics.pairwise import cosine_similarity

    model = _get_transformer_model()
    embeddings = model.encode([gold, prediction])
    score = float(cosine_similarity([embeddings[0]], [embeddings[1]])[0][0])
    return score >= threshold, score


def answers_match(
    predicted: str,
    gold: str,
    use_semantic: bool = True,
    similarity_threshold: float = 0.75,
) -> bool:
    """Exact match after normalization, with option prefix stripping & semantic similarity fallback."""
    pred_norm = normalize_answer(predicted)
    gold_norm = normalize_answer(gold)

    if pred_norm == gold_norm:
        return True

    # Check option label equivalence e.g. "(a) supermarket" vs "supermarket"
    pred_no_opt = re.sub(r"^\(?[a-eA-E][\.\)\s]+", "", pred_norm).strip()
    gold_no_opt = re.sub(r"^\(?[a-eA-E][\.\)\s]+", "", gold_norm).strip()

    if pred_no_opt and gold_no_opt and pred_no_opt == gold_no_opt:
        return True

    if use_semantic and predicted and gold:
        matched, _ = semantic_match(gold, predicted, threshold=similarity_threshold)
        return matched

    return False
