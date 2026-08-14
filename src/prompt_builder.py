"""Build few-shot prompts for standard vs chain-of-thought prompting.

Paper idea (Wei et al. 2022):
- Standard: each exemplar is <question, answer>
- CoT: each exemplar is <question, chain_of_thought, answer>
Same exemplars and order for a fair comparison.
"""


def _format_standard_exemplar(exemplar: dict) -> str:
    """One few-shot example with answer only (no reasoning)."""
    return f"Q: {exemplar['question']}\nA: The answer is {exemplar['answer']}."


def _format_cot_exemplar(exemplar: dict) -> str:
    """One few-shot example with full worked reasoning + final answer."""
    # chain_of_thought already ends with "The answer is X."
    return f"Q: {exemplar['question']}\nA: {exemplar['chain_of_thought']}"


def build_standard_prompt(exemplars: list[dict], question: str) -> str:
    """Few-shot prompt that teaches direct Q -> A answering."""
    parts = [_format_standard_exemplar(ex) for ex in exemplars]
    parts.append(f"Q: {question}\nA:")
    return "\n\n".join(parts)


def build_cot_prompt(exemplars: list[dict], question: str) -> str:
    """Few-shot prompt that teaches Q -> reasoning steps -> A."""
    parts = [_format_cot_exemplar(ex) for ex in exemplars]
    parts.append(f"Q: {question}\nA:")
    return "\n\n".join(parts)
