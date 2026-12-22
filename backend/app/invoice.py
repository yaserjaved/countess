"""Claude reads a supplier invoice (photo or PDF) into line items."""

import base64

from PIL import Image

from .images import jpeg_b64, open_image, resized
from .schemas import InvoiceRead, Usage
from .structured import parse

INVOICE_LONG_EDGE = 2576

SYSTEM_PROMPT = """You read supplier invoices and delivery notes for hotels, bars and restaurants.

Return every product line exactly once. Skip subtotals, VAT lines, deposits (Pfand), delivery fees \
and discounts that are not products.

For each line:
- description: the product as printed, including brand, variant and size.
- quantity: the number of invoiced units on that line.
- unit: how the line is counted: "case" (carton, tray, Karton, Kiste of cans/bottles), "crate" \
(returnable beer or water crate), "single" (one bottle, can, item), "kg", "l", or "other".
- units_per_pack: items in one case/crate if printed (e.g. 24x0,33l -> 24), else null.
- unit_price: price per invoiced unit before VAT, if printed, else null.
- line_total: the line amount before VAT, if printed, else null.

Dates as YYYY-MM-DD. currency as an ISO code (EUR if the invoice uses €). Numbers use a dot as the \
decimal separator, whatever the invoice uses. If something is unreadable, use null rather than guessing."""


def read_invoice(data: bytes, filename: str = "") -> tuple[InvoiceRead, Usage]:
    if filename.lower().endswith(".pdf") or data[:5] == b"%PDF-":
        source = {"type": "document", "source": {"type": "base64", "media_type": "application/pdf",
                                                  "data": base64.b64encode(data).decode("ascii")}}
    else:
        photo: Image.Image = open_image(data)
        small, _ = resized(photo, INVOICE_LONG_EDGE)
        source = {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpeg_b64(small)}}

    content = [source, {"type": "text", "text": "Read this invoice into line items."}]
    return parse(content, InvoiceRead, SYSTEM_PROMPT)
