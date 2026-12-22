"use client";

import { ChevronLeft, CloudOff, Loader2, Mail, RotateCw, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { SuccessCheck } from "@/components/motion/success-check";
import { Emph } from "@/components/ui/emph";
import { Skeleton } from "@/components/ui/skeleton";
import { Pill, StatusPill, TONE_TEXT, STATUS_STYLE } from "@/components/ui/status";
import { useDraft } from "@/hooks/use-drafts";
import { ApiError } from "@/lib/api";
import { compare, type Row } from "@/lib/compare";
import { capitalize, expiryLabel, formatMoney, formatQty, formatWhen, plural, unitLabel } from "@/lib/format";
import type { Draft } from "@/lib/local/drafts";
import { useRetry, useSessionDetail, useSessionLive, useSetSessionStatus, type SessionDetail } from "@/lib/queries";
import { kindLabel } from "@/lib/session-status";
import { syncDraft } from "@/lib/sync";
import { cn } from "@/lib/utils";
import { ClaimSheet } from "./claim-sheet";
import { Processing } from "./processing";
import { ProductSheet } from "./product-sheet";

export function ReviewScreen() {
  const id = useSearchParams().get("id");
  const detail = useSessionDetail(id);
  const draft = useDraft(id);
  const session = detail.data?.session;
  const busy = !session || session.status === "open" || session.status === "processing" || detail.data?.invoice?.status === "pending" || detail.data?.invoice?.status === "reading";
  useSessionLive(id, busy);

  if (!id) return <Missing />;

  // Still on the phone: not created on the server yet, or photos still uploading.
  if (draft && draft.status !== "capturing" && (!session || session.status === "open")) {
    return <Shell title={kindLabel(draft.kind)}><Waiting draft={draft} /></Shell>;
  }
  if (detail.isPending || (!session && draft === undefined)) return <ReviewSkeleton />;
  if (!session) return <Missing />;

  if (session.status === "open" || session.status === "processing") {
    return (
      <Shell title={kindLabel(session.kind)}>
        <Processing detail={detail.data!} />
      </Shell>
    );
  }
  if (session.status === "failed") {
    return (
      <Shell title={kindLabel(session.kind)}>
        <Failed id={id} message={session.error} />
      </Shell>
    );
  }
  return <Results id={id} detail={detail.data!} />;
}

function Shell({ title, children, footer }: { title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const router = useRouter();
  return (
    <div className="min-h-dvh">
      <header className="glass fixed inset-x-0 top-0 z-30 border-b border-border pt-safe">
        <div className="px-screen mx-auto grid h-12 max-w-lg grid-cols-[44px_1fr_44px] items-center">
          <Button
            variant="ghost"
            size="icon-touch"
            aria-label="Back"
            className="-ml-2.5 text-primary"
            onClick={() => (history.length > 1 ? router.back() : router.push("/counts"))}
          >
            <ChevronLeft className="size-7" />
          </Button>
          <div className="truncate px-1 text-center text-[17px] font-semibold">{title}</div>
          <div />
        </div>
      </header>
      <main
        className="px-screen mx-auto max-w-lg"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 64px)",
          paddingBottom: footer ? "calc(env(safe-area-inset-bottom) + 112px)" : "calc(env(safe-area-inset-bottom) + 24px)",
        }}
      >
        {children}
      </main>
      {footer && (
        <div className="glass fixed inset-x-0 bottom-0 z-30 border-t border-border pb-safe">
          <div className="px-screen mx-auto max-w-lg py-3">{footer}</div>
        </div>
      )}
    </div>
  );
}

export function ReviewSkeleton() {
  return (
    <div className="px-screen mx-auto max-w-lg space-y-3" style={{ paddingTop: "calc(env(safe-area-inset-top) + 64px)" }}>
      <Skeleton className="h-32 w-full rounded-3xl" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-[72px] w-full rounded-2xl" />
      ))}
    </div>
  );
}

function Missing() {
  return (
    <Shell title="Count">
      <div className="py-20 text-center">
        <h2 className="text-[19px] font-semibold">This count isn&apos;t here</h2>
        <p className="mt-1 text-[15px] text-muted-foreground">It may have been discarded, or belongs to another account.</p>
        <Link href="/counts" className="mt-5 inline-flex h-11 items-center rounded-xl bg-secondary px-4 text-[15px] font-semibold">
          All counts
        </Link>
      </div>
    </Shell>
  );
}

function Waiting({ draft }: { draft: Draft }) {
  const uploaded = draft.photos.filter((p) => p.uploaded).length + (draft.invoice?.uploaded ? 1 : 0);
  const total = draft.photos.length + (draft.invoice ? 1 : 0);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <div className="flex flex-col items-center py-16 text-center">
      {draft.status === "failed" ? (
        <>
          <TriangleAlert className="size-10 text-short" />
          <h2 className="mt-4 text-[20px] font-semibold">Couldn&apos;t send this count</h2>
          <p className="mt-1 max-w-72 text-[15px] text-muted-foreground">{draft.error ?? "Something went wrong."} Your photos are still on this phone.</p>
          <Button size="touch" className="mt-5" onClick={() => void syncDraft(draft.id)}>
            <RotateCw /> Try again
          </Button>
        </>
      ) : (
        <>
          {offline ? <CloudOff className="size-10 text-warn" /> : <Loader2 className="size-10 animate-spin text-primary" />}
          <h2 className="mt-4 text-[20px] font-semibold">{offline ? "Waiting for signal" : "Sending photos"}</h2>
          <p className="mt-1 max-w-72 text-[15px] text-muted-foreground">
            {offline
              ? "Your photos are saved on this phone. They'll send themselves when you're back in range."
              : `${uploaded} of ${total} sent. You can leave this screen; it carries on.`}
          </p>
          <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-muted">
            <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${total ? (uploaded / total) * 100 : 0}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
          </div>
        </>
      )}
    </div>
  );
}

function Failed({ id, message }: { id: string; message: string | null }) {
  const retry = useRetry(id);
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <TriangleAlert className="size-10 text-short" />
      <h2 className="mt-4 text-[20px] font-semibold">Counting didn&apos;t finish</h2>
      <p className="mt-1 max-w-80 text-[15px] text-muted-foreground">{message ?? "Something went wrong on our side."} Your photos are saved.</p>
      <Button
        size="touch"
        className="mt-5"
        disabled={retry.isPending}
        onClick={() =>
          retry.mutate("count", { onError: (e) => toast.error(e instanceof ApiError ? e.message : "Still no luck. Try again in a minute.") })
        }
      >
        {retry.isPending ? <Loader2 className="animate-spin" /> : <RotateCw />} Try again
      </Button>
    </div>
  );
}

// --- Results -----------------------------------------------------------------------------------

function Results({ id, detail }: { id: string; detail: SessionDetail }) {
  const session = detail.session!;
  const receiving = session.kind === "receiving";
  const comparison = useMemo(
    () => compare(detail.lines, receiving ? detail.invoice : null, detail.contracts, detail.damage),
    [detail.lines, detail.invoice, detail.contracts, detail.damage, receiving],
  );
  const [open, setOpen] = useState<string | null>(null);
  const [claimOpen, setClaimOpen] = useState(false);
  const setStatus = useSetSessionStatus(id);
  const router = useRouter();
  const retry = useRetry(id);

  const openRow = comparison.rows.find((r) => r.key === open) ?? null;
  const earliest = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of detail.batches) if (!map[b.product_id] || b.best_before < map[b.product_id]) map[b.product_id] = b.best_before;
    return map;
  }, [detail.batches]);
  const currency = detail.invoice?.currency ?? "EUR";
  const hasInvoice = receiving && detail.invoice?.status === "read";
  const problems = comparison.counts.short + comparison.counts.over + comparison.priceFlags + comparison.damagedUnits;
  const confirmed = session.status === "confirmed";
  const supplier = session.supplier ?? detail.invoice?.supplier;

  const [celebrate, setCelebrate] = useState(false);
  const confirm = () =>
    setStatus.mutate("confirmed", {
      onSuccess: () => {
        setCelebrate(true);
        setTimeout(() => {
          setCelebrate(false);
          if (!receiving) router.push("/stock");
        }, 1100);
      },
      onError: () => toast.error("Couldn't save. Check your signal and try again."),
    });

  const footer = confirmed ? (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      {receiving && problems > 0 ? (
        <Button size="xl" onClick={() => setClaimOpen(true)}>
          <Mail /> Claim email
        </Button>
      ) : (
        <div className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-ok/12 text-[17px] font-semibold text-ok">Confirmed</div>
      )}
      <Button size="xl" variant="secondary" className="w-auto" onClick={() => setStatus.mutate("review")}>
        Reopen
      </Button>
    </div>
  ) : receiving && hasInvoice && problems > 0 ? (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <Button size="xl" onClick={() => setClaimOpen(true)}>
        <Mail /> Draft claim email
      </Button>
      <Button size="xl" variant="secondary" className="w-auto" onClick={confirm}>
        Confirm
      </Button>
    </div>
  ) : (
    <Button size="xl" onClick={confirm} disabled={setStatus.isPending}>
      {receiving ? "Confirm delivery" : "Save stock-take"}
    </Button>
  );

  return (
    <Shell title={kindLabel(session.kind)} footer={footer}>
      <Summary
        receiving={receiving}
        hasInvoice={hasInvoice}
        comparison={comparison}
        currency={currency}
        when={formatWhen(session.created_at)}
        invoiceNumber={detail.invoice?.invoice_number ?? null}
        supplier={supplier ?? null}
      />

      {receiving && detail.invoice && detail.invoice.status !== "read" && (
        <div className="mb-4 flex items-center gap-3 rounded-[20px] border border-border bg-card px-4 py-3">
          {detail.invoice.status === "pending" || detail.invoice.status === "reading" || retry.isPending ? (
            <>
              <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
              <span className="flex-1 text-[15px]">Reading the invoice…</span>
            </>
          ) : (
            <>
              <TriangleAlert className="size-5 shrink-0 text-short" />
              <span className="flex-1 text-[15px]">Couldn&apos;t read the invoice.</span>
              <Button size="touch" variant="secondary" onClick={() => retry.mutate("invoice")}>
                Try again
              </Button>
            </>
          )}
        </div>
      )}

      {comparison.rows.length === 0 ? (
        <div className="rounded-[20px] border border-border bg-card px-6 py-10 text-center">
          <h2 className="text-[17px] font-semibold">Nothing recognised</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">No products were found in these photos. Try again closer, in better light.</p>
        </div>
      ) : (
        <motion.ul
          className="overflow-hidden rounded-[20px] border border-border bg-card"
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.03 } } }}
        >
          {comparison.rows.map((row) => (
            <ResultRow
              key={row.key}
              row={row}
              currency={currency}
              bestBefore={row.line ? earliest[row.line.product_id] : undefined}
              onOpen={() => setOpen(row.key)}
            />
          ))}
        </motion.ul>
      )}

      <p className="mt-3 px-1 text-[13px] text-muted-foreground">Tap a product to check its photo and correct the count.</p>

      <SuccessCheck show={celebrate} label={receiving ? "Delivery confirmed" : "Stock-take saved"} />
      <ProductSheet
        sessionId={id}
        row={openRow}
        photos={detail.photos}
        currency={currency}
        supplierId={session.supplier_id}
        damage={detail.damage}
        batches={detail.batches}
        onClose={() => setOpen(null)}
      />
      <ClaimSheet
        sessionId={id}
        open={claimOpen}
        onOpenChange={setClaimOpen}
        comparison={comparison}
        invoice={detail.invoice}
        supplier={detail.supplier}
        photos={detail.photos}
        deliveredAt={session.created_at}
      />
    </Shell>
  );
}

function Summary({
  receiving,
  hasInvoice,
  comparison,
  currency,
  when,
  invoiceNumber,
  supplier,
}: {
  receiving: boolean;
  hasInvoice: boolean;
  comparison: ReturnType<typeof compare>;
  currency: string;
  when: string;
  invoiceNumber: string | null;
  supplier: string | null;
}) {
  const { counts, shortValue, overchargeValue, priceFlags, damagedUnits, rows } = comparison;
  const items = rows.reduce((n, r) => n + r.counted, 0);

  let headline: string;
  let amount: number | null = null; // money at the start of the headline counts up
  let suffix = ""; // the words after that money
  let tone: "ok" | "short" | "warn" | "muted" = "muted";
  if (receiving && hasInvoice) {
    const toClaim = shortValue + overchargeValue;
    if (counts.short > 0 && overchargeValue > 0) {
      tone = "short";
      headline = `${formatMoney(toClaim, currency)} _to claim_`;
      amount = toClaim;
      suffix = "_to claim_";
    } else if (counts.short > 0) {
      tone = "short";
      headline = shortValue > 0 ? `${formatMoney(shortValue, currency)} _short_` : `${counts.short} _short_`;
      amount = shortValue > 0 ? shortValue : null;
      suffix = "_short_";
    } else if (overchargeValue > 0) {
      tone = "short";
      headline = `${formatMoney(overchargeValue, currency)} _overcharged_`;
      amount = overchargeValue;
      suffix = "_overcharged_";
    } else if (counts.review + counts.over + counts.extra > 0) {
      tone = "warn";
      headline = "Check a few _items_";
    } else {
      tone = "ok";
      headline = "Everything _matches_";
    }
  } else {
    headline = `${items} _${items === 1 ? "item" : "items"}_`;
  }

  const chips = (["short", "review", "over", "extra", "match"] as const).filter((s) => counts[s] > 0);
  const showChips = chips.length > 0 || priceFlags > 0 || damagedUnits > 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="panel-ink mb-5 rounded-[28px] p-6"
    >
      <div className="flex items-center justify-between gap-3 text-muted-foreground">
        <span className="label-mono truncate">{supplier ?? (receiving ? "Delivery" : "Stock-take")}</span>
        <span className="label-mono shrink-0 tabular">{when}</span>
      </div>
      <div className={cn("display mt-5 tabular", headline.length > 16 ? "text-[38px]" : "text-[46px]", TONE_TEXT[tone])}>
        {amount !== null ? (
          <>
            <AnimatedNumber value={amount} format={(n) => formatMoney(n, currency)} />{" "}
            <Emph text={suffix} />
          </>
        ) : (
          <Emph text={headline} />
        )}
      </div>
      <div className="mt-3 text-[15px] text-muted-foreground">
        {invoiceNumber && `Invoice ${invoiceNumber} · `}
        {plural(rows.length, "product")}
        {receiving && !hasInvoice && " · no invoice to compare"}
        {receiving && hasInvoice && counts.short > 0 && counts.review > 0 && ` · includes ${counts.review} to check`}
      </div>
      {receiving && hasInvoice && shortValue > 0 && overchargeValue > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <div className="text-[22px] tracking-[-0.03em] text-short tabular">{formatMoney(shortValue, currency)}</div>
            <div className="label-mono mt-1 text-muted-foreground">Short</div>
          </div>
          <div>
            <div className="text-[22px] tracking-[-0.03em] text-short tabular">{formatMoney(overchargeValue, currency)}</div>
            <div className="label-mono mt-1 text-muted-foreground">Above agreed price</div>
          </div>
        </div>
      )}
      {showChips && (
        <div className="mt-5 flex flex-wrap gap-1.5 border-t border-border pt-4">
          {chips.map((s) => (
            <Pill key={s} tone={STATUS_STYLE[s].tone}>
              {STATUS_STYLE[s].summary(counts[s])}
            </Pill>
          ))}
          {damagedUnits > 0 && <Pill tone="short">{damagedUnits} damaged</Pill>}
          {priceFlags > 0 && <Pill tone="short">{priceFlags} price ↑</Pill>}
        </div>
      )}
    </motion.section>
  );
}

function ResultRow({ row, currency, bestBefore, onOpen }: { row: Row; currency: string; bestBefore?: string; onOpen: () => void }) {
  const tone = STATUS_STYLE[row.status].tone;
  return (
    <motion.li variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }} className="border-b border-border last:border-0">
      <button type="button" onClick={onOpen} className="flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-muted">
        <span
          aria-hidden
          className={cn("h-10 w-1 shrink-0 rounded-full", { ok: "bg-ok", warn: "bg-warn", short: "bg-short", muted: "bg-muted-foreground/30", accent: "bg-primary" }[tone])}
        />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[16px] leading-snug font-medium tracking-[-0.01em]">{row.name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted-foreground">
            {row.expected !== null ? (
              <span>
                Invoiced {formatQty(row.expected)} · {row.damaged ? "accepted" : "counted"} {formatQty(row.counted)}
              </span>
            ) : (
              <span>
                {capitalize(row.category)} · {unitLabel(row.packType, 2)}
              </span>
            )}
            {row.value !== null && row.diff !== 0 && (
              <span className={cn("font-semibold", row.diff < 0 ? "text-short" : "text-warn")}>
                {row.diff < 0 ? "−" : "+"}
                {formatMoney(row.value, currency)}
              </span>
            )}
            {row.damaged > 0 && <span className="font-semibold text-short">{row.damaged} damaged</span>}
            {bestBefore && (
              <span className={cn("font-medium", TONE_TEXT[expiryLabel(bestBefore).tone])}>
                {bestBeforeText(bestBefore)}
              </span>
            )}
            {row.priceFlag && row.priceDiffPct !== null && (
              <span className="font-semibold text-short">
                Price +{Math.round(row.priceDiffPct * 100)}% · {formatMoney(row.overcharge, currency)}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={row.counted}
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              className="text-[28px] leading-none font-semibold tracking-[-0.03em] tabular"
            >
              {formatQty(row.counted)}
            </motion.span>
          </AnimatePresence>
          {row.status !== "counted" && <StatusPill status={row.status} />}
        </div>
      </button>
    </motion.li>
  );
}

/** "Expired 2 days ago", "Best before tomorrow", "Best before 12 Dec". */
function bestBeforeText(isoDate: string) {
  const { text } = expiryLabel(isoDate);
  if (text.startsWith("Expired")) return text;
  return `Best before ${/^(Today|Tomorrow|In )/.test(text) ? text[0].toLowerCase() + text.slice(1) : text}`;
}
