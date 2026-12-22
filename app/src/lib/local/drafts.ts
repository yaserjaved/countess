"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";

/** Counts being captured, or captured but not yet sent. They live in IndexedDB so nothing is lost
 *  when the app is closed, the phone locks, or there's no signal in the cellar. */

export type SessionKind = "receiving" | "stocktake";

export interface PhotoQuality {
  brightness: number; // 0–255 mean luminance
  sharpness: number; // variance of the Laplacian on a 512 px copy
  ok: boolean;
  reason: string | null; // why a retake is suggested
}

export interface LocalPhoto {
  id: string;
  // JPEG bytes. Stored as an ArrayBuffer, not a Blob: WebKit refuses Blobs in IndexedDB in
  // Private Browsing ("Error preparing Blob/File data to be stored in object store").
  data: ArrayBuffer;
  preview?: ArrayBuffer; // 1024 px JPEG for the review screen: loads in a fraction of the time
  width: number;
  height: number;
  quality: PhotoQuality;
  createdAt: number;
  uploaded?: boolean;
}

export type DraftStatus =
  | "capturing" // still taking photos
  | "queued" // "Count all" tapped; waiting to upload
  | "uploading"
  | "failed"; // upload failed for a reason other than signal (shown with `error`)

export interface Draft {
  id: string; // becomes the count_sessions id
  kind: SessionKind;
  status: DraftStatus;
  createdAt: number;
  invoice: LocalPhoto | null;
  invoiceSkipped: boolean;
  invoiceRequested?: boolean; // POST /invoice reached the server
  sessionCreated?: boolean;
  photos: LocalPhoto[];
  labels?: LocalPhoto[]; // best-before label close-ups (read for expiry dates, not counted)
  error?: string;
}

interface CountessDB extends DBSchema {
  drafts: { key: string; value: Draft; indexes: { byCreated: number } };
}

let dbPromise: Promise<IDBPDatabase<CountessDB>> | null = null;

function db() {
  dbPromise ??= openDB<CountessDB>("countess", 1, {
    upgrade(database) {
      const store = database.createObjectStore("drafts", { keyPath: "id" });
      store.createIndex("byCreated", "createdAt");
    },
  });
  return dbPromise;
}

const listeners = new Set<() => void>();

/** Re-render subscribers (useDrafts) whenever a draft changes. */
export function onDraftsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function changed() {
  listeners.forEach((l) => l());
}

export async function listDrafts(): Promise<Draft[]> {
  const all = await (await db()).getAllFromIndex("drafts", "byCreated");
  return all.reverse();
}

export async function getDraft(id: string): Promise<Draft | undefined> {
  return (await db()).get("drafts", id);
}

export async function putDraft(draft: Draft): Promise<void> {
  await (await db()).put("drafts", draft);
  changed();
}

/** Read-modify-write in one transaction so concurrent updates don't overwrite each other. */
export async function updateDraft(id: string, change: (draft: Draft) => Draft | void): Promise<Draft | undefined> {
  const database = await db();
  const tx = database.transaction("drafts", "readwrite");
  const current = await tx.store.get(id);
  if (!current) {
    await tx.done;
    return undefined;
  }
  const next = change(current) ?? current;
  await tx.store.put(next);
  await tx.done;
  changed();
  return next;
}

export async function deleteDraft(id: string): Promise<void> {
  await (await db()).delete("drafts", id);
  changed();
}

export function newDraft(kind: SessionKind): Draft {
  return {
    id: crypto.randomUUID(),
    kind,
    status: "capturing",
    createdAt: Date.now(),
    invoice: null,
    invoiceSkipped: kind === "stocktake",
    photos: [],
    labels: [],
  };
}

/** The photo as a JPEG Blob, for uploading or showing. */
export function photoBlob(photo: LocalPhoto): Blob {
  return new Blob([photo.data], { type: "image/jpeg" });
}
