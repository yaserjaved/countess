"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Paperclip, Pencil, Send, Share } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand/logo";
import { DrawnCheck } from "@/components/motion/drawn-check";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { CLAIM_TONES, draftClaim, mailtoUrl, type ClaimDraft, type ClaimSection, type ClaimTone } from "@/lib/claim";
import type { Comparison, Invoice } from "@/lib/compare";
import { formatMoney } from "@/lib/format";
import { useSetSupplierEmail, type Photo, type Supplier } from "@/lib/queries";
import { supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const EVIDENCE_DAYS = 7;
const spring = { type: "spring", stiffness: 380, damping: 32 } as const;

/** The claim, as an email ready to go: the delivery it's about sits on the tray, the email is the
 *  card. Pick a tone, check the recipient, send: Mail opens with everything filled in, and the card
 *  folds into a receipt. */
export function ClaimSheet({
  sessionId,
  open,
  onOpenChange,
  comparison,
  invoice,
  supplier,
  photos,
  deliveredAt,
}: {
  photos: Photo[];
  sessionId: string;
  supplier: Supplier | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  comparison: Comparison;
  invoice: Invoice | null;
  deliveredAt: string;
}) {
  // Links to the damage photos for the supplier, valid for a week (a mailto can't attach files).
  const damagePhotos = useMemo(() => {
    const ids = new Set(comparison.rows.flatMap((r) => r.damage.map((d) => d.photo_id)));
    return photos.filter((p) => ids.has(p.id));
  }, [comparison.rows, photos]);
  const evidence = useQuery({
    queryKey: ["evidence", ...damagePhotos.map((p) => p.id)],
    enabled: open && damagePhotos.length > 0,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase()
        .storage.from("photos")
        .createSignedUrls(damagePhotos.map((p) => p.storage_path), EVIDENCE_DAYS * 24 * 3600);
      if (error) throw error;
      const byPath = Object.fromEntries(data.map((d) => [d.path ?? "", d.signedUrl]));
      return Object.fromEntries(damagePhotos.map((p) => [p.id, byPath[p.storage_path]]).filter(([, u]) => u));
    },
  });

  const [tone, setTone] = useState<ClaimTone>("friendly");
  const [sent, setSent] = useState(false);
  const claim = useMemo(
    () => draftClaim(comparison, invoice, deliveredAt, evidence.data ?? {}, tone),
    [comparison, invoice, deliveredAt, evidence.data, tone],
  );
  const text = `${claim.subject}\n\n${claim.body}`;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  const to = supplier?.email ?? "";
  const supplierName = supplier?.name ?? invoice?.supplier ?? "Supplier";
  const money = (v: number) => formatMoney(v, claim.currency);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    toast.success("Copied. Paste it into any app.");
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setTimeout(() => setSent(false), 300);
      }}
      title="Claim email"
      description={sent ? supplierName : "Checked, written and ready to send"}
      footer={
        sent ? (
          <div className="grid grid-cols-2 gap-2">
            <a href={mailtoUrl(claim, to)} className="inline-flex h-14 items-center justify-center gap-2 rounded-full border border-border bg-card text-[14px] font-medium tracking-[0.02em] uppercase active:scale-[0.97]">
              <Send className="size-[18px]" /> Open again
            </a>
            <Button size="xl" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_auto_auto] gap-2">
            <a
              href={mailtoUrl(claim, to)}
              onClick={() => setTimeout(() => setSent(true), 120)}
              className="sheen inline-flex h-14 min-w-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[14px] font-medium tracking-[0.02em] text-primary-foreground uppercase transition-transform active:scale-[0.97]"
            >
              <Send className="size-[18px] shrink-0" />
              <span className="truncate">Send claim{claim.total > 0 ? ` · ${money(claim.total)}` : ""}</span>
            </a>
            <Button size="icon-touch" variant="secondary" className="size-14" aria-label="Copy the email" onClick={() => void copy()}>
              <Copy />
            </Button>
            <Button
              size="icon-touch"
              variant="secondary"
              className="size-14"
              aria-label="Share the email"
              onClick={() => {
                if (canShare) return void navigator.share({ title: claim.subject, text: claim.body }).catch(() => {});
                void copy();
              }}
            >
              <Share />
            </Button>
          </div>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <Receipt key="receipt" claim={claim} supplierName={supplierName} to={to} />
        ) : (
          <motion.div
            key="draft"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            // Sending: the card folds up and away, like a letter going into the post.
            exit={{ opacity: 0, y: -90, scale: 0.86, rotateX: 18, transition: { duration: 0.42, ease: [0.4, 0, 0.2, 1] } }}
            transition={spring}
            style={{ transformPerspective: 900 }}
          >
            <div className="rounded-[26px] bg-muted p-1.5">
              {/* The delivery this is about */}
              <div className="flex items-end justify-between gap-3 px-3 pt-2 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[16px] font-medium tracking-[-0.01em]">{supplierName}</span>
                  </div>
                  <div className="label-mono mt-1 truncate text-muted-foreground">
                    {invoice?.invoice_number ? `Invoice ${invoice.invoice_number}` : "Delivery check"}
                  </div>
                </div>
                {claim.total > 0 && (
                  <div className="shrink-0 text-right">
                    <div className="display text-[30px] leading-none text-short tabular">{money(claim.total)}</div>
                    <div className="label-mono mt-1 text-muted-foreground">To credit</div>
                  </div>
                )}
              </div>

              {/* The email */}
              <div className="overflow-hidden rounded-[20px] border border-border bg-card select-text">
                <Recipient sessionId={sessionId} supplier={supplier} to={to} photoCount={claim.photos.length} />
                <div className="border-b border-border px-4 py-3">
                  <div className="label-mono text-muted-foreground">Subject</div>
                  <div className="mt-1 text-[16px] leading-snug font-semibold tracking-[-0.01em]">{claim.subject}</div>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={tone}
                    initial={{ opacity: 0, filter: "blur(4px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, filter: "blur(4px)" }}
                    transition={{ duration: 0.18 }}
                    className="px-4 pt-4 pb-5 text-[15px] leading-relaxed"
                  >
                    <p>{claim.greeting}</p>
                    <p className="mt-3">{claim.intro}</p>
                    {claim.sections.map((s) => (
                      <Section key={s.kind} section={s} money={money} />
                    ))}
                    {claim.photos.length > 0 && (
                      <p className="mt-4 flex items-center gap-2 text-[13px] text-muted-foreground">
                        <Paperclip className="size-4" /> Links to {claim.photos.length} damage {claim.photos.length === 1 ? "photo" : "photos"}, valid {EVIDENCE_DAYS} days
                      </p>
                    )}
                    <p className="mt-4 font-medium">{claim.ask}</p>
                    <p className="mt-4">{claim.signoff}</p>
                    <div className="mt-4 flex items-center gap-2 border-t border-dashed border-border pt-3">
                      <LogoMark className="size-4" />
                      <span className="label-mono text-muted-foreground">Checked by Countess</span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-2 px-1 pt-1.5">
                <Segmented label="Tone" value={tone} onChange={setTone} options={CLAIM_TONES} className="flex-1 bg-transparent" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}

const DOT: Record<ClaimSection["kind"], string> = { short: "bg-short", damaged: "bg-short", price: "bg-warn", over: "bg-warn" };

function Section({ section, money }: { section: ClaimSection; money: (v: number) => string }) {
  return (
    <div className="mt-4">
      <div className="label-mono flex items-center gap-2 text-muted-foreground">
        <span className={cn("size-2 rounded-full", DOT[section.kind])} />
        {section.title}
      </div>
      <ul className="mt-2 divide-y divide-border rounded-[14px] border border-border">
        {section.items.map((i) => (
          <li key={i.name} className="flex items-start gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] leading-snug font-medium break-words">{i.name}</div>
              <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{i.detail}</div>
            </div>
            {i.value !== null && i.value > 0 && (
              <span className={cn("shrink-0 text-[15px] font-semibold tabular", section.kind === "over" ? "text-warn" : "text-short")}>{money(i.value)}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "To": the supplier's address as a chip; tap to add or change it (saved for next time). */
function Recipient({ sessionId, supplier, to, photoCount }: { sessionId: string; supplier: Supplier | null; to: string; photoCount: number }) {
  const setEmail = useSetSupplierEmail(sessionId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const initials = (supplier?.name ?? "?")
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function save() {
    const email = draft.trim();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return toast.error("That email doesn't look right");
    if (supplier) setEmail.mutate({ id: supplier.id, email }, { onError: () => toast.error("Couldn't save the email") });
    setEditing(false);
  }

  return (
    <div className="flex min-h-[56px] items-center gap-2 border-b border-border px-4 py-2">
      <span className="label-mono w-7 shrink-0 text-muted-foreground">To</span>
      {editing ? (
        <form
          className="flex flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            autoFocus
            type="email"
            inputMode="email"
            autoCapitalize="none"
            placeholder="orders@supplier.com"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" size="icon-touch" aria-label="Save the email">
            <Check />
          </Button>
        </form>
      ) : (
        <button
          type="button"
          disabled={!supplier}
          className="flex h-11 min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => {
            setDraft(to);
            setEditing(true);
          }}
        >
          <span className="flex h-9 min-w-0 items-center gap-2 rounded-full border border-border bg-muted py-1 pr-3 pl-1">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">{initials}</span>
            <span className={cn("truncate text-[15px]", !to && "text-muted-foreground")}>{to || "Add the supplier's email"}</span>
          </span>
          {supplier && <Pencil className="size-4 shrink-0 text-muted-foreground" />}
        </button>
      )}
      {!editing && photoCount > 0 && (
        <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted-foreground tabular">
          <Paperclip className="size-4" />
          {photoCount}
        </span>
      )}
    </div>
  );
}

function Receipt({ claim, supplierName, to }: { claim: ClaimDraft; supplierName: string; to: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring}
      className="flex flex-col items-center px-4 pt-6 pb-4 text-center"
      role="status"
    >
      <DrawnCheck className="size-20" />
      <h3 className="display mt-6 text-[32px]">
        Handed to <em>Mail</em>
      </h3>
      <p className="mt-2 max-w-72 text-[15px] text-muted-foreground">
        The claim to {supplierName}
        {to ? ` (${to})` : ""} is filled in and waiting in Mail. Send it from there.
      </p>
      {claim.total > 0 && (
        <div className="mt-6 w-full rounded-[20px] border border-border bg-card px-4 py-4">
          <div className="label-mono text-muted-foreground">Claimed</div>
          <div className="display mt-1 text-[40px] text-short tabular">{formatMoney(claim.total, claim.currency)}</div>
          <div className="mt-1 text-[13px] text-muted-foreground">
            {claim.sections.map((s) => `${s.items.length} ${s.title.toLowerCase().split(/[ ,]/)[0]}`).join(" · ")}
          </div>
        </div>
      )}
    </motion.div>
  );
}
