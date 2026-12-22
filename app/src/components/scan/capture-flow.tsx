"use client";

import { CalendarClock, Check, FileText, ImagePlus, Loader2, Trash2, TriangleAlert, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { usePhotoUrl } from "@/hooks/use-drafts";
import {
  deleteDraft,
  listDrafts,
  putDraft,
  updateDraft,
  newDraft,
  onDraftsChange,
  getDraft,
  type Draft,
  type LocalPhoto,
  type SessionKind,
} from "@/lib/local/drafts";
import { preparePhoto } from "@/lib/photo";
import { syncDraft } from "@/lib/sync";
import { cn } from "@/lib/utils";

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

type Target = "invoice" | "delivery" | "label";

/** Invoice photo → delivery photos → Count all. Uses the iPhone's own camera through a file input
 *  (getUserMedia is unreliable in home-screen apps on iOS), with the photo library as a fallback. */
export function CaptureFlow({ kind }: { kind: SessionKind }) {
  const router = useRouter();
  const draft = useActiveDraft(kind);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<Target>("delivery");
  const [preparing, setPreparing] = useState(0);
  const [check, setCheck] = useState<{ photo: LocalPhoto; target: Target } | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [flash, setFlash] = useState(0);

  // Have the review screen ready by the time they tap "Count all".
  useEffect(() => router.prefetch("/review"), [router]);

  const step: Target = kind === "receiving" && draft && !draft.invoice && !draft.invoiceSkipped ? "invoice" : "delivery";

  const openCamera = useCallback((target: Target) => {
    targetRef.current = target;
    cameraRef.current?.click();
  }, []);
  const openLibrary = useCallback((target: Target) => {
    targetRef.current = target;
    libraryRef.current?.click();
  }, []);

  async function onFiles(files: FileList | null) {
    if (!draft || !files?.length) return;
    // On the invoice step every photo is the invoice; later, "Retake"/"Add" set the target.
    const target: Target = step === "invoice" ? "invoice" : targetRef.current;
    const list = target === "invoice" ? [files[0]] : [...files];
    setFlash((n) => n + 1);
    setPreparing((n) => n + list.length);
    for (const file of list) {
      try {
        // Invoices and labels are documents: white paper isn't glare.
        const photo = await preparePhoto(file, target === "delivery" ? "delivery" : "invoice");
        await updateDraft(draft.id, (d) =>
          target === "invoice"
            ? { ...d, invoice: photo, invoiceSkipped: false }
            : target === "label"
              ? { ...d, labels: [...(d.labels ?? []), photo] }
              : { ...d, photos: [...d.photos, photo] },
        );
        if (!photo.quality.ok && list.length === 1) setCheck({ photo, target });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't use that photo");
      } finally {
        setPreparing((n) => n - 1);
      }
    }
    void syncDraft(draft.id); // upload while they keep shooting (no-op without signal)
  }

  async function removePhoto(id: string) {
    if (!draft) return;
    await updateDraft(draft.id, (d) =>
      d.invoice?.id === id
        ? { ...d, invoice: null }
        : { ...d, photos: d.photos.filter((p) => p.id !== id), labels: (d.labels ?? []).filter((p) => p.id !== id) },
    );
  }

  async function countAll() {
    if (!draft || !draft.photos.length) return;
    await updateDraft(draft.id, (d) => ({ ...d, status: "queued" }));
    void syncDraft(draft.id);
    if (!navigator.onLine) toast("Saved on this phone", { description: "It will send itself when there's signal." });
    router.replace(`/review?id=${draft.id}`);
  }

  async function discard() {
    if (!draft) return;
    await deleteDraft(draft.id);
    router.replace("/scan");
  }

  const title = kind === "receiving" ? "Delivery check" : "Stock-take";

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Hidden native inputs: camera (one photo at a time) and library (several). */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void onFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* A soft flash as each photo comes in, like the camera's own. */}
      <AnimatePresence>
        {flash > 0 && (
          <motion.div
            key={flash}
            aria-hidden
            className="pointer-events-none fixed inset-0 z-[80] bg-white"
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
      <header className="glass fixed inset-x-0 top-0 z-30 border-b border-border pt-safe">
        <div className="px-screen mx-auto flex h-12 max-w-lg items-center justify-between">
          <Button variant="ghost" size="icon-touch" aria-label="Close" onClick={() => router.push("/scan")}>
            <X />
          </Button>
          <div className="text-center">
            <div className="text-[17px] font-semibold">{title}</div>
          </div>
          <Button
            variant="ghost"
            size="icon-touch"
            aria-label="Discard this count"
            onClick={() => setDiscardOpen(true)}
            disabled={!draft || (!draft.photos.length && !draft.invoice)}
          >
            <Trash2 />
          </Button>
        </div>
        {kind === "receiving" && <Steps step={step} />}
      </header>

      <main
        className="px-screen mx-auto w-full max-w-lg flex-1"
        style={{
          paddingTop: `calc(env(safe-area-inset-top) + ${kind === "receiving" ? 92 : 56}px)`,
          paddingBottom: "calc(env(safe-area-inset-bottom) + 132px)",
        }}
      >
        {!draft ? (
          <div className="grid h-64 place-items-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {step === "invoice" ? (
              <motion.div key="invoice" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={spring}>
                <InvoiceStep preparing={preparing > 0} onShoot={() => openCamera("invoice")} />
              </motion.div>
            ) : (
              <motion.div key="delivery" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={spring}>
                <DeliveryStep
                  kind={kind}
                  draft={draft}
                  preparing={preparing}
                  onRemove={removePhoto}
                  onRetakeInvoice={() => openCamera("invoice")}
                  onAddLabel={() => openCamera("label")}
                  onOpen={(photo) =>
                    setCheck({
                      photo,
                      target:
                        draft.invoice?.id === photo.id ? "invoice" : (draft.labels ?? []).some((l) => l.id === photo.id) ? "label" : "delivery",
                    })
                  }
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      <CaptureBar
        step={step}
        count={draft?.photos.length ?? 0}
        busy={preparing > 0}
        onShoot={() => openCamera(step)}
        onLibrary={() => openLibrary(step)}
        onSkip={() => draft && void updateDraft(draft.id, (d) => ({ ...d, invoiceSkipped: true }))}
        onCount={countAll}
      />

      <QualitySheet
        check={check}
        onClose={() => setCheck(null)}
        onRetake={async () => {
          if (!check) return;
          await removePhoto(check.photo.id);
          const target = check.target;
          setCheck(null);
          openCamera(target);
        }}
        onRemove={async () => {
          if (!check) return;
          await removePhoto(check.photo.id);
          setCheck(null);
        }}
      />

      <Sheet
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this count?"
        description="The photos you've taken for it will be deleted from this phone."
        footer={
          <div className="grid gap-2">
            <Button size="xl" variant="destructive" onClick={discard}>
              Discard
            </Button>
            <Button size="xl" variant="secondary" onClick={() => setDiscardOpen(false)}>
              Keep counting
            </Button>
          </div>
        }
      >
        {null}
      </Sheet>
    </div>
  );
}

const opening = new Map<SessionKind, Promise<Draft>>();

/** Find or create the capturing draft once, even if the effect runs twice. */
function activeDraft(kind: SessionKind): Promise<Draft> {
  let p = opening.get(kind);
  if (!p) {
    p = (async () => {
      const existing = (await listDrafts()).find((d) => d.kind === kind && d.status === "capturing");
      if (existing) return existing;
      const d = newDraft(kind);
      await putDraft(d);
      return d;
    })().finally(() => setTimeout(() => opening.delete(kind), 0));
    opening.set(kind, p);
  }
  return p;
}

/** The draft being captured for this kind: resumed if one exists, otherwise a new one. */
function useActiveDraft(kind: SessionKind): Draft | undefined {
  const [draft, setDraft] = useState<Draft>();
  useEffect(() => {
    let alive = true;
    let id: string | null = null;
    void activeDraft(kind).then((d) => {
      id = d.id;
      if (alive) setDraft(d);
    });
    const off = onDraftsChange(() => {
      if (id) void getDraft(id).then((d) => alive && d && setDraft(d));
    });
    return () => {
      alive = false;
      off();
    };
  }, [kind]);
  return draft;
}

function Steps({ step }: { step: Target }) {
  return (
    <div className="px-screen mx-auto flex max-w-lg gap-2 pb-2.5">
      {(["invoice", "delivery"] as const).map((s, i) => {
        const done = s === "invoice" && step === "delivery";
        const active = s === step;
        return (
          <div key={s} className="flex flex-1 items-center gap-2">
            <div
              className={cn(
                "label-mono grid size-7 place-items-center rounded-full transition-colors",
                done ? "bg-ok text-white" : active ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground",
              )}
            >
              {done ? <Check className="size-3.5" strokeWidth={3} /> : `0${i + 1}`}
            </div>
            <span className={cn("label-mono", active ? "text-foreground" : "text-muted-foreground")}>
              {s === "invoice" ? "Invoice" : "Delivery"}
            </span>
            {i === 0 && <div className="h-px flex-1 bg-border" />}
          </div>
        );
      })}
    </div>
  );
}

function InvoiceStep({ preparing, onShoot }: { preparing: boolean; onShoot: () => void }) {
  return (
    <div className="pt-4">
      <button
        type="button"
        onClick={onShoot}
        className="relative flex max-h-[560px] min-h-[320px] w-full flex-col items-center justify-center overflow-hidden rounded-[20px] border border-border bg-card text-center ring-1 ring-border transition-transform active:scale-[0.99]"
        style={{ height: "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 256px)" }}
      >
        {/* Corner guides, like a document scanner. */}
        {["top-5 left-5 border-t-2 border-l-2 rounded-tl-xl", "top-5 right-5 border-t-2 border-r-2 rounded-tr-xl", "bottom-5 left-5 border-b-2 border-l-2 rounded-bl-xl", "right-5 bottom-5 border-r-2 border-b-2 rounded-br-xl"].map((c) => (
          <span key={c} className={cn("absolute size-10 border-foreground/70", c)} />
        ))}
        {preparing ? (
          <Loader2 className="size-8 animate-spin text-primary" />
        ) : (
          <>
            <FileText className="size-11" strokeWidth={1.25} />
            <div className="display mt-5 text-[30px]">
              Photograph the <em>invoice</em>
            </div>
            <p className="mt-1 max-w-60 text-[15px] text-muted-foreground">Lay it flat in good light and fill the frame.</p>
          </>
        )}
      </button>
    </div>
  );
}

function DeliveryStep({
  kind,
  draft,
  preparing,
  onRemove,
  onRetakeInvoice,
  onAddLabel,
  onOpen,
}: {
  kind: SessionKind;
  draft: Draft;
  preparing: number;
  onRemove: (id: string) => void;
  onRetakeInvoice: () => void;
  onAddLabel: () => void;
  onOpen: (photo: LocalPhoto) => void;
}) {
  const empty = draft.photos.length === 0 && preparing === 0;
  return (
    <div className="pt-4">
      {kind === "receiving" && (
        <div className="mb-4 flex items-center gap-3 rounded-[20px] border border-border bg-card p-2.5 pr-3">
          {draft.invoice ? (
            <>
              <Thumb photo={draft.invoice} className="size-12 rounded-lg" onClick={() => onOpen(draft.invoice!)} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">Invoice</div>
                <div className="text-[13px] text-muted-foreground">{draft.invoiceRequested ? "Sent. Compared when you count." : draft.invoice.uploaded ? "Sent. Reading it now." : "Saved. Sends with the delivery."}</div>
              </div>
              <Button variant="ghost" size="touch" onClick={onRetakeInvoice}>
                Retake
              </Button>
            </>
          ) : (
            <>
              <div className="grid size-12 place-items-center rounded-lg bg-muted">
                <FileText className="size-5 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">No invoice</div>
                <div className="text-[13px] text-muted-foreground">You&apos;ll get counts without a comparison.</div>
              </div>
              <Button variant="ghost" size="touch" onClick={onRetakeInvoice}>
                Add
              </Button>
            </>
          )}
        </div>
      )}

      <div className="mb-4 flex items-center gap-3 rounded-[20px] border border-border bg-card p-2.5 pr-3">
        {(draft.labels ?? []).length ? (
          <div className="flex -space-x-3">
            {(draft.labels ?? []).slice(0, 3).map((l) => (
              <Thumb key={l.id} photo={l} className="size-12 rounded-lg ring-2 ring-card" onClick={() => onOpen(l)} />
            ))}
          </div>
        ) : (
          <div className="grid size-12 place-items-center rounded-lg bg-muted">
            <CalendarClock className="size-5 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">Best-before dates</div>
          <div className="text-[13px] text-muted-foreground">
            {(draft.labels ?? []).length
              ? `${(draft.labels ?? []).length} ${(draft.labels ?? []).length === 1 ? "label" : "labels"}`
              : "Optional: a close-up of each date label"}
          </div>
        </div>
        <Button variant="ghost" size="touch" onClick={onAddLabel}>
          Add
        </Button>
      </div>

      {empty ? (
        <div className="rounded-[20px] border border-border bg-card px-6 py-12 text-center">
          <div className="display text-[30px]">{kind === "receiving" ? <>Photograph the <em>delivery</em></> : <>Photograph each <em>shelf</em></>}</div>
          <ul className="mx-auto mt-3 max-w-72 space-y-1.5 text-left text-[15px] text-muted-foreground">
            <li>• Step back so every case is in the frame.</li>
            <li>• Take as many photos as you need.</li>
            <li>• Photograph each item only once, or it&apos;s counted twice.</li>
          </ul>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <AnimatePresence initial={false}>
            {draft.photos.map((p) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={spring}
                className="relative"
              >
                <Thumb photo={p} className="aspect-square w-full rounded-xl" onClick={() => onOpen(p)} />
                {!p.quality.ok && (
                  <span className="pointer-events-none absolute bottom-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-warn text-black">
                    <TriangleAlert className="size-3.5" />
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => onRemove(p.id)}
                  className="absolute -top-1 -right-1 grid size-11 place-items-center"
                >
                  <span className="grid size-6 place-items-center rounded-full bg-black/70 text-white backdrop-blur">
                    <X className="size-3.5" />
                  </span>
                </button>
              </motion.div>
            ))}
            {Array.from({ length: preparing }, (_, i) => (
              <motion.div key={`prep-${i}`} className="grid aspect-square place-items-center rounded-xl bg-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function Thumb({ photo, className, onClick }: { photo: LocalPhoto; className?: string; onClick?: () => void }) {
  const url = usePhotoUrl(photo);
  return (
    <button type="button" onClick={onClick} className={cn("block overflow-hidden bg-muted", className)} aria-label="View photo">
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- local blob URL; next/image can't optimise it
        <img src={url} alt="" className="size-full object-cover" />
      )}
    </button>
  );
}

function CaptureBar({
  step,
  count,
  busy,
  onShoot,
  onLibrary,
  onSkip,
  onCount,
}: {
  step: Target;
  count: number;
  busy: boolean;
  onShoot: () => void;
  onLibrary: () => void;
  onSkip: () => void;
  onCount: () => void;
}) {
  return (
    <div className="glass fixed inset-x-0 bottom-0 z-30 border-t border-border pb-safe">
      <div className="px-screen mx-auto grid h-[112px] max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Button variant="ghost" size="touch" className="flex-col gap-0.5 justify-self-start px-2 text-[13px] leading-tight" onClick={onLibrary}>
          <ImagePlus className="size-6" />
          Library
        </Button>

        <motion.button
          type="button"
          aria-label={step === "invoice" ? "Photograph the invoice" : "Take a photo"}
          onClick={onShoot}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 600, damping: 25 }}
          className="grid size-[78px] place-items-center rounded-full border-[3px] border-foreground"
        >
          <span className="grid size-[62px] place-items-center rounded-full bg-primary text-primary-foreground">
            {busy && <Loader2 className="size-6 animate-spin" />}
          </span>
        </motion.button>

        <div className="justify-self-end">
          {step === "invoice" ? (
            <Button variant="ghost" size="touch" className="text-[15px]" onClick={onSkip}>
              No invoice
            </Button>
          ) : (
            <Button size="touch" className="h-12 px-5 text-[14px] font-medium tracking-[0.02em] uppercase" disabled={count === 0 || busy} onClick={onCount}>
              Count all
              {count > 0 && <span className="label-mono rounded-full bg-primary-foreground/20 px-1.5 tabular">{count}</span>}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function QualitySheet({
  check,
  onClose,
  onRetake,
  onRemove,
}: {
  check: { photo: LocalPhoto; target: Target } | null;
  onClose: () => void;
  onRetake: () => void;
  onRemove: () => void;
}) {
  const url = usePhotoUrl(check?.photo);
  const bad = check && !check.photo.quality.ok;
  return (
    <Sheet
      open={!!check}
      onOpenChange={(open) => !open && onClose()}
      title={bad ? "Retake this photo?" : check?.target === "invoice" ? "Invoice" : check?.target === "label" ? "Date label" : "Photo"}
      description={bad ? check.photo.quality.reason : "Looks good for counting."}
      footer={
        <div className="grid gap-2">
          <Button size="xl" onClick={onRetake}>
            Retake
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button size="xl" variant="secondary" onClick={onClose}>
              {bad ? "Use anyway" : "Keep"}
            </Button>
            <Button size="xl" variant="destructive" onClick={onRemove}>
              Remove
            </Button>
          </div>
        </div>
      }
    >
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- local blob URL
        <img src={url} alt="" className="max-h-[45dvh] w-full rounded-2xl bg-muted object-contain" />
      )}
    </Sheet>
  );
}
