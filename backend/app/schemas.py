"""Pydantic models shared by the detection pipeline and the API."""

from typing import Literal

from pydantic import BaseModel, Field

Category = Literal[
    "soft drinks",
    "beer",
    "wine",
    "spirits",
    "water",
    "juice",
    "dairy",
    "coffee and tea",
    "dry goods",
    "produce",
    "meat and fish",
    "frozen",
    "cleaning",
    "other",
]
PackType = Literal["single", "case", "crate"]


class Box(BaseModel):
    """Pixel box [x1, y1] top-left to [x2, y2] bottom-right."""

    x1: float
    y1: float
    x2: float
    y2: float

    def scaled(self, factor: float) -> "Box":
        return Box(x1=self.x1 * factor, y1=self.y1 * factor, x2=self.x2 * factor, y2=self.y2 * factor)


# --- Pipeline results -------------------------------------------------------------------------


class Detection(BaseModel):
    """One counted unit. An outline can have several pieces, hence a list."""

    polygons: list[list[tuple[float, float]]]  # full-resolution pixel coordinates
    score: float


class ProductCount(BaseModel):
    name: str
    category: Category
    pack_type: PackType
    units_per_pack: int | None
    count: int  # in pack_type units: crates, cases or single items
    items: int  # bottles/cans behind that count
    confidence: float
    flagged: bool
    flag_reason: str | None
    detections: list[Detection]  # one per counted unit


class Usage(BaseModel):
    model: str
    input_tokens: int
    output_tokens: int
    cost_usd: float


class PhotoResult(BaseModel):
    width: int
    height: int
    products: list[ProductCount]  # flagged first
    claude: Usage
    seconds: float


# --- Invoices (Claude structured output) -------------------------------------------------------

InvoiceUnit = Literal["case", "crate", "single", "kg", "l", "other"]


class InvoiceLineRead(BaseModel):
    description: str
    quantity: float
    unit: InvoiceUnit
    units_per_pack: int | None
    unit_price: float | None
    line_total: float | None


class InvoiceRead(BaseModel):
    supplier: str | None
    invoice_number: str | None
    invoice_date: str | None = Field(description="YYYY-MM-DD or null")
    currency: str = Field(description="ISO currency code, e.g. EUR")
    lines: list[InvoiceLineRead]


class LineMatch(BaseModel):
    line: int = Field(description="Index of the invoice line")
    product: int | None = Field(description="Index of the counted product, or null if none matches")
    expected_count: float | None = Field(description="Invoice quantity in the counted unit")
    note: str | None


class Matching(BaseModel):
    matches: list[LineMatch]


# --- API --------------------------------------------------------------------------------------


class SessionRequest(BaseModel):
    session_id: str


class CountSummary(BaseModel):
    session_id: str
    status: str
    products: int
    flagged: int
    photos: int
    seconds: float
    cost_usd: float
    timings: dict[str, float] = {}  # seconds per stage, for finding what's slow


class InvoiceSummary(BaseModel):
    invoice_id: str
    status: str
    supplier: str | None
    lines: int
    matched: int


# --- Damage check (Claude structured output) ---------------------------------------------------

DamageType = Literal["dented", "broken", "crushed", "leaking", "torn", "wilted", "bruised", "other"]


class DamageItem(BaseModel):
    product: int | None = Field(description="Number of the damaged product in the list given, or null if it isn't listed")
    damage: DamageType
    description: str = Field(description="What is wrong, in under 10 words, e.g. 'corner crushed, cans dented'")
    box: Box = Field(description="Box around the damaged unit, in pixels of the image you see")
    units: int = Field(description="How many counted units are damaged (usually 1)")
    confidence: float = Field(description="0 to 1: how sure you are this is real damage, not glare or shadow")


class DamageScan(BaseModel):
    items: list[DamageItem]


# --- Expiry labels (Claude structured output) --------------------------------------------------


class LabelDate(BaseModel):
    product: int | None = Field(description="Number of the product in the list given, or null if it isn't listed")
    name: str = Field(description="Product name as printed: brand, variant, size")
    best_before: str = Field(description="YYYY-MM-DD")
    batch: str | None = Field(description="Batch / lot number as printed, or null")


class LabelRead(BaseModel):
    dates: list[LabelDate]


# --- Sales ------------------------------------------------------------------------------------


class SalesImport(BaseModel):
    csv: str = Field(max_length=5_000_000)


class SalesSummary(BaseModel):
    rows: int
    products: int
    unknown: list[str]
    start: str | None
    end: str | None
    simulated: bool
    csv: str | None  # the generated till export, for simulated sales
