"use client";

import { ArrowUpRight, Boxes, ShoppingCart } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { RowSkeleton } from "@/components/scan/session-row";
import { Screen, Section } from "@/components/shell/screen";
import { StockLoss } from "@/components/stock/stock-loss";
import { LevelSheet, OrderSheet } from "@/components/stock/stock-sheets";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { capitalize, formatWhen, unitLabel } from "@/lib/format";
import { useStock, type StockItem } from "@/lib/queries";
import { suggestOrder } from "@/lib/reorder";
import { cn } from "@/lib/utils";

export function StockScreen() {
  const stock = useStock();
  const [selected, setSelected] = useState<string | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);

  const items = useMemo(() => stock.data ?? [], [stock.data]);
  const order = useMemo(() => suggestOrder(items), [items]);
  const groups = useMemo(() => groupByCategory(items), [items]);
  const latest = items.reduce<string | null>((a, i) => (i.countedAt && (!a || i.countedAt > a) ? i.countedAt : a), null);
  const selectedItem = items.find((i) => i.product.id === selected) ?? null;

  return (
    <Screen
      title="Stock _levels_"
      subtitle={latest ? `From your stock-take, ${formatWhen(latest)}` : "What's on your shelves"}
      footer={
        order.length > 0 ? (
          <button
            type="button"
            onClick={() => setOrderOpen(true)}
            className="flex h-[68px] w-full items-center gap-3.5 rounded-full bg-primary pr-5 pl-2 text-left text-primary-foreground transition-transform active:scale-[0.97]"
          >
            <span className="grid size-[52px] place-items-center rounded-full bg-primary-foreground/12">
              <ShoppingCart className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[17px] font-medium tracking-[-0.01em]">Suggested order</span>
              <span className="label-mono mt-1 block opacity-60">
                {order.length} {order.length === 1 ? "product" : "products"} below minimum
              </span>
            </span>
            <ArrowUpRight className="size-5 opacity-80" />
          </button>
        ) : undefined
      }
    >
      {stock.isPending ? (
        <Section>
          <RowSkeleton rows={6} />
        </Section>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No stock-take yet"
          action={
            <Link href="/capture/stocktake" className={buttonVariants({ size: "touch" })}>
              Start a stock-take
            </Link>
          }
        >
          Photograph your shelves once and Countess keeps the numbers here, with what to reorder.
        </EmptyState>
      ) : (
        <>
          <StockLoss />
          {!items.some((i) => i.level) && (
            <p className="mb-6 rounded-[20px] border border-dashed border-border px-4 py-3.5 text-[15px] text-muted-foreground">
              Tap a product to set its minimum and par level. Countess then suggests what to order.
            </p>
          )}
          {groups.map(([category, list]) => (
            <Section key={category} title={capitalize(category)}>
              {list.map((item) => (
                <StockRow key={item.product.id} item={item} onOpen={() => setSelected(item.product.id)} />
              ))}
            </Section>
          ))}
        </>
      )}

      <LevelSheet item={selectedItem} onClose={() => setSelected(null)} />
      <OrderSheet open={orderOpen} onOpenChange={setOrderOpen} lines={order} />
    </Screen>
  );
}

function StockRow({ item, onOpen }: { item: StockItem; onOpen: () => void }) {
  const level = item.level && item.level.par_level > 0 ? item.level : null;
  const count = item.count ?? 0;
  const low = !!level && count < level.min_level;
  const under = !!level && !low && count < level.par_level;
  return (
    <button type="button" onClick={onOpen} className="group flex w-full items-center pl-4 text-left active:bg-muted">
      <div className="flex min-h-[68px] min-w-0 flex-1 items-center gap-4 border-b border-border py-3 pr-4 group-last:border-0">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[16px] leading-snug font-semibold">{item.product.name}</div>
          {level ? (
            <div className="mt-2 flex items-center gap-2.5">
              <LevelGauge count={count} min={level.min_level} par={level.par_level} tone={low ? "short" : under ? "warn" : "ok"} />
              <span className="shrink-0 text-[13px] text-muted-foreground tabular">
                min {level.min_level} · par {level.par_level}
              </span>
            </div>
          ) : (
            <div className="mt-1 text-[13px] font-medium underline decoration-border underline-offset-4">Set min and par</div>
          )}
        </div>
        <div className="flex w-12 flex-col items-end">
          <span className={cn("text-[26px] leading-none font-bold tabular", low && "text-short")}>{item.count ?? "–"}</span>
          <span className="mt-1 text-[13px] text-muted-foreground">{unitLabel(item.product.pack_type, count)}</span>
        </div>
      </div>
    </button>
  );
}

/** Stock against par, with a tick at the minimum. */
function LevelGauge({ count, min, par, tone }: { count: number; min: number; par: number; tone: "short" | "warn" | "ok" }) {
  const max = Math.max(par, count, 1);
  return (
    <div className="relative h-1.5 flex-1 rounded-full bg-muted" aria-hidden>
      <motion.div
        className={cn("absolute inset-y-0 left-0 rounded-full", { short: "bg-short", warn: "bg-warn", ok: "bg-ok" }[tone])}
        initial={{ width: 0 }}
        animate={{ width: `${(Math.min(count, max) / max) * 100}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 22 }}
      />
      {min > 0 && <div className="absolute -top-[3px] h-3 w-0.5 rounded-full bg-foreground/50" style={{ left: `${(min / max) * 100}%` }} />}
    </div>
  );
}

function groupByCategory(items: StockItem[]): [string, StockItem[]][] {
  const map = new Map<string, StockItem[]>();
  for (const item of items) map.set(item.product.category, [...(map.get(item.product.category) ?? []), item]);
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}
