"""Match invoice lines to the products that were counted, converting the invoiced quantity into the
unit that was counted (cases vs single cans). Claude does the matching: invoice text
("COCA COLA ZERO 24X0,33 DS") rarely looks like the name recognised in a photo."""

import json

from .schemas import Matching, Usage
from .structured import parse

SYSTEM_PROMPT = """You reconcile a supplier invoice with a delivery that was counted from photos.

For every invoice line, find the counted product that is the same item (same brand, variant and \
size; "Coke Zero 0,33 Dose" = "Coca-Cola Zero 330ml can"). Use null when nothing counted matches: \
that line was not delivered or not photographed.

expected_count is the invoice quantity converted into the unit that was COUNTED:
- invoice 3 cases of 24, counted as cases -> 3
- invoice 3 cases of 24, counted as single cans -> 72
- invoice 48 single bottles, counted as cases of 24 -> 2
If the conversion needs a pack size that neither side gives, keep the invoice quantity and say so \
in note. Keep note short (under 12 words) or null."""


def match_lines(invoice_lines: list[dict], counted: list[dict]) -> tuple[Matching, Usage]:
    """invoice_lines: {line, description, quantity, unit, units_per_pack};
    counted: {product, name, pack_type, units_per_pack, count}."""
    text = (
        "Invoice lines:\n" + json.dumps(invoice_lines, ensure_ascii=False, indent=1)
        + "\n\nCounted products:\n" + json.dumps(counted, ensure_ascii=False, indent=1)
        + "\n\nMatch every invoice line."
    )
    return parse([{"type": "text", "text": text}], Matching, SYSTEM_PROMPT, max_tokens=(4000, 12000))


CONTAINERS = {"case", "crate"}


def expected_in_counted_unit(line: dict, product: dict, suggested: float | None) -> tuple[float, str | None]:
    """Invoice quantity in the unit that was counted. Deterministic where the units allow it, so a
    misjudged pack size in a photo can't turn 20 crates into 40: a case or crate on the invoice and a
    case or crate counted compare 1:1; packs against singles use the pack size printed on the
    invoice first. Only unknown units fall back to Claude's conversion. Returns (value, note)."""
    quantity = float(line["quantity"])
    invoice_unit, counted = line.get("unit"), product.get("pack_type")
    printed, seen = line.get("units_per_pack"), product.get("units_per_pack")
    if invoice_unit in CONTAINERS and counted in CONTAINERS:
        note = f"Pack size differs: invoice {printed}, photo looks like {seen}" if printed and seen and printed != seen else None
        return quantity, note
    if invoice_unit in CONTAINERS and counted == "single" and (printed or seen):
        return quantity * float(printed or seen), None
    if invoice_unit == "single" and counted in CONTAINERS and (seen or printed):
        return round(quantity / float(seen or printed), 2), None
    if invoice_unit == "single" and counted == "single":
        return quantity, None
    return (suggested if suggested is not None else quantity), None
