"use client";

import { Check, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { Skeleton } from "@/components/ui/skeleton";
import { useSignedUrls, type SessionDetail } from "@/lib/queries";
import { cn } from "@/lib/utils";

interface Progress {
  stage?: "counting" | "checking";
  done?: number;
  total?: number;
}

/** What the server is doing, from its own progress reports: the photo being read with a scanning
 *  sweep, photos counted so far, the invoice, the final check. */
export function Processing({ detail }: { detail: SessionDetail }) {
  const receiving = detail.session?.kind === "receiving";
  const progress = (detail.session?.progress ?? {}) as Progress;
  const counting = detail.session?.status === "processing";
  const invoice = detail.invoice;
  const total = progress.total ?? detail.photos.filter((p) => p.kind === "count").length;
  const done = progress.done ?? 0;
  const checking = progress.stage === "checking";
  const cover = detail.photos.find((p) => p.kind === "count");
  const coverPath = cover ? (cover.preview_path ?? cover.storage_path) : null;
  const url = useSignedUrls("photos", coverPath ? [coverPath] : []).data?.[coverPath ?? ""];

  const steps: { key: string; label: string; state: "done" | "active" | "todo" }[] = [
    { key: "photos", label: `${total} ${total === 1 ? "photo" : "photos"} received`, state: total ? "done" : "active" },
    ...(receiving && invoice
      ? [
          {
            key: "invoice",
            label: invoice.status === "read" ? "Invoice read" : "Reading the invoice",
            state: invoice.status === "read" ? ("done" as const) : ("active" as const),
          },
        ]
      : []),
    {
      key: "count",
      label: counting && !checking ? `Counting every item · ${done} of ${total}` : "Counting every item",
      state: checking ? "done" : counting ? "active" : "todo",
    },
    ...(receiving
      ? [{ key: "check", label: invoice ? "Checking against the invoice" : "Checking for damage", state: checking ? ("active" as const) : ("todo" as const) }]
      : []),
  ];
  const fraction = checking ? 0.92 : total ? 0.12 + 0.78 * (done / total) : 0.06;

  return (
    <div className="pt-2">
      <section className="panel-ink overflow-hidden rounded-[28px]">
        <div className="relative aspect-[4/3] overflow-hidden">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL of a private photo
            <img src={url} alt="" className="absolute inset-0 size-full object-cover opacity-70" />
          ) : (
            <Skeleton className="absolute inset-0 rounded-none bg-white/5" />
          )}
          {/* A fine grid and a sweep: the photo is being read. */}
          <div
            aria-hidden
            className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgb(255_255_255/0.18)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.18)_1px,transparent_1px)] [background-size:32px_32px]"
          />
          <motion.div
            aria-hidden
            className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-white/25 to-transparent"
            initial={{ top: "-25%" }}
            animate={{ top: ["-25%", "100%"] }}
            transition={{ duration: 2.2, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.2 }}
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-5 pt-16">
            <div className="label-mono text-white/70">{checking ? "Almost there" : "Reading your photos"}</div>
            <div className="display mt-2 text-[40px] text-white">
              Counting<em>…</em>
            </div>
          </div>
        </div>
        <div className="h-1 bg-white/10">
          <motion.div
            className="h-full bg-white"
            initial={false}
            animate={{ width: `${fraction * 100}%` }}
            transition={{ type: "spring", stiffness: 60, damping: 18 }}
          />
        </div>
        <ol className="space-y-3 p-5">
          {steps.map((s, i) => (
            <motion.li
              key={s.key}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 300, damping: 30 }}
              className="flex items-center gap-3"
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full",
                  s.state === "done" ? "bg-ok text-black" : s.state === "active" ? "bg-white/15 text-white" : "bg-white/8",
                )}
              >
                {s.state === "done" ? (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                    <Check className="size-3.5" strokeWidth={3} />
                  </motion.span>
                ) : s.state === "active" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : null}
              </span>
              <span className={cn("text-[16px] tabular", s.state === "todo" && "text-muted-foreground")}>{s.label}</span>
            </motion.li>
          ))}
        </ol>
      </section>
      <p className="mt-3 px-1 text-[13px] text-muted-foreground">You can leave this screen. The count carries on and waits for you in Counts.</p>
    </div>
  );
}
