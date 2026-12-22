"use client";

import { useEffect, useState } from "react";
import { getDraft, listDrafts, onDraftsChange, type Draft, type LocalPhoto } from "@/lib/local/drafts";

/** Local drafts, kept in sync with IndexedDB. `undefined` while loading. */
export function useDrafts(): Draft[] | undefined {
  const [drafts, setDrafts] = useState<Draft[]>();
  useEffect(() => {
    let alive = true;
    const load = () => void listDrafts().then((d) => alive && setDrafts(d));
    load();
    const off = onDraftsChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return drafts;
}

/** One draft; `null` once loaded and not found. */
export function useDraft(id: string | null): Draft | null | undefined {
  const [draft, setDraft] = useState<Draft | null>();
  useEffect(() => {
    if (!id) return;
    let alive = true;
    const load = () => void getDraft(id).then((d) => alive && setDraft(d ?? null));
    load();
    const off = onDraftsChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [id]);
  return id ? draft : null;
}

/** An object URL for a local photo, revoked when the component unmounts or the photo changes. */
export function usePhotoUrl(photo: LocalPhoto | null | undefined): string | null {
  const data = photo?.data;
  const [entry, setEntry] = useState<{ data: ArrayBuffer; url: string } | null>(null);
  useEffect(() => {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([data], { type: "image/jpeg" }));
    // Syncing with an external resource (the object URL's lifetime), which is what effects are for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEntry({ data, url });
    return () => URL.revokeObjectURL(url);
  }, [data]);
  return data && entry?.data === data ? entry.url : null;
}
