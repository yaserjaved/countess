import type { Tables } from "./supabase/client";

export type Product = Tables<"products">;
export type CountLine = Tables<"count_lines"> & { products: Product | null };
export type InvoiceLine = Tables<"invoice_lines">;
export type Invoice = Tables<"invoices"> & { invoice_lines: InvoiceLine[] };
export type DamageReport = Tables<"damage_reports">;

export type RowStatus = "short" | "review" | "over" | "extra" | "match" | "counted";

export interface Row {
  key: string;
  name: string;
  category: string;
  packType: string;
  counted: number; // accepted: what arrived, minus damaged units (staff's correction wins)
  damaged: number; // damaged units, not accepted
  damage: DamageReport[]; // open damage reports for this product
  expected: number | null; // invoiced quantity in the counted unit; null for stock-takes
  diff: number; // counted − expected (negative = short)
  unitPrice: number | null; // per counted unit
  value: number | null; // |diff| × unitPrice
  status: RowStatus;
  needsCheck: boolean; // the counters disagreed and nobody has confirmed the number yet
  line: CountLine | null;
  invoiceLine: InvoiceLine | null;
  // Price check (receiving with an invoice)
  referencePrice: number | null; // contract price, else the last price paid, per counted unit
  referenceSource: "contract" | "last_paid" | null;
  priceDiffPct: number | null; // (paid − reference) / reference
  priceFlag: boolean; // paid more than PRICE_TOLERANCE above the reference
  overcharge: number; // extra paid on this line, in money
}

/** Prices more than this above the contract (or last paid) are flagged. */
export const PRICE_TOLERANCE = 0.02;

export interface Comparison {
  rows: Row[];
  shortValue: number;
  overValue: number;
  overchargeValue: number;
  priceFlags: number;
  damagedUnits: number;
  counts: Record<RowStatus, number>;
}

export const displayCount = (line: Pick<CountLine, "user_count" | "final_count">) =>
  line.user_count ?? line.final_count ?? 0;

const needsCheck = (line: CountLine | null) => !!line && line.flagged && line.user_count === null;

/** Price of one counted unit, from whatever the invoice printed. */
function unitPrice(inv: InvoiceLine): number | null {
  const expected = inv.expected_count ?? inv.quantity;
  const total = inv.line_total ?? (inv.unit_price !== null ? inv.unit_price * inv.quantity : null);
  if (total === null || !expected) return null;
  return total / expected;
}

const ORDER: Record<RowStatus, number> = { short: 0, review: 1, over: 2, extra: 3, match: 4, counted: 5 };

/** Receiving check: every invoice line against what was counted, plus anything counted that
 *  wasn't invoiced. Without an invoice (or for a stock-take) rows are simply what was counted. */
export function compare(
  lines: CountLine[],
  invoice: Invoice | null,
  contracts: Record<string, number> = {},
  damageReports: DamageReport[] = [],
): Comparison {
  const openDamage = damageReports.filter((d) => d.status === "open" && d.product_id);
  const damageFor = (productId: string | null | undefined) => (productId ? openDamage.filter((d) => d.product_id === productId) : []);
  const unitsOf = (reports: DamageReport[]) => reports.reduce((n, d) => n + d.units, 0);
  const rows: Row[] = [];
  const invoiced = invoice?.status === "read" ? [...invoice.invoice_lines].sort((a, b) => a.position - b.position) : [];
  const usedLines = new Set<string>();

  for (const inv of invoiced) {
    const line = inv.product_id ? lines.find((l) => l.product_id === inv.product_id) ?? null : null;
    if (line) usedLines.add(line.id);
    // Several invoice lines can name the same product; the count is only available once.
    const first = line && !rows.some((r) => r.line?.id === line.id);
    const damage = first ? damageFor(line.product_id) : [];
    const damaged = Math.min(unitsOf(damage), first ? displayCount(line) : 0);
    const counted = first ? displayCount(line) - damaged : 0;
    const expected = Number(inv.expected_count ?? inv.quantity);
    const diff = counted - expected;
    const price = unitPrice(inv);
    const check = needsCheck(line);
    const contract = inv.product_id ? contracts[inv.product_id] : undefined;
    const referencePrice = contract ?? (inv.reference_price !== null ? Number(inv.reference_price) : null);
    const referenceSource = contract !== undefined ? "contract" : (inv.reference_source as Row["referenceSource"]);
    const priceDiffPct = price !== null && referencePrice ? (price - referencePrice) / referencePrice : null;
    const priceFlag = priceDiffPct !== null && priceDiffPct > PRICE_TOLERANCE;
    rows.push({
      key: inv.id,
      name: line?.products?.name ?? inv.description,
      category: line?.products?.category ?? "other",
      packType: line?.products?.pack_type ?? inv.unit ?? "single",
      counted,
      damaged,
      damage,
      expected,
      diff,
      unitPrice: price,
      value: price !== null ? Math.abs(diff) * price : null,
      status: check ? "review" : diff < 0 ? "short" : diff > 0 ? "over" : "match",
      needsCheck: check,
      line,
      invoiceLine: inv,
      referencePrice,
      referenceSource: referencePrice !== null ? referenceSource : null,
      priceDiffPct,
      priceFlag,
      overcharge: priceFlag && price !== null && referencePrice !== null ? (price - referencePrice) * expected : 0,
    });
  }

  for (const line of lines) {
    if (usedLines.has(line.id)) continue;
    const damage = damageFor(line.product_id);
    const damaged = Math.min(unitsOf(damage), displayCount(line));
    const counted = displayCount(line) - damaged;
    const check = needsCheck(line);
    rows.push({
      key: line.id,
      name: line.products?.name ?? "Unknown product",
      category: line.products?.category ?? "other",
      packType: line.products?.pack_type ?? "single",
      counted,
      damaged,
      damage,
      expected: null,
      diff: 0,
      unitPrice: line.products?.unit_price ?? null,
      value: null,
      status: check ? "review" : invoiced.length ? "extra" : "counted",
      needsCheck: check,
      line,
      invoiceLine: null,
      referencePrice: null,
      referenceSource: null,
      priceDiffPct: null,
      priceFlag: false,
      overcharge: 0,
    });
  }

  // Problems first: a correct count at the wrong price ranks with the over-deliveries.
  const rank = (r: Row) => (r.damaged > 0 ? ORDER.short : r.priceFlag ? Math.min(ORDER[r.status], ORDER.over) : ORDER[r.status]);
  const money = (r: Row) => (r.value ?? 0) + r.overcharge;
  rows.sort((a, b) => rank(a) - rank(b) || money(b) - money(a) || a.name.localeCompare(b.name));

  const counts = { short: 0, review: 0, over: 0, extra: 0, match: 0, counted: 0 } satisfies Record<RowStatus, number>;
  let shortValue = 0;
  let overValue = 0;
  let overchargeValue = 0;
  let priceFlags = 0;
  for (const r of rows) {
    overchargeValue += r.overcharge;
    if (r.priceFlag) priceFlags++;
    counts[r.status]++;
    if (r.expected !== null && r.diff < 0) shortValue += r.value ?? 0;
    if (r.expected !== null && r.diff > 0) overValue += r.value ?? 0;
  }
  const damagedUnits = rows.reduce((n, r) => n + r.damaged, 0);
  return { rows, shortValue, overValue, overchargeValue, priceFlags, damagedUnits, counts };
}
