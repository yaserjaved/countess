"""One grounded read of a photo: Claude boxes every counted unit (a crate, a case or a loose item)
and says how many items each holds. The numbers are then added up in code, so a count is always
backed by outlines the user can see and correct."""

import math
import re

import anthropic
from PIL import Image
from pydantic import BaseModel, Field

from .config import get_settings
from .images import jpeg_b64, resized
from .schemas import Box, Category, PackType, Usage
from .structured import usage_of

# Claude's high-resolution limits: anything larger is shrunk again by the API, which would shift
# every box it returns.
MAX_EDGE = 2576
MAX_VISUAL_TOKENS = 4784
PATCH = 28


class Instance(BaseModel):
    box: Box = Field(description="Tight box around this one unit, in pixels of the image")
    items: int = Field(description="Bottles/cans/packets this unit holds: 1 for a loose item")


class SeenProduct(BaseModel):
    name: str = Field(description="Brand, variant, size and container, e.g. 'Fanta Orange 1.0L bottle'")
    category: Category
    pack_type: PackType = Field(description="single = loose items; case or crate = packs counted whole")
    units_per_pack: int | None = Field(description="Capacity of one case or crate, null for singles")
    instances: list[Instance]
    confidence: float = Field(description="0 to 1: how sure you are of both the identification and the count")
    doubt: str | None = Field(description="If anything is uncertain, say what in under 10 words, else null")


class Reading(BaseModel):
    products: list[SeenProduct]


SYSTEM_PROMPT = """You count deliveries and stock for bars, bistros and hotel storerooms from phone \
photos. Your numbers are checked against supplier invoices, so a confident wrong number is worse \
than an honest doubt.

Work crate by crate and shelf by shelf, then report each product once.

Identify
- Read labels, and tell variants apart by label, liquid colour, cap and bottle shape. Flavours and \
sizes are separate products.
- What is in a crate matters, not the brand moulded into the crate: a Coca-Cola crate often carries \
Sprite, Fanta or mezzo mix.
- Logos are often half hidden by crate walls or turned away. Identify from the visible part together with label colour, liquid colour and cap.
- Special editions, anniversary or seasonal label designs of the same drink and size are ONE product: use the plain product name (a supplier invoices them as one article). Flavours and sizes stay separate.
- Name the product, never its condition.

Count
- Bottles or cans in a crate, case, tray or multipack: pack_type crate or case, one instance per \
physical crate or pack, units_per_pack = its capacity (printed on it, such as "12 x 1.0 L", or the \
standard layout), and items = how many it holds.
- Closed stacks hide most bottles. Treat a crate as full unless you can see empty slots. Never \
report only the bottles you happen to see through a window.
- Open from above: count the caps or tops to get items, and note empty slots.
- Crates are often seen corner-on, showing a wide side and a narrow side that meet at an angle, each with its own printing. That is ONE crate. Before reporting, find the corner posts and check that no crate is counted once per side.
- Loose items: pack_type single, one instance per item, items = 1. Count partly hidden items you \
can identify.
- Count what the photo is of: units that are wholly or mostly in the picture. Skip units mostly cut \
off by the photo's edge, or only glimpsed behind or beside the ones being photographed. They belong \
to another photo, and counting them here would count them twice.
- Ignore products far in the background, price signs, posters and reflections.

Box each instance tightly around its whole visible area."""


_CONDITION = r"(crushed|dented|damaged|broken|cracked|leaking|torn|squashed|flattened|wilted|bruised)"


def clean_name(name: str) -> str:
    """Catalogue names describe the product, not its state: 'Crushed Coca-Cola can, dented' ->
    'Coca-Cola can'. Damage is recorded separately, so one product doesn't split into many."""
    cleaned = re.sub(rf"^\s*{_CONDITION}\s+", "", name, flags=re.IGNORECASE)
    cleaned = re.sub(rf"\s*\([^)]*\b{_CONDITION}\b[^)]*\)", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(rf"\s*,\s*{_CONDITION}\b[^,]*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" ,")
    return cleaned or name


def fit_for_claude(photo: Image.Image) -> tuple[Image.Image, float]:
    """The largest copy Claude will see unchanged, and the factor back to the original."""
    long_edge = min(MAX_EDGE, max(photo.size))
    while True:
        ratio = long_edge / max(photo.size)
        w, h = round(photo.width * ratio), round(photo.height * ratio)
        if math.ceil(w / PATCH) * math.ceil(h / PATCH) <= MAX_VISUAL_TOKENS:
            return resized(photo, long_edge)
        long_edge -= PATCH


def read_photo(
    photo: Image.Image,
    model: str | None = None,
    effort: str | None = None,
    catalogue: list[str] | None = None,
) -> tuple[list[SeenProduct], Usage]:
    """Returns the products with boxes in full-resolution pixels."""
    settings = get_settings()
    model = model or settings.count_model
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    small, scale_up = fit_for_claude(photo)

    ask = f"This image is {small.width}x{small.height} pixels. Count everything in it." + _stocked(catalogue)
    content = [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpeg_b64(small)}},
        {"type": "text", "text": ask},
    ]
    response = client.messages.parse(
        model=model,
        max_tokens=20000,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": content}],
        output_format=Reading,
        output_config={"effort": effort or settings.count_effort},
        # If a safety classifier declines a harmless stock photo, the API retries another model.
        extra_headers={"anthropic-beta": "server-side-fallback-2026-07-01"},
        extra_body={"fallbacks": "default"},
    )
    if response.stop_reason == "refusal":
        raise RuntimeError("Claude declined this photo")
    if response.stop_reason == "max_tokens" or response.parsed_output is None:
        raise RuntimeError("Too much in one photo to list. Take it in two closer shots.")

    products = [
        p.model_copy(update={"instances": [i.model_copy(update={"box": i.box.scaled(scale_up)}) for i in p.instances]})
        for p in response.parsed_output.products
        if p.instances
    ]
    return products, usage_of(model, response.usage)


def _stocked(catalogue: list[str] | None) -> str:
    if not catalogue:
        return ""
    return "\n\nProducts this business already stocks. When one matches, use its name exactly:\n" + "\n".join(
        f"- {n}" for n in catalogue
    )
