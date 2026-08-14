"""Thin LLM API wrapper supporting local Ollama (Llama 3.2 3B) and OpenAI. Pattern logic stays outside this file."""

import os
import time

from dotenv import load_dotenv
from openai import OpenAI


DEFAULT_MODEL = "llama3.1:8b-text-q4_K_M"
DEFAULT_BASE_URL = "http://localhost:11434/v1"


def _get_client(model: str | None = None) -> OpenAI:
    load_dotenv()
    groq_key = os.getenv("GROQ_API_KEY")
    if model and ("groq" in model.lower() or "70b" in model.lower() or "llama-3.3" in model.lower()):
        if groq_key:
            return OpenAI(base_url="https://api.groq.com/openai/v1", api_key=groq_key)

    base_url = os.getenv("OPENAI_BASE_URL", DEFAULT_BASE_URL)
    api_key = os.getenv("OPENAI_API_KEY", "ollama")
    return OpenAI(base_url=base_url, api_key=api_key)


def call_llm(
    prompt: str,
    model: str | None = None,
    max_retries: int = 2,
    use_completions: bool = True,
    stop: list[str] | None = None,
) -> str:
    """Send prompt to LLM. Temperature 0 for stable comparisons.

    By default, uses raw completions endpoint (without chat templates) for true
    in-context learning evaluation. Stop sequence defaults to ["Q:"] to prevent
    generation leakage. Auto-routes Groq models to chat endpoint.
    """
    model_name = model or os.getenv("MODEL_NAME", DEFAULT_MODEL)
    client = _get_client(model_name)
    stop_seq = ["Q:"] if stop is None else stop
    is_groq = "groq" in model_name.lower() or "70b" in model_name.lower() or "llama-3.3" in model_name.lower()

    last_error: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            if use_completions and not is_groq:
                response = client.completions.create(
                    model=model_name,
                    prompt=prompt,
                    temperature=0.0,
                    max_tokens=512,
                    stop=stop_seq,
                )
                content = response.choices[0].text if response.choices else None
            else:
                response = client.chat.completions.create(
                    model=model_name,
                    messages=[{"role": "user", "content": prompt}],
                    temperature=0.0,
                    max_tokens=512,
                    stop=stop_seq,
                )
                content = response.choices[0].message.content if response.choices else None

            if not content:
                raise RuntimeError(f"Empty response from model {model_name}")
            return content.strip()
        except Exception as err:  # network / rate-limit: retry a couple times
            last_error = err
            if attempt < max_retries:
                time.sleep(1.5 * (attempt + 1))
            else:
                break

    raise RuntimeError(f"LLM call failed after retries: {last_error}")



