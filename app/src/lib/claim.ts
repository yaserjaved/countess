import type { Comparison, Invoice, Row } from "./compare";
import { formatDate, formatMoney, formatQty, unitLabel } from "./format";

export type ClaimTone = "friendly" | "firm" | "short";

export const CLAIM_TONES: { value: ClaimTone; label: string }[] = [
  { value: "friendly", label: "Friendly" },
  { value: "firm", label: "Firm" },
  { value: "short", label: "Short" },
];

export interface ClaimItem {
  name: string;
  detail: string; // "Invoiced 24, received 22"
  value: number | null; // money at stake on this line
}

export interface ClaimSection {
  kind: "short" | "over" | "damaged" | "price";
  title: string;
  items: ClaimItem[];
}

export interface ClaimDraft {
  subject: string;
  greeting: string;
  intro: string;
  sections: ClaimSection[];
  photos: string[]; // links to the damage photos
  ask: string;
  signoff: string;
  body: string; // the whole email as plain text, for Mail, copy and share
  total: number;
  currency: string;
}

/** The claim email to the supplier: short, over and damaged lines with their value, charges above
 *  the agreed price, signed by Countess. Three tones; the facts are the same in each. */
export function draftClaim(
  comparison: Comparison,
  invoice: Invoice | null,
  deliveredAt: string,
  evidence: Record<string, string> = {}, // photo_id -> link to the photo
  tone: ClaimTone = "friendly",
): ClaimDraft {
  const currency = invoice?.currency ?? "EUR";
  const money = (v: number) => formatMoney(v, currency);
  const short = comparison.rows.filter((r) => r.expected !== null && r.diff < 0);
  const over = comparison.rows.filter((r) => r.expected !== null && r.diff > 0);
  const overcharged = comparison.rows.filter((r) => r.priceFlag);
  const damaged = comparison.rows.filter((r) => r.damaged > 0);
  const total = comparison.shortValue + comparison.overchargeValue;
  const date = formatDate(deliveredAt);

  const ref = invoice?.invoice_number ? `invoice ${invoice.invoice_number}` : "your invoice";
  const dated = invoice?.invoice_date ? ` of ${formatDate(invoice.invoice_date)}` : "";
  const subject = [
    `Delivery ${date}`,
    short.length ? `${short.length} ${short.length === 1 ? "item" : "items"} short` : null,
    damaged.length ? `${comparison.damagedUnits} damaged` : null,
    overcharged.length ? `${overcharged.length} above agreed price` : null,
    total > 0 ? money(total) : null,
  ]
    .filter(Boolean)
    .join(" – ");

  const qty = (r: Row): ClaimItem => {
    const n = Math.abs(r.diff);
    return {
      name: r.name,
      detail: `Invoiced ${formatQty(r.expected!)}, received ${formatQty(r.counted)}: ${r.diff < 0 ? "short" : "over"} by ${formatQty(n)} ${unitLabel(r.packType, n)}`,
      value: r.value,
    };
  };
  const sections: ClaimSection[] = [];
  if (short.length) sections.push({ kind: "short", title: "Short", items: short.map(qty) });
  if (damaged.length)
    sections.push({
      kind: "damaged",
      title: "Damaged on arrival, not accepted",
      items: damaged.map((r) => ({
        name: r.name,
        detail: `${formatQty(r.damaged)} ${unitLabel(r.packType, r.damaged)} ${[...new Set(r.damage.map((d) => d.damage_type))].join(", ")}`,
        value: null, // already in the short value: damaged units are taken off what was received
      })),
    });
  if (overcharged.length)
    sections.push({
      kind: "price",
      title: "Charged above the agreed price",
      items: overcharged.map((r) => ({
        name: r.name,
        detail: `${money(r.unitPrice!)} per ${unitLabel(r.packType, 1)}, ${r.referenceSource === "contract" ? "agreed" : "previously"} ${money(r.referencePrice!)} on ${formatQty(r.expected!)} ${unitLabel(r.packType, r.expected!)}`,
        value: r.overcharge,
      })),
    });
  if (over.length) sections.push({ kind: "over", title: "Delivered but not invoiced at this quantity", items: over.map(qty) });

  const photos = [...new Set(damaged.flatMap((r) => r.damage.map((d) => evidence[d.photo_id]).filter(Boolean)))];
  const team = invoice?.supplier;

  const greeting = { friendly: team ? `Hello ${team} team,` : "Hello,", firm: team ? `Dear ${team},` : "Dear Sir or Madam,", short: team ? `Hi ${team},` : "Hi," }[tone];
  const intro = {
    friendly: `We checked your delivery of ${date} against ${ref}${dated}. A few lines didn't match:`,
    firm: `We have checked your delivery of ${date} against ${ref}${dated} and found the following discrepancies.`,
    short: `Delivery ${date} vs ${ref}:`,
  }[tone];

  const asks: string[] = [];
  if (comparison.shortValue > 0) asks.push(`${money(comparison.shortValue)} for the missing items`);
  else if (short.length) asks.push("the missing items");
  if (comparison.overchargeValue > 0) asks.push(`${money(comparison.overchargeValue)} charged above the agreed price`);
  const sum = total > 0 && asks.length > 1 ? ` (${money(total)} in total)` : "";
  const ask = !asks.length
    ? { friendly: "Could you confirm the quantities above?", firm: "Please confirm the quantities above by return.", short: "Please confirm." }[tone]
    : {
        friendly: `Could you credit ${asks.join(" and ")}${sum}, or send the missing items with the next delivery? Thank you.`,
        firm: `We request a credit note for ${asks.join(" and ")}${sum}. Please confirm by return.`,
        short: `Please credit ${total > 0 ? money(total) : asks.join(" and ")}.`,
      }[tone];
  const signoff = { friendly: "Kind regards,", firm: "Regards,", short: "Thanks," }[tone];

  const line = (i: ClaimItem) => `• ${i.name}: ${i.detail}${i.value !== null && i.value > 0 ? ` (${money(i.value)})` : ""}`;
  const parts = [greeting, intro];
  for (const s of sections) parts.push(`${s.title}:\n${s.items.map(line).join("\n")}`);
  if (photos.length) parts.push(`Photos of the damage:\n${photos.map((l, i) => `${i + 1}. ${l}`).join("\n")}`);
  parts.push(ask, signoff, "—\nChecked by Countess");

  return { subject, greeting, intro, sections, photos, ask, signoff, body: parts.join("\n\n"), total, currency };
}

export function mailtoUrl(claim: ClaimDraft, to = "") {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(claim.subject)}&body=${encodeURIComponent(claim.body)}`;
}
