"""Settings read from the environment (backend/.env locally, the `countess` Modal secret in prod)."""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

# USD per million tokens (input, output). Used only to report cost per photo.
MODEL_PRICES: dict[str, tuple[float, float]] = {
    "claude-haiku-5-5": (0.10, 0.50),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-opus-5-5": (4.00, 20.00),
    "claude-fable-5-2": (8.00, 40.00),
}


@dataclass(frozen=True)
class Settings:
    anthropic_api_key: str
    supabase_url: str
    supabase_service_role_key: str
    # Counting photos is the hard job and gets the strong model (chosen with evals/run_eval.py).
    count_model: str
    count_effort: str
    # Invoices, labels, matching and damage use the cheap one.
    claude_model: str
    claude_long_edge: int


def get_settings() -> Settings:
    return Settings(
        anthropic_api_key=os.environ.get("ANTHROPIC_API_KEY", ""),
        supabase_url=os.environ.get("SUPABASE_URL", ""),
        supabase_service_role_key=os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""),
        count_model=os.environ.get("COUNT_MODEL") or "claude-fable-5-2",
        count_effort=os.environ.get("COUNT_EFFORT") or "low",
        claude_model=os.environ.get("CLAUDE_MODEL") or "claude-haiku-5-5",
        claude_long_edge=2576,
    )
