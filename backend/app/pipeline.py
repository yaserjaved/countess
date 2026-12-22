"""One photo in, every product with its count, outlines and confidence out."""

import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

from .images import open_image
from .schemas import Box, Detection, PhotoResult, ProductCount
from .vision import SeenProduct, clean_name, read_photo

SURE = 0.7  # below this the line is shown first, for a person to check


def count_photo(
    source: str | Path | bytes | Image.Image,
    model: str | None = None,
    effort: str | None = None,
    catalogue: list[str] | None = None,
) -> PhotoResult:
    return count_photo_with(source, None, model=model, effort=effort, catalogue=catalogue)[0]


def count_photo_with[T](
    source: str | Path | bytes | Image.Image,
    alongside: Callable[[Image.Image], T] | None,
    model: str | None = None,
    effort: str | None = None,
    catalogue: list[str] | None = None,
) -> tuple[PhotoResult, T | None]:
    """Count a photo and run `alongside` (the damage check) at the same time."""
    started = time.perf_counter()
    photo = source if isinstance(source, Image.Image) else open_image(source)
    photo.load()  # both threads read it

    with ThreadPoolExecutor(max_workers=1) as pool:
        side = pool.submit(alongside, photo) if alongside else None
        seen, usage = read_photo(photo, model=model, effort=effort, catalogue=catalogue)
        extra = side.result() if side else None

    counts = [to_count(p) for p in seen]
    counts.sort(key=lambda c: (not c.flagged, c.confidence))  # flagged first, least sure first
    return PhotoResult(
        width=photo.width,
        height=photo.height,
        products=counts,
        claude=usage,
        seconds=round(time.perf_counter() - started, 2),
    ), extra


def to_count(p: SeenProduct) -> ProductCount:
    """Turn what was seen into a count. Packs are counted whole; a pack with empty slots is
    reported so a person can decide, because invoices bill whole packs."""
    capacity = p.units_per_pack if p.units_per_pack and p.units_per_pack > 0 else None
    single = p.pack_type == "single"
    items = sum(max(0, i.items) for i in p.instances)
    count = items if single else len(p.instances)
    confidence = round(max(0.0, min(1.0, p.confidence)), 3)

    short = [i.items for i in p.instances if not single and capacity and i.items < capacity]
    reasons = []
    if short:
        reasons.append(", ".join(f"one {p.pack_type} holds {n} of {capacity}" for n in short[:3]))
    if confidence < SURE:
        reasons.append((p.doubt or "Not sure about this one").strip())

    return ProductCount(
        name=clean_name(p.name),
        category=p.category,
        pack_type=p.pack_type,
        units_per_pack=None if single else capacity,
        count=count,
        items=items,
        confidence=confidence,
        flagged=bool(reasons),
        flag_reason="; ".join(reasons) or None,
        detections=[Detection(polygons=[_corners(i.box)], score=confidence) for i in p.instances],
    )


def _corners(b: Box) -> list[tuple[float, float]]:
    return [(b.x1, b.y1), (b.x2, b.y1), (b.x2, b.y2), (b.x1, b.y2)]
