"use client";

import { api, ApiError, OfflineError } from "./api";
import { deleteDraft, getDraft, listDrafts, photoBlob, updateDraft, type Draft, type LocalPhoto } from "./local/drafts";
import { supabase } from "./supabase/client";

/** Sends local drafts to Supabase + the API, step by step. Every step is idempotent (ids are made on
 *  the phone), so a sync interrupted by lost signal simply continues next time. Photos upload while
 *  staff are still shooting; "Count all" only has to send what's left and start the count. */

const running = new Map<string, Promise<void>>();

export function syncDraft(id: string): Promise<void> {
  const existing = running.get(id);
  if (existing) return existing;
  const job = run(id).finally(() => running.delete(id));
  running.set(id, job);
  return job;
}

/** Sync everything waiting. Called on launch, when the signal returns and when the app reopens. */
export async function syncAll(): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  const drafts = await listDrafts();
  await Promise.all(drafts.filter((d) => d.status !== "failed").map((d) => syncDraft(d.id)));
}

function isNetworkError(message: string | undefined) {
  return !!message && /fetch|network|load failed|offline|timed out/i.test(message);
}

async function run(id: string): Promise<void> {
  if (!navigator.onLine) return;
  const sb = supabase();
  const { data } = await sb.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;

  try {
    let draft = await getDraft(id);
    if (!draft) return;

    if (!draft.sessionCreated) {
      const { error } = await sb
        .from("count_sessions")
        .upsert({ id: draft.id, kind: draft.kind }, { onConflict: "id", ignoreDuplicates: true });
      if (error) throw error;
      draft = await updateDraft(id, (d) => ({ ...d, sessionCreated: true }));
      if (!draft) return;
    }

    if (draft.invoice && !draft.invoice.uploaded) {
      const path = await upload("invoices", userId, draft.id, draft.invoice);
      const { error } = await sb
        .from("invoices")
        .upsert({ id: draft.invoice.id, session_id: draft.id, storage_path: path }, { onConflict: "id", ignoreDuplicates: true });
      if (error) throw error;
      draft = await updateDraft(id, (d) => ({ ...d, invoice: d.invoice && { ...d.invoice, uploaded: true } }));
      if (!draft) return;
    }

    // Reading the invoice runs alongside the photo uploads; the server matches lines whichever
    // of the invoice and the count finishes last.
    if (draft.invoice?.uploaded && !draft.invoiceRequested) {
      void requestInvoice(id);
    }

    for (const photo of draft.photos.filter((p) => !p.uploaded)) {
      const path = await upload("photos", userId, draft.id, photo);
      const previewPath = photo.preview ? await uploadPreview(userId, draft.id, photo) : null;
      const { error } = await sb.from("photos").upsert(
        {
          id: photo.id,
          session_id: draft.id,
          storage_path: path,
          width: photo.width,
          height: photo.height,
          preview_path: previewPath,
          quality_flags: { ...photo.quality },
        },
        { onConflict: "id", ignoreDuplicates: true },
      );
      if (error) throw error;
      draft = await updateDraft(id, (d) => ({
        ...d,
        photos: d.photos.map((p) => (p.id === photo.id ? { ...p, uploaded: true } : p)),
      }));
      if (!draft) return;
    }

    for (const label of (draft.labels ?? []).filter((p) => !p.uploaded)) {
      const path = await upload("photos", userId, draft.id, label);
      const { error } = await sb.from("photos").upsert(
        { id: label.id, session_id: draft.id, storage_path: path, width: label.width, height: label.height, kind: "label" },
        { onConflict: "id", ignoreDuplicates: true },
      );
      if (error) throw error;
      draft = await updateDraft(id, (d) => ({
        ...d,
        labels: (d.labels ?? []).map((p) => (p.id === label.id ? { ...p, uploaded: true } : p)),
      }));
      if (!draft) return;
    }

    if (draft.status === "queued" || draft.status === "uploading") {
      await startCount(draft);
    }
  } catch (err) {
    if (err instanceof OfflineError) return;
    const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
    if (isNetworkError(message)) return; // keep it queued; try again when the signal returns
    await updateDraft(id, (d) => ({ ...d, status: "failed", error: message }));
  }
}

const invoiceInFlight = new Set<string>();

/** Ask the server to read the invoice, at most once at a time per count (syncs run after every
 *  photo; without this each one would send another request while the first is still reading). */
async function requestInvoice(id: string) {
  if (invoiceInFlight.has(id)) return;
  invoiceInFlight.add(id);
  try {
    await api.invoice(id);
    await updateDraft(id, (d) => ({ ...d, invoiceRequested: true }));
  } catch (err) {
    // The server got the request (and recorded any failure on the invoice row): don't resend.
    if (err instanceof ApiError) await updateDraft(id, (d) => ({ ...d, invoiceRequested: true }));
  } finally {
    invoiceInFlight.delete(id);
  }
}

async function startCount(draft: Draft) {
  const sb = supabase();
  // If an earlier attempt already reached the server, don't count (and pay) twice.
  const { data: session } = await sb.from("count_sessions").select("status").eq("id", draft.id).maybeSingle();
  if (session && session.status !== "open" && session.status !== "failed") {
    await deleteDraft(draft.id);
    return;
  }

  await updateDraft(draft.id, (d) => ({ ...d, status: "uploading" }));
  try {
    await api.count(draft.id);
  } catch (err) {
    if (err instanceof OfflineError) {
      await updateDraft(draft.id, (d) => ({ ...d, status: "queued" }));
      return;
    }
    // Any server answer means the photos are safely there; the session row carries the error and
    // the review screen offers "Try again".
  }
  if (draft.invoice && !draft.invoiceRequested) {
    await requestInvoice(draft.id); // make sure the invoice is read before the local copy goes
  }
  await deleteDraft(draft.id);
}

async function uploadPreview(userId: string, sessionId: string, photo: LocalPhoto) {
  const path = `${userId}/${sessionId}/${photo.id}.preview.jpg`;
  const { error } = await supabase()
    .storage.from("photos")
    .upload(path, new Blob([photo.preview!], { type: "image/jpeg" }), { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
  if (error && !/exists|duplicate/i.test(error.message)) throw error;
  return path;
}

async function upload(bucket: "photos" | "invoices", userId: string, sessionId: string, photo: LocalPhoto) {
  const path = `${userId}/${sessionId}/${photo.id}.jpg`;
  const { error } = await supabase()
    .storage.from(bucket)
    .upload(path, photoBlob(photo), { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
  // "already exists" means an earlier, interrupted attempt got this far.
  if (error && !/exists|duplicate/i.test(error.message)) throw error;
  return path;
}
