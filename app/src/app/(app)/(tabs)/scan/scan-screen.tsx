"use client";

import { ArrowUpRight, Boxes, Truck } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { RowSkeleton, SessionRow } from "@/components/scan/session-row";
import { UseFirst } from "@/components/scan/use-first";
import { Screen, Section } from "@/components/shell/screen";
import { useDrafts } from "@/hooks/use-drafts";
import { formatWhen, plural } from "@/lib/format";
import { useSessions, useStock } from "@/lib/queries";
import { suggestOrder } from "@/lib/reorder";
import { draftStatus, kindLabel, sessionStatus } from "@/lib/session-status";
import { cn } from "@/lib/utils";

const noop = () => () => {};
const today = () => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

export function ScanScreen() {
  const drafts = useDrafts();
  const sessions = useSessions();
  const stock = useStock();
  // The date is only rendered in the browser (the page shell is prerendered once, at build).
  const date = useSyncExternalStore(noop, today, () => "");

  const inProgress = drafts?.filter((d) => d.status === "capturing") ?? [];
  const waiting = drafts?.filter((d) => d.status !== "capturing") ?? [];
  const list = sessions.data ?? [];
  const toReview = list.filter((s) => s.status === "review" || s.status === "failed");
  const startOfDay = new Date().setHours(0, 0, 0, 0);
  const checkedToday = list.filter((s) => s.kind === "receiving" && new Date(s.created_at).getTime() >= startOfDay).length;
  const belowMin = suggestOrder(stock.data ?? []).length;

  return (
    <Screen
      title="Ready to _count_"
      eyebrow={date || " "}
      footer={
        <div className="grid gap-2.5">
          <Action href="/capture/receiving" primary icon={<Truck className="size-5" />} title="Check a delivery" detail="Invoice, then the delivery" />
          <Action href="/capture/stocktake" icon={<Boxes className="size-5" />} title="Stock-take" detail="Shelf by shelf" />
        </div>
      }
    >
      <Today
        loading={sessions.isPending || stock.isPending}
        toReview={toReview.length}
        checkedToday={checkedToday}
        belowMin={belowMin}
        unsent={waiting.length}
      />

      <UseFirst />

      {inProgress.length > 0 && (
        <Section title="Continue">
          {inProgress.map((d) => (
            <SessionRow
              key={d.id}
              href={`/capture/${d.kind}`}
              kind={d.kind}
              title={kindLabel(d.kind)}
              meta={`${plural(d.photos.length, "photo")} · ${formatWhen(d.createdAt)}`}
              status={draftStatus(d)}
            />
          ))}
        </Section>
      )}

      {waiting.length > 0 && (
        <Section title="On this phone" footer="These send themselves as soon as there's signal.">
          {waiting.map((d) => (
            <SessionRow
              key={d.id}
              href={`/review?id=${d.id}`}
              kind={d.kind}
              title={kindLabel(d.kind)}
              meta={`${plural(d.photos.length, "photo")} · ${formatWhen(d.createdAt)}`}
              status={draftStatus(d)}
            />
          ))}
        </Section>
      )}

      <Section title="Needs your review">
        {sessions.isPending ? (
          <RowSkeleton />
        ) : toReview.length ? (
          toReview.slice(0, 4).map((s) => (
            <SessionRow
              key={s.id}
              href={`/review?id=${s.id}`}
              kind={s.kind}
              title={s.supplier ?? s.invoices[0]?.supplier ?? kindLabel(s.kind)}
              meta={`${formatWhen(s.created_at)} · ${plural(s.count_lines[0]?.count ?? 0, "product")}`}
              status={sessionStatus(s.status)}
            />
          ))
        ) : (
          <p className="px-4 py-4 text-[15px] text-muted-foreground">All caught up. Start a check when the next van arrives.</p>
        )}
      </Section>
    </Screen>
  );
}

/** The day at a glance, on the ink panel: the one dark, dense block on the screen. */
function Today({
  loading,
  toReview,
  checkedToday,
  belowMin,
  unsent,
}: {
  loading: boolean;
  toReview: number;
  checkedToday: number;
  belowMin: number;
  unsent: number; // counts still on this phone, waiting for signal
}) {
  const line = loading
    ? " "
    : toReview
      ? `${plural(toReview, "check")} waiting for you`
      : checkedToday
        ? "Every delivery so far is checked."
        : "Quiet so far. The first van is next.";
  return (
    <div className="panel-ink relative mb-8 overflow-hidden rounded-[28px] px-5 pt-5 pb-2">
      <div
        aria-hidden
        className="drift-a pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-[radial-gradient(closest-side,oklch(1_0_0/0.14),transparent)]"
      />
      <div className="relative flex items-center justify-between">
        <span className="label-mono text-muted-foreground">Today</span>
        <span className="label-mono flex items-center gap-1.5 text-muted-foreground">
          <span className={cn("size-1.5 rounded-full", unsent ? "bg-warn" : "bg-ok")} />
          {unsent ? `${unsent} to send` : "In sync"}
        </span>
      </div>
      <p className="relative mt-2 min-h-6 text-[17px] leading-snug tracking-[-0.01em]">{line}</p>
      <div className="relative mt-3 grid grid-cols-3 border-t border-border">
        <Stat href="/counts" value={loading ? null : toReview} label="To review" tone={toReview ? "warn" : undefined} />
        <Stat href="/counts" value={loading ? null : checkedToday} label="Checked" />
        <Stat href="/stock" value={loading ? null : belowMin} label="Below min" tone={belowMin ? "short" : undefined} />
      </div>
    </div>
  );
}

function Stat({ href, value, label, tone }: { href: string; value: number | null; label: string; tone?: "warn" | "short" }) {
  return (
    <Link
      href={href}
      className="flex min-h-[44px] flex-col items-start border-r border-border py-3.5 last:border-0 active:opacity-60 [&:not(:first-child)]:pl-4"
    >
      <span
        className={cn(
          "display text-[44px] tabular",
          value === null && "opacity-30",
          tone === "warn" && "text-warn",
          tone === "short" && "text-short",
        )}
      >
        <AnimatedNumber value={value ?? 0} />
      </span>
      <span className="label-mono mt-1.5 whitespace-nowrap text-muted-foreground">{label}</span>
    </Link>
  );
}

function Action({ href, icon, title, detail, primary }: { href: string; icon: ReactNode; title: string; detail: string; primary?: boolean }) {
  return (
    <motion.div whileTap={{ scale: 0.97 }} transition={{ type: "spring", stiffness: 600, damping: 32 }}>
      <Link
        href={href}
        className={cn(
          "flex items-center gap-3.5 rounded-full pr-5 pl-2",
          primary ? "sheen h-[68px] bg-primary text-primary-foreground" : "liquid h-[60px]",
        )}
      >
        <span className={cn("grid place-items-center rounded-full", primary ? "size-[52px] bg-primary-foreground/12" : "size-11 bg-muted")}>{icon}</span>
        <span className="flex-1">
          <span className="block text-[17px] leading-tight font-medium tracking-[-0.01em]">{title}</span>
          <span className={cn("label-mono mt-1 block", primary ? "opacity-60" : "text-muted-foreground")}>{detail}</span>
        </span>
        <ArrowUpRight className={cn("size-5", primary ? "opacity-80" : "")} />
      </Link>
    </motion.div>
  );
}
