"""One structured-output call to Claude, with the max_tokens retry and cost accounting.
Used by invoice reading, line matching, damage and labels (vision.py has its own call for counting)."""


import anthropic
from pydantic import BaseModel

from .config import MODEL_PRICES, get_settings
from .schemas import Usage


def parse[T: BaseModel](
    content: list[dict],
    output_format: type[T],
    system: str,
    model: str | None = None,
    max_tokens: tuple[int, ...] = (8000, 16000),
) -> tuple[T, Usage]:
    settings = get_settings()
    model = model or settings.claude_model
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    response = None
    for limit in max_tokens:  # retry once with more room if the answer was cut off
        response = client.messages.parse(
            model=model,
            max_tokens=limit,
            system=system,
            messages=[{"role": "user", "content": content}],
            output_format=output_format,
        )
        if response.stop_reason != "max_tokens":
            break

    assert response is not None
    if response.stop_reason == "refusal":
        raise RuntimeError("Claude declined this request")
    if response.stop_reason == "max_tokens" or response.parsed_output is None:
        raise RuntimeError("Claude's answer was cut off even after a retry")

    return response.parsed_output, usage_of(model, response.usage)


def usage_of(model: str, usage: anthropic.types.Usage) -> Usage:
    price_in, price_out = MODEL_PRICES.get(model, (0.0, 0.0))
    return Usage(
        model=model,
        input_tokens=usage.input_tokens,
        output_tokens=usage.output_tokens,
        cost_usd=(usage.input_tokens * price_in + usage.output_tokens * price_out) / 1e6,
    )


def plain_error(err: Exception) -> str:
    """What the person on the phone sees: one sentence, never the API's raw JSON."""
    if isinstance(err, anthropic.APIConnectionError):
        return "Couldn't reach the reading service. Check the signal and try again."
    if isinstance(err, anthropic.APIStatusError):
        if "credit balance" in err.message:
            return "The reading service is out of credit. Top up the Anthropic account, then try again."
        if err.status_code in (429, 500, 502, 503, 504, 529):
            return "The reading service is busy right now. Try again in a minute."
        return "The reading service couldn't handle this. Try again, or retake the photo."
    return str(err)
