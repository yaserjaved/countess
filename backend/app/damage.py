"""Damage check: a second Claude pass over a delivery photo lists damaged units, each with a box.
It runs at the same time as the count, then each damaged unit is attached to the counted unit it
overlaps most."""

from dataclasses import dataclass

from PIL import Image

from .images import jpeg_b64
from .schemas import DamageItem, DamageScan, Detection, ProductCount, Usage
from .structured import parse
from .vision import fit_for_claude

MIN_CONFIDENCE = 0.55  # below this it's more likely glare, shadow or packaging folds

SYSTEM_PROMPT = """You inspect deliveries to hotels, bars and restaurants for damage.

List only units that are clearly damaged: dented or crushed cans and cases, broken or cracked \
bottles, leaking or wet packaging, torn cases, wilted produce, bruised fruit. Ignore normal wear, \
glare, shadows, tape, printed graphics and the natural shape of packaging. If nothing is damaged, \
return an empty list: most deliveries arrive fine.

For each damaged unit, give the number of the product from the numbered list (null if it isn't \
listed), a tight box around the damaged unit in pixels of the image you see, and how many counted units \
are affected (one crushed case = 1 if cases are counted)."""


@dataclass
class DamageFinding:
    item: DamageItem  # box in full-resolution pixels
    product_index: int | None  # index into the photo's products
    polygon: list[list[tuple[float, float]]] | None


def scan_damage(photo: Image.Image, products: list[ProductCount]) -> tuple[list[DamageFinding], Usage]:
    """Find damage and outline it, for an already counted photo."""
    items, usage = find_damage(photo, [p.name for p in products])
    return outline_damage(items, products), usage


def outline_damage(items: list[tuple[DamageItem, str | None]], products: list[ProductCount]) -> list[DamageFinding]:
    """Attach each damage item to a counted product: by name when the damage pass had the names,
    otherwise to the counted unit it overlaps most."""
    by_name = {" ".join(p.name.lower().split()): i for i, p in enumerate(products)}
    findings = []
    for item, name in items:
        index = by_name.get(" ".join(name.lower().split())) if name else None
        candidates = [index] if index is not None else range(len(products))
        best, best_overlap, best_index = None, 0.3, index
        for i in candidates:
            for det in products[i].detections:
                overlap = _overlap(item, det)
                if overlap > best_overlap:
                    best, best_overlap, best_index = det.polygons, overlap, i
        findings.append(DamageFinding(item=item, product_index=best_index, polygon=best))
    return findings


def find_damage(photo: Image.Image, names: list[str]) -> tuple[list[tuple[DamageItem, str | None]], Usage]:
    """Claude's damage pass. Needs only the product names, so it can run while SAM is counting.
    Returns each confident damage item (box in full-resolution pixels) with its product name."""
    small, scale_up = fit_for_claude(photo)
    content = [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpeg_b64(small)}},
        {
            "type": "text",
            "text": f"This image is {small.width}x{small.height} pixels. Products counted in it:\n"
            + ("\n".join(f"{i}. {n}" for i, n in enumerate(names)) if names else "(none identified)")
            + "\nList any damaged units.",
        },
    ]
    scan, usage = parse(content, DamageScan, SYSTEM_PROMPT)
    found = [i.model_copy(update={"box": i.box.scaled(scale_up)}) for i in scan.items]

    items: list[tuple[DamageItem, str | None]] = []
    for item in found:
        if item.confidence < MIN_CONFIDENCE:
            continue
        item = item.model_copy(update={"units": max(1, item.units)})
        index = item.product if item.product is not None and 0 <= item.product < len(names) else None
        items.append((item, names[index] if index is not None else None))
    return items, usage


def _overlap(item: DamageItem, det: Detection) -> float:
    """Share of the smaller of the two boxes (damage, counted unit) that they have in common."""
    xs = [x for piece in det.polygons for x, _ in piece]
    ys = [y for piece in det.polygons for _, y in piece]
    if not xs:
        return 0.0
    b = item.box
    x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
    shared = max(0.0, min(x1, b.x2) - max(x0, b.x1)) * max(0.0, min(y1, b.y2) - max(y0, b.y1))
    smaller = min((x1 - x0) * (y1 - y0), (b.x2 - b.x1) * (b.y2 - b.y1))
    return shared / smaller if smaller > 0 else 0.0
