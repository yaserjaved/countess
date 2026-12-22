"""Sales from the till: import a till export (CSV), or generate SIMULATED sales for the demo.

Quantities are in the product's counted unit (crates when crates are counted). Simulated sales are
stored with source = 'simulated' and the app labels them as such everywhere.

The simulator writes a till-export CSV and imports it through the same path as a real export, so
the CSV shape is exercised end to end."""

import csv
import io
import math
import random
from datetime import date, datetime, timedelta

from supabase import Client

# Bar trade: quiet early week, busy weekend.
WEEKDAY = [0.75, 0.8, 0.9, 1.05, 1.4, 1.55, 1.0]  # Mon..Sun
DAYS = 182


def _season(day: date) -> float:
    """December lift, a slightly busier summer terrace, otherwise flat."""
    if day.month == 12:
        return 1.25 + 0.15 * (day.day / 31)
    return 1.0 + 0.08 * math.sin((day.timetuple().tm_yday - 100) / 365 * 2 * math.pi)


def _parse_date(value: str) -> date | None:
    value = value.strip()
    for fmt in ("%Y-%m-%d", "%d.%m.%Y", "%d/%m/%Y", "%d.%m.%y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None


def _number(value: str) -> float | None:
    value = (value or "").strip().replace("€", "").replace(" ", "")
    if not value:
        return None
    if "," in value and "." in value:
        value = value.replace(".", "").replace(",", ".")
    else:
        value = value.replace(",", ".")
    try:
        return float(value)
    except ValueError:
        return None


HEADERS = {
    "date": {"date", "datum", "day", "tag"},
    "item": {"item", "product", "artikel", "name", "description"},
    "quantity": {"quantity", "qty", "menge", "anzahl"},
    "net_sales": {"net_sales", "net", "umsatz", "umsatz netto", "revenue", "net sales"},
}


def import_sales_csv(db: Client, user_id: str, text: str, source: str) -> dict:
    """Import till-export rows (date, item, quantity[, net sales]). Items are matched to the user's
    products by name, ignoring case. Returns counts and the names that matched nothing."""
    sample = text[:2000]
    dialect = csv.Sniffer().sniff(sample, delimiters=",;\t") if sample.strip() else csv.excel
    reader = csv.reader(io.StringIO(text), dialect)
    rows = list(reader)
    if not rows:
        return {"rows": 0, "products": 0, "unknown": [], "start": None, "end": None}

    header = [h.strip().lower() for h in rows[0]]
    col = {key: next((i for i, h in enumerate(header) if h in names), None) for key, names in HEADERS.items()}
    if col["date"] is None or col["item"] is None or col["quantity"] is None:
        raise ValueError("The file needs date, item and quantity columns")

    products = _user_products(db, user_id)
    by_name = {p["name"].strip().lower(): p["id"] for p in products}

    records, unknown, matched = [], set(), set()
    for raw in rows[1:]:
        if len(raw) <= max(v for v in col.values() if v is not None):
            continue
        day = _parse_date(raw[col["date"]])
        qty = _number(raw[col["quantity"]])
        name = raw[col["item"]].strip()
        product_id = by_name.get(name.lower())
        if not day or qty is None or not name:
            continue
        if not product_id:
            unknown.add(name)
            continue
        matched.add(product_id)
        net = _number(raw[col["net_sales"]]) if col["net_sales"] is not None else None
        records.append({
            "user_id": user_id, "product_id": product_id, "sold_on": day.isoformat(),
            "quantity": round(qty, 3), "net_sales": round(net, 2) if net is not None else None, "source": source,
        })

    if records:
        days = sorted(r["sold_on"] for r in records)
        # Re-importing a period replaces it rather than doubling it.
        for product_id in matched:
            db.table("sales").delete().eq("user_id", user_id).eq("product_id", product_id) \
                .gte("sold_on", days[0]).lte("sold_on", days[-1]).execute()
        for start in range(0, len(records), 1000):
            db.table("sales").insert(records[start : start + 1000]).execute()
    return {
        "rows": len(records), "products": len(matched), "unknown": sorted(unknown)[:20],
        "start": min((r["sold_on"] for r in records), default=None),
        "end": max((r["sold_on"] for r in records), default=None),
    }


def simulate_sales_csv(db: Client, user_db: Client, user_id: str, seed: int | None = None) -> str:
    """Six months of daily till sales for every product the user has counted, as a till-export CSV.

    Between the user's last two stock-takes the total sold is calibrated so the stock-loss check
    shows a realistic picture (a few percent shrinkage, one or two products clearly worse); outside
    that window sales follow the same rate. Everything is plainly simulated."""
    rng = random.Random(seed)
    products = _user_products(db, user_id)
    if not products:
        raise ValueError("Count something first: sales are simulated for the products you've counted")

    # Windows between the last two stock-takes, from the user's own view of the data (RLS).
    db.table("sales").delete().eq("user_id", user_id).eq("source", "simulated").execute()
    pairs = {r["product_id"]: r for r in (user_db.rpc("stock_loss").execute().data or [])}

    today = date.today()
    start = today - timedelta(days=DAYS)
    leaky = set(rng.sample(sorted(pairs), k=min(2, len(pairs)))) if pairs else set()

    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["date", "item", "quantity", "net_sales"])
    for p in products:
        price = float(p.get("price") or 10.0)
        pair = pairs.get(p["id"])
        window: tuple[date, date] | None = None
        if pair:
            w0 = datetime.fromisoformat(pair["previous_at"]).date()
            w1 = datetime.fromisoformat(pair["counted_at"]).date()
            throughput = float(pair["previous_count"]) + float(pair["delivered"])
            shrink = rng.uniform(0.12, 0.22) if p["id"] in leaky else rng.uniform(0.0, 0.05)
            window_sold = max(0.0, throughput - float(pair["counted"]) - throughput * shrink)
            window_days = max(1, (w1 - w0).days)
            weights = [WEEKDAY[(w0 + timedelta(d)).weekday()] for d in range(window_days)]
            daily_rate = window_sold / max(1e-9, sum(weights)) if window_sold > 0 else 0.3
            window = (w0, w1)
        else:
            daily_rate = max(0.2, float(p.get("typical") or 4) / 6)

        whole = p["pack_type"] == "single"
        for d in range(DAYS):
            day = start + timedelta(days=d)
            expected = daily_rate * WEEKDAY[day.weekday()]
            if window and window[0] <= day < window[1]:
                qty = expected  # exact inside the calibrated window
            else:
                qty = expected * _season(day) * rng.uniform(0.7, 1.3)
            qty = round(qty) if whole else round(qty, 2)
            if qty <= 0:
                continue
            writer.writerow([day.isoformat(), p["name"], qty, round(qty * price * 3.2, 2)])
    return out.getvalue()


def _user_products(db: Client, user_id: str) -> list[dict]:
    """Products this user has counted, with a typical count and the latest price paid."""
    lines = (
        db.table("count_lines")
        .select("product_id, final_count, user_count, products(id, name, pack_type, unit_price), count_sessions!inner(user_id)")
        .eq("count_sessions.user_id", user_id).limit(2000).execute().data
    )
    out: dict[str, dict] = {}
    for line in lines:
        p = line["products"]
        if not p:
            continue
        entry = out.setdefault(p["id"], {**p, "counts": []})
        entry["counts"].append(line["user_count"] if line["user_count"] is not None else line["final_count"] or 0)
    prices = (
        db.table("invoice_lines").select("product_id, paid_price, invoices!inner(created_at, count_sessions!inner(user_id))")
        .eq("invoices.count_sessions.user_id", user_id).not_.is_("paid_price", "null").limit(2000).execute().data
    )
    latest: dict[str, tuple[str, float]] = {}
    for row in prices:
        at = row["invoices"]["created_at"]
        if row["product_id"] and (row["product_id"] not in latest or latest[row["product_id"]][0] < at):
            latest[row["product_id"]] = (at, float(row["paid_price"]))
    for pid, entry in out.items():
        entry["typical"] = sorted(entry["counts"])[len(entry["counts"]) // 2] if entry["counts"] else 4
        entry["price"] = latest.get(pid, (None, entry.get("unit_price")))[1]
    return list(out.values())
