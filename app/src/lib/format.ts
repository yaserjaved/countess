const money = new Map<string, Intl.NumberFormat>();

export function formatMoney(value: number, currency = "EUR") {
  let f = money.get(currency);
  if (!f) {
    f = new Intl.NumberFormat("en-IE", { style: "currency", currency });
    money.set(currency, f);
  }
  return f.format(value);
}

export function formatQty(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

const PACK: Record<string, [string, string]> = {
  case: ["case", "cases"],
  crate: ["crate", "crates"],
  single: ["item", "items"],
  kg: ["kg", "kg"],
  l: ["l", "l"],
};

export function unitLabel(pack: string, n: number) {
  const [one, many] = PACK[pack] ?? ["item", "items"];
  return Math.abs(n) === 1 ? one : many;
}

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

export function formatWhen(iso: string | number) {
  const d = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= startOfToday) return time.format(d);
  if (d.getTime() >= startOfToday - 86_400_000) return `Yesterday, ${time.format(d)}`;
  return `${day.format(d)}, ${time.format(d)}`;
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "1 product", "5 products". */
export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Days from today (local) to a YYYY-MM-DD date; negative when it's in the past. */
export function daysUntil(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

/** "Expired 2 days ago", "Today", "Tomorrow", "In 4 days", "12 Dec", with a status tone. */
export function expiryLabel(isoDate: string): { text: string; tone: "short" | "warn" | "muted" } {
  const days = daysUntil(isoDate);
  if (days < 0) return { text: days === -1 ? "Expired yesterday" : `Expired ${-days} days ago`, tone: "short" };
  if (days === 0) return { text: "Today", tone: "short" };
  if (days === 1) return { text: "Tomorrow", tone: "warn" };
  if (days <= 7) return { text: `In ${days} days`, tone: "warn" };
  const [y, m, d] = isoDate.split("-").map(Number);
  return { text: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(y, m - 1, d)), tone: "muted" };
}
