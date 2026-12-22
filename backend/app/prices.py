"""Invoice price check: what was paid per counted unit against what it should have been.

The reference is the contract price for this supplier and product, else the last price paid for the
product (same supplier first, then any). The app flags anything more than 2% above it."""

from postgrest.exceptions import APIError
from supabase import Client


def ensure_supplier(db: Client, user_id: str, name: str | None) -> str | None:
    """The caller's supplier row for this name (case-insensitive), created on first sight."""
    name = (name or "").strip()
    if not name:
        return None
    pattern = name.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")

    def find() -> str | None:
        rows = db.table("suppliers").select("id").eq("user_id", user_id).ilike("name", pattern).limit(1).execute().data
        return rows[0]["id"] if rows else None

    found = find()
    if found:
        return found
    try:
        return db.table("suppliers").insert({"user_id": user_id, "name": name}).execute().data[0]["id"]
    except APIError:  # created by a parallel request (unique on user_id + lower(name))
        return find()


def paid_per_unit(line: dict) -> float | None:
    """Price paid per counted unit: the line total (or unit price × quantity) over the expected count."""
    quantity = float(line.get("quantity") or 0)
    expected = float(line.get("expected_count") or quantity or 0)
    if line.get("line_total") is not None:
        total = float(line["line_total"])
    elif line.get("unit_price") is not None:
        total = float(line["unit_price"]) * quantity
    else:
        return None
    return round(total / expected, 4) if expected > 0 else None


def check_prices(db: Client, session_id: str) -> None:
    """Store paid and reference price on every matched line of the session's invoice."""
    session = db.table("count_sessions").select("user_id, supplier_id").eq("id", session_id).limit(1).execute().data
    if not session:
        return
    user_id, supplier_id = session[0]["user_id"], session[0]["supplier_id"]
    invoices = (
        db.table("invoices").select("id").eq("session_id", session_id).eq("status", "read")
        .order("created_at", desc=True).limit(1).execute().data
    )
    if not invoices:
        return
    lines = (
        db.table("invoice_lines").select("id, product_id, quantity, unit_price, line_total, expected_count")
        .eq("invoice_id", invoices[0]["id"]).execute().data
    )
    for line in lines:
        update: dict = {"paid_price": paid_per_unit(line), "reference_price": None, "reference_source": None}
        if line["product_id"]:
            reference = _contract_price(db, supplier_id, line["product_id"])
            if reference is not None:
                update.update(reference_price=reference, reference_source="contract")
            else:
                last = _last_paid(db, user_id, line["product_id"], session_id, supplier_id)
                if last is not None:
                    update.update(reference_price=last, reference_source="last_paid")
        db.table("invoice_lines").update(update).eq("id", line["id"]).execute()


def _contract_price(db: Client, supplier_id: str | None, product_id: str) -> float | None:
    if not supplier_id:
        return None
    rows = (
        db.table("contract_prices").select("unit_price").eq("supplier_id", supplier_id)
        .eq("product_id", product_id).limit(1).execute().data
    )
    return float(rows[0]["unit_price"]) if rows else None


def _last_paid(db: Client, user_id: str, product_id: str, session_id: str, supplier_id: str | None) -> float | None:
    """The most recent price paid for this product on an earlier delivery (same supplier preferred)."""
    query = (
        db.table("invoice_lines")
        .select("paid_price, quantity, unit_price, line_total, expected_count, "
                "invoices!inner(created_at, session_id, count_sessions!inner(user_id, supplier_id))")
        .eq("product_id", product_id)
        .eq("invoices.count_sessions.user_id", user_id)
        .neq("invoices.session_id", session_id)
        .order("created_at", desc=True, foreign_table="invoices")
        .limit(50)
    )
    rows = query.execute().data
    if not rows:
        return None
    rows.sort(key=lambda r: r["invoices"]["created_at"], reverse=True)
    same = [r for r in rows if supplier_id and r["invoices"]["count_sessions"]["supplier_id"] == supplier_id]
    for row in same or rows:
        price = row["paid_price"] if row["paid_price"] is not None else paid_per_unit(row)
        if price is not None:
            return float(price)
    return None
