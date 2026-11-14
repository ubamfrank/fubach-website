"""Calling a language model through OpenRouter."""

import httpx

from config import settings

URL = "https://openrouter.ai/api/v1/chat/completions"


def chat(messages: list[dict], tools: list[dict]) -> dict:
    """Send the conversation, return the assistant message."""
    body = {
        "model": settings.model,
        "messages": messages,
        "tools": tools,
        "temperature": 0.3,
        "max_tokens": 600,
    }
    headers = {"Authorization": f"Bearer {settings.openrouter_key}"}
    r = httpx.post(URL, json=body, headers=headers, timeout=60)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]
