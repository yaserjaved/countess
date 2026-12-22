import type { StockItem } from "./queries";

export interface OrderLine {
  item: StockItem;
  quantity: number; // in the unit the product is counted in
  cases: number | null; // whole cases to order, when singles are counted and the pack size is known
  packSize: number | null;
}

/** Anything below its minimum is topped back up to par, rounded up to whole cases. */
export function suggestOrder(items: StockItem[]): OrderLine[] {
  const lines: OrderLine[] = [];
  for (const item of items) {
    const level = item.level;
    if (!level || item.count === null || level.par_level <= 0) continue;
    if (item.count >= level.min_level) continue;
    const need = Math.max(0, level.par_level - item.count);
    if (!need) continue;
    const pack = item.product.pack_type === "single" ? item.product.units_per_pack : null;
    if (pack && pack > 1) {
      const cases = Math.ceil(need / pack);
      lines.push({ item, quantity: cases * pack, cases, packSize: pack });
    } else {
      lines.push({ item, quantity: need, cases: null, packSize: null });
    }
  }
  return lines.sort((a, b) => a.item.product.name.localeCompare(b.item.product.name));
}

export function orderText(lines: OrderLine[]) {
  const body = lines
    .map((l) =>
      l.cases !== null
        ? `• ${l.item.product.name}: ${l.cases} ${l.cases === 1 ? "case" : "cases"} of ${l.packSize}`
        : `• ${l.item.product.name}: ${l.quantity}`,
    )
    .join("\n");
  return `Purchase order\n\n${body}\n\n—\nChecked by Countess`;
}
