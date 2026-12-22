"""Process a count session end to end: download its photos, count each one, merge the counts per
product, and write lines + outlines back. Also reads the session's invoice and matches it.

The service-role client bypasses RLS, so every entry point first checks the session belongs to the
caller. Processing is idempotent: running it again replaces the previous results."""

import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import UTC, datetime

from fastapi import HTTPException
from postgrest.exceptions import APIError
from supabase import Client

from .damage import DamageFinding, find_damage, outline_damage
from .db import service_client
from .images import open_image
from .invoice import read_invoice
from .labels import read_labels
from .match import expected_in_counted_unit, match_lines
from .pipeline import count_photo_with
from .prices import check_prices, ensure_supplier
from .schemas import (
    CountSummary,
    Detection,
    InvoiceSummary,
    LabelRead,
    PhotoResult,
    ProductCount,
)
from .structured import plain_error
from .vision import clean_name

PHOTO_WORKERS = 4
MAX_POINTS = 80  # per outline piece; plenty to draw an outline on a phone


def _now() -> str:
    return datetime.now(UTC).isoformat()


def owned_session(db: Client, session_id: str, user_id: str) -> dict:
    rows = db.table("count_sessions").select("*").eq("id", session_id).limit(1).execute().data
    if not rows or rows[0]["user_id"] != user_id:
        raise HTTPException(status_code=404, detail="Count session not found")
    return rows[0]


# --- Counting ---------------------------------------------------------------------------------


@dataclass
class _Line:
    product: ProductCount  # the first sighting: name, category, pack
    final: int = 0
    confidence: float = 1.0
    reasons: list[str] = field(default_factory=list)
    photo_ids: list[str] = field(default_factory=list)
    detections: list[tuple[str, Detection]] = field(default_factory=list)  # (photo_id, detection)


def count_session(session_id: str, user_id: str) -> CountSummary:
    started = time.perf_counter()
    db = service_client()
    session = owned_session(db, session_id, user_id)
    check_damage = session["kind"] == "receiving"

    all_photos = (
        db.table("photos").select("id, storage_path, kind").eq("session_id", session_id).order("created_at")
        .execute().data
    )
    photos = [p for p in all_photos if p["kind"] == "count"]
    label_photos = [p for p in all_photos if p["kind"] == "label"]
    if not photos:
        raise HTTPException(status_code=422, detail="This count has no photos yet")

    db.table("count_sessions").update({"status": "processing", "error": None}).eq("id", session_id).execute()
    try:
        done, lock = 0, threading.Lock()

        catalogue = _known_products(db, user_id)

        def counted_one(photo: dict) -> tuple[PhotoResult, list[DamageFinding], float]:
            nonlocal done
            out = _count_one(db, photo["storage_path"], check_damage, catalogue)
            with lock:
                done += 1
                finished = done
            _progress(db, session_id, "counting", finished, len(photos))
            return out

        _progress(db, session_id, "counting", 0, len(photos))
        mark = time.perf_counter()
        # The first photo goes alone so the others can reuse its product names: otherwise the same
        # product can come back under two names and show up as two lines.
        counted = [counted_one(photos[0])]
        catalogue = list(dict.fromkeys([p.name for p in counted[0][0].products] + catalogue))
        with ThreadPoolExecutor(max_workers=PHOTO_WORKERS) as pool:
            counted += pool.map(counted_one, photos[1:])
        timings = {"count_photos": round(time.perf_counter() - mark, 2)}
        mark = time.perf_counter()
        results = [c[0] for c in counted]
        damage = [c[1] for c in counted]
        damage_cost = sum(c[2] for c in counted)

        lines = _merge(photos, results)
        product_ids = _ensure_products(db, lines)
        _write_results(db, session_id, photos, results, lines, product_ids)
        _write_damage(db, session_id, photos, results, damage, product_ids)
        timings["write_results"] = round(time.perf_counter() - mark, 2)
        mark = time.perf_counter()
        _progress(db, session_id, "checking", len(photos), len(photos))
        # Labels and invoice matching are independent: run them side by side.
        with ThreadPoolExecutor(max_workers=2) as pool:
            labels = pool.submit(_read_session_labels, db, session, label_photos, lines, product_ids)
            matching = pool.submit(_match_if_ready, db, session_id)
            label_cost = labels.result()
            matching.result()
        timings["labels_and_match"] = round(time.perf_counter() - mark, 2)

        db.table("count_sessions").update(
            {"status": "review", "processed_at": _now(), "error": None}
        ).eq("id", session_id).execute()
    except Exception as err:
        message = err.detail if isinstance(err, HTTPException) else plain_error(err)
        db.table("count_sessions").update(
            {"status": "failed", "error": str(message)[:500]}
        ).eq("id", session_id).execute()
        # An HTTP error, not a crash: a crash's 500 has no CORS header, so the phone takes it for
        # lost signal and sends the count (and pays for it) again on every sync.
        if isinstance(err, HTTPException):
            raise
        raise HTTPException(status_code=502, detail=message) from err

    return CountSummary(
        session_id=session_id,
        status="review",
        products=len(lines),
        flagged=sum(1 for line in lines.values() if line.reasons),
        photos=len(photos),
        seconds=round(time.perf_counter() - started, 2),
        cost_usd=round(sum(r.claude.cost_usd for r in results) + damage_cost + label_cost, 5),
        timings=timings,
    )


def _progress(db: Client, session_id: str, stage: str, done: int, total: int) -> None:
    """What the server is doing, for the processing screen (best effort)."""
    try:
        db.table("count_sessions").update({"progress": {"stage": stage, "done": done, "total": total}}).eq(
            "id", session_id).execute()
    except Exception as err:  # noqa: BLE001 — progress is cosmetic
        print(f"progress update failed: {err}")


def _known_products(db: Client, user_id: str) -> list[str]:
    """Products this user has confirmed before, newest first. Only confirmed counts, so a wrong
    name from an unreviewed count doesn't spread."""
    rows = (
        db.table("count_lines")
        .select("products(name), count_sessions!inner(user_id, status)")
        .eq("count_sessions.user_id", user_id).eq("count_sessions.status", "confirmed")
        .order("created_at", desc=True).limit(500).execute().data
    )
    names = [r["products"]["name"] for r in rows if r.get("products")]
    return [n for n in dict.fromkeys(names) if "not readable" not in n.lower()][:150]


def _count_one(
    db: Client, storage_path: str, check_damage: bool, catalogue: list[str]
) -> tuple[PhotoResult, list[DamageFinding], float]:
    """Count one photo. On deliveries the damage pass runs at the same time."""
    photo = open_image(db.storage.from_("photos").download(storage_path))

    def damage_pass(image):
        try:
            return find_damage(image, [])
        except Exception as err:  # noqa: BLE001 - a failed damage pass must not lose the count
            print(f"damage scan failed for {storage_path}: {err}")
            return None

    result, found = count_photo_with(photo, damage_pass if check_damage else None, catalogue=catalogue)
    if not found:
        return result, [], 0.0
    items, usage = found
    return result, outline_damage(items, result.products), usage.cost_usd


def _read_session_labels(
    db: Client,
    session: dict,
    label_photos: list[dict],
    lines: dict[str, _Line],
    product_ids: dict[str, str],
) -> float:
    """Read best-before dates from the session's label close-ups into product_batches.
    Returns the Claude cost. A failed label never fails the count."""
    db.table("product_batches").delete().eq("session_id", session["id"]).execute()
    if not label_photos:
        return 0.0
    keys = list(lines.keys())
    names = [lines[k].product.name for k in keys]

    def read(photo: dict) -> tuple[dict, LabelRead | None, float]:
        try:
            image = open_image(db.storage.from_("photos").download(photo["storage_path"]))
            label, usage = read_labels(image, names)
            return photo, label, usage.cost_usd
        except Exception as err:  # noqa: BLE001 — a label we can't read must not lose the count
            print(f"label read failed for {photo['storage_path']}: {err}")
            return photo, None, 0.0

    with ThreadPoolExecutor(max_workers=PHOTO_WORKERS) as pool:
        read_back = list(pool.map(read, label_photos))

    rows, cost = [], 0.0
    for photo, label, spent in read_back:
        cost += spent
        db.table("photos").update({"processed_at": _now()}).eq("id", photo["id"]).execute()
        if label is None:
            continue
        for d in label.dates:
            best_before = _valid_date(d.best_before)
            if not best_before:
                continue
            if d.product is not None and 0 <= d.product < len(keys):
                key = keys[d.product]
                product_id, quantity = product_ids[key], lines[key].final
            else:
                product_id, quantity = _product_by_name(db, d.name), None
            if not product_id:
                continue
            rows.append({
                "user_id": session["user_id"],
                "session_id": session["id"],
                "photo_id": photo["id"],
                "product_id": product_id,
                "best_before": best_before,
                "batch": (d.batch or "").strip()[:60] or None,
                "quantity": quantity,
            })
    if rows:
        db.table("product_batches").insert(rows).execute()
    return cost


def _product_by_name(db: Client, name: str) -> str | None:
    """A catalogue product for a label that wasn't among the counted products."""
    name = clean_name(name.strip())
    if not name:
        return None
    found = _find_product(db, name)
    if found:
        return found
    try:
        return db.table("products").insert({"name": name, "category": "other", "pack_type": "single"}).execute().data[0]["id"]
    except APIError:
        return _find_product(db, name)


def _write_damage(
    db: Client,
    session_id: str,
    photos: list[dict],
    results: list[PhotoResult],
    damage: list[list[DamageFinding]],
    product_ids: dict[str, str],
) -> None:
    db.table("damage_reports").delete().eq("session_id", session_id).execute()
    rows = []
    for photo, result, findings in zip(photos, results, damage, strict=True):
        for f in findings:
            product_id = None
            if f.product_index is not None:
                key = " ".join(result.products[f.product_index].name.lower().split())
                product_id = product_ids.get(key)
            b = f.item.box
            rows.append({
                "session_id": session_id,
                "photo_id": photo["id"],
                "product_id": product_id,
                "damage_type": f.item.damage,
                "description": f.item.description[:200],
                "units": f.item.units,
                "box": [round(b.x1), round(b.y1), round(b.x2), round(b.y2)],
                "polygon": [_simplify(piece) for piece in f.polygon] if f.polygon else None,
                "confidence": round(max(0.0, min(1.0, f.item.confidence)), 3),
            })
    if rows:
        db.table("damage_reports").insert(rows).execute()


def _merge(photos: list[dict], results: list[PhotoResult]) -> dict[str, _Line]:
    """One line per product (by name, ignoring case), summed over every photo in the session."""
    lines: dict[str, _Line] = {}
    for photo, result in zip(photos, results, strict=True):
        for product in result.products:
            key = " ".join(product.name.lower().split())
            line = lines.setdefault(key, _Line(product=product))
            line.final += product.count
            line.confidence = min(line.confidence, product.confidence)
            if product.flag_reason:
                line.reasons.append(product.flag_reason)
            line.photo_ids.append(photo["id"])
            line.detections.extend((photo["id"], d) for d in product.detections)
    return lines


def _ensure_products(db: Client, lines: dict[str, _Line]) -> dict[str, str]:
    """Catalogue id for every line, creating products the catalogue doesn't have yet."""
    ids: dict[str, str] = {}
    for key, line in lines.items():
        found = _find_product(db, line.product.name)
        if found is None:
            p = line.product
            try:
                found = db.table("products").insert({
                    "name": p.name,
                    "category": p.category,
                    "pack_type": p.pack_type,
                    "units_per_pack": p.units_per_pack if p.units_per_pack and p.units_per_pack > 0 else None,
                }).execute().data[0]["id"]
            except APIError:  # another request created it first (unique on lower(name))
                found = _find_product(db, line.product.name)
                if found is None:
                    raise
        ids[key] = found
    return ids


def _find_product(db: Client, name: str) -> str | None:
    pattern = name.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    rows = db.table("products").select("id").ilike("name", pattern).limit(1).execute().data
    return rows[0]["id"] if rows else None


def _write_results(
    db: Client,
    session_id: str,
    photos: list[dict],
    results: list[PhotoResult],
    lines: dict[str, _Line],
    product_ids: dict[str, str],
) -> None:
    photo_ids = [p["id"] for p in photos]
    db.table("detections").delete().in_("photo_id", photo_ids).eq("source", "sam").execute()
    db.table("count_lines").delete().eq("session_id", session_id).execute()

    if lines:
        db.table("count_lines").insert([
            {
                "session_id": session_id,
                "product_id": product_ids[key],
                "claude_count": line.final,
                "sam_count": None,
                "final_count": line.final,
                "confidence": round(max(0.0, min(1.0, line.confidence)), 3),
                "flagged": bool(line.reasons),
                "flag_reason": "; ".join(dict.fromkeys(line.reasons)) or None,
                "photo_ids": list(dict.fromkeys(line.photo_ids)),
            }
            for key, line in lines.items()
        ]).execute()

    detections = [
        {
            "photo_id": photo_id,
            "product_id": product_ids[key],
            "polygon": [_simplify(piece) for piece in det.polygons],
            "score": round(det.score, 3),
            "source": "sam",  # means "outlined by the counter"; the column's check has no other name
        }
        for key, line in lines.items()
        for photo_id, det in line.detections
    ]
    for start in range(0, len(detections), 500):
        db.table("detections").insert(detections[start : start + 500]).execute()

    for photo, result in zip(photos, results, strict=True):
        db.table("photos").update(
            {"width": result.width, "height": result.height, "processed_at": _now()}
        ).eq("id", photo["id"]).execute()


def _simplify(piece: list[tuple[float, float]]) -> list[list[int]]:
    step = max(1, len(piece) // MAX_POINTS)
    return [[round(x), round(y)] for x, y in piece[::step]]


# --- Invoices ---------------------------------------------------------------------------------


def read_session_invoice(session_id: str, user_id: str) -> InvoiceSummary:
    db = service_client()
    session = owned_session(db, session_id, user_id)
    rows = (
        db.table("invoices").select("id, storage_path").eq("session_id", session_id)
        .order("created_at", desc=True).limit(1).execute().data
    )
    if not rows:
        raise HTTPException(status_code=422, detail="This count has no invoice photo")
    invoice = rows[0]

    # Claim the invoice so only one request reads it. Anyone else (a retry while the first read is
    # running, or after it finished) gets the current state instead of a second, duplicate read.
    claimed = (
        db.table("invoices").update({"status": "reading", "error": None}).eq("id", invoice["id"])
        .in_("status", ["pending", "failed"]).execute().data
    )
    if not claimed:
        return _invoice_summary(db, invoice["id"], matched=_match_if_ready(db, session_id))

    try:
        data = db.storage.from_("invoices").download(invoice["storage_path"])
        parsed, usage = read_invoice(data, invoice["storage_path"])
    except Exception as err:
        message = plain_error(err)
        db.table("invoices").update({"status": "failed", "error": message[:500]}).eq("id", invoice["id"]).execute()
        raise HTTPException(status_code=502, detail=message) from err  # see count_session

    db.table("invoices").update({
        "status": "read",
        "error": None,
        "parsed": {**parsed.model_dump(), "usage": usage.model_dump()},
        "supplier": parsed.supplier,
        "invoice_number": parsed.invoice_number,
        "invoice_date": _valid_date(parsed.invoice_date),
        "currency": (parsed.currency or "EUR").upper()[:3],
    }).eq("id", invoice["id"]).execute()

    db.table("invoice_lines").delete().eq("invoice_id", invoice["id"]).execute()
    if parsed.lines:
        db.table("invoice_lines").insert([
            {
                "invoice_id": invoice["id"],
                "position": i,
                "description": line.description,
                "quantity": line.quantity,
                "unit": line.unit,
                "units_per_pack": line.units_per_pack if line.units_per_pack and line.units_per_pack > 0 else None,
                "unit_price": line.unit_price,
                "line_total": line.line_total,
            }
            for i, line in enumerate(parsed.lines)
        ]).execute()

    session_update: dict = {}
    if parsed.supplier and not session.get("supplier"):
        session_update["supplier"] = parsed.supplier
    if not session.get("supplier_id"):
        supplier_id = ensure_supplier(db, user_id, parsed.supplier or session.get("supplier"))
        if supplier_id:
            session_update["supplier_id"] = supplier_id
    if session_update:
        db.table("count_sessions").update(session_update).eq("id", session_id).execute()

    matched = _match_if_ready(db, session_id)
    return InvoiceSummary(
        invoice_id=invoice["id"],
        status="read",
        supplier=parsed.supplier,
        lines=len(parsed.lines),
        matched=matched,
    )


def _invoice_summary(db: Client, invoice_id: str, matched: int) -> InvoiceSummary:
    row = db.table("invoices").select("status, supplier").eq("id", invoice_id).limit(1).execute().data[0]
    lines = db.table("invoice_lines").select("id", count="exact").eq("invoice_id", invoice_id).execute().count
    return InvoiceSummary(
        invoice_id=invoice_id, status=row["status"], supplier=row["supplier"], lines=lines or 0, matched=matched
    )


def _valid_date(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return datetime.strptime(value[:10], "%Y-%m-%d").date().isoformat()
    except ValueError:
        return None


def _match_if_ready(db: Client, session_id: str) -> int:
    """Match the latest invoice's lines to the counted products, once both exist. Returns how many
    lines matched a counted product."""
    invoices = (
        db.table("invoices").select("id").eq("session_id", session_id).eq("status", "read")
        .order("created_at", desc=True).limit(1).execute().data
    )
    if not invoices:
        return 0
    invoice_lines = (
        db.table("invoice_lines").select("id, description, quantity, unit, units_per_pack")
        .eq("invoice_id", invoices[0]["id"]).order("position").execute().data
    )
    counted = (
        db.table("count_lines")
        .select("product_id, final_count, user_count, products(name, pack_type, units_per_pack)")
        .eq("session_id", session_id).execute().data
    )
    if not invoice_lines or not counted:
        return 0

    matching, _ = match_lines(
        [
            {"line": i, "description": l["description"], "quantity": l["quantity"], "unit": l["unit"],
             "units_per_pack": l["units_per_pack"]}
            for i, l in enumerate(invoice_lines)
        ],
        [
            {"product": i, "name": c["products"]["name"], "pack_type": c["products"]["pack_type"],
             "units_per_pack": c["products"]["units_per_pack"],
             "count": c["user_count"] if c["user_count"] is not None else c["final_count"]}
            for i, c in enumerate(counted)
        ],
    )

    by_line = {m.line: m for m in matching.matches if 0 <= m.line < len(invoice_lines)}
    matched = 0
    for i, line in enumerate(invoice_lines):
        m = by_line.get(i)
        product_id = None
        if m is not None and m.product is not None and 0 <= m.product < len(counted):
            product_id = counted[m.product]["product_id"]
            matched += 1
        expected, note = float(line["quantity"]), m.note if m else None
        if product_id is not None and m is not None:
            expected, rule_note = expected_in_counted_unit(line, counted[m.product]["products"], m.expected_count)
            note = rule_note or note
        db.table("invoice_lines").update({
            "product_id": product_id,
            "expected_count": expected,
            "match_note": note,
        }).eq("id", line["id"]).execute()
    check_prices(db, session_id)
    return matched
