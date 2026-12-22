"""Expiry dates: Claude reads best-before dates and batch numbers from label close-ups."""

from PIL import Image

from .config import get_settings
from .images import jpeg_b64, resized
from .schemas import LabelRead, Usage
from .structured import parse

SYSTEM_PROMPT = """You read product labels photographed in hotel, bar and restaurant storerooms.

For every product whose label is visible, read the best-before / use-by date ("MHD", "mindestens \
haltbar bis", "best before", "use by", "EXP", "BBE") and the batch or lot number ("L", "LOT", \
"Charge"). Ignore production and packing dates ("MFD", "MFG", "PROD", "packed on"). Dates as YYYY-MM-DD; if only month and year are printed use the last day of that month; \
two-digit years are 20xx. If no date is readable, leave that product out.

product: the number of the matching product from the numbered list, or null if it isn't listed; \
then give its name as printed (brand, variant, size)."""


def read_labels(photo: Image.Image, products: list[str]) -> tuple[LabelRead, Usage]:
    small, _ = resized(photo, get_settings().claude_long_edge)
    listed = "\n".join(f"{i}. {name}" for i, name in enumerate(products)) or "(none)"
    content = [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpeg_b64(small)}},
        {"type": "text", "text": f"Products counted in this delivery:\n{listed}\nRead every best-before date and batch."},
    ]
    return parse(content, LabelRead, SYSTEM_PROMPT)
