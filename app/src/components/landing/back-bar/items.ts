import type { ArtKind } from "./art";

export type Tone = "ok" | "warn" | "short";

export interface ShelfItem {
  id: string;
  kind: ArtKind;
  name: string;
  invoiced: number;
  counted: number;
  unit: string;
  tone: Tone;
  tag: string; // on the neck tag once counted
  value?: number; // money to claim, € (short lines)
  note: string; // what Countess does about it: the advantage, in one line
}

/** One delivery on the back bar. Two lines short (€46.00 to claim), milk to use first. */
export const SHELF: ShelfItem[] = [
  { id: "champagne", kind: "champagne", name: "Champagne Brut 0.75 l", invoiced: 6, counted: 5, unit: "bottles", tone: "short", tag: "5/6", value: 38.4, note: "One bottle short. €38.40 is already in the claim email." },
  { id: "riesling", kind: "riesling", name: "Riesling Mosel 0.75 l", invoiced: 6, counted: 6, unit: "bottles", tone: "ok", tag: "6/6", note: "Matches the invoice. Nothing to do." },
  { id: "gin", kind: "gin", name: "London Dry Gin 0.7 l", invoiced: 2, counted: 2, unit: "bottles", tone: "ok", tag: "2/2", note: "Matches, and the price is the one you agreed." },
  { id: "tonic", kind: "tonic", name: "Indian Tonic 0.2 l", invoiced: 24, counted: 20, unit: "bottles", tone: "short", tag: "20/24", value: 7.6, note: "Four short. Counted from one photo, added to the claim." },
  { id: "water", kind: "water", name: "Still Water 0.75 l", invoiced: 12, counted: 12, unit: "bottles", tone: "ok", tag: "12/12", note: "Matches the invoice." },
  { id: "pils", kind: "pils", name: "Pils 0.33 l", invoiced: 24, counted: 24, unit: "bottles", tone: "ok", tag: "24/24", note: "A full crate, counted bottle by bottle." },
  { id: "cola", kind: "cola", name: "Cola Zero 0.33 l", invoiced: 24, counted: 24, unit: "cans", tone: "ok", tag: "24/24", note: "Matches the invoice." },
  { id: "milk", kind: "milk", name: "Whole Milk 1 l", invoiced: 12, counted: 12, unit: "cartons", tone: "warn", tag: "Fri", note: "All there, but best before Friday. It's on your use-first list." },
  { id: "coffee", kind: "coffee", name: "Espresso Beans 1 kg", invoiced: 3, counted: 3, unit: "bags", tone: "ok", tag: "3/3", note: "Matches the invoice." },
];

export const CLAIM_TOTAL = SHELF.reduce((s, i) => s + (i.value ?? 0), 0);
