"use client";

import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Section } from "@/components/shell/screen";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/status";
import { ApiError } from "@/lib/api";
import { formatMoney, formatQty, unitLabel } from "@/lib/format";
import { useSalesMutation, useStockLoss } from "@/lib/queries";

const NOISE = 0.25; // gaps under a quarter of a counted unit are rounding, not losses

/** Stock loss between the last two stock-takes: expected (previous count + deliveries − sales)
 *  against what was counted, the biggest losses by value first. */
export function StockLoss() {
  const loss = useStockLoss();
  const sales = useSalesMutation();
  const rows = loss.data ?? [];
  if (!rows.length) return null; // needs two stock-takes of the same products

  const hasSales = rows.some((r) => r.sold > 0);
  const simulated = rows.some((r) => r.simulated);
  const losses = rows.filter((r) => r.gap < -NOISE).sort((a, b) => (a.gap_value ?? a.gap) - (b.gap_value ?? b.gap));
  const total = losses.reduce((sum, r) => sum + Math.max(0, -(r.gap_value ?? 0)), 0);

  if (!hasSales) {
    return (
      <Section title="Stock loss">
        <div className="p-4">
          <p className="text-[15px]">To see what went missing between stock-takes, Countess needs what was sold.</p>
          <p className="mt-1 text-[13px] text-muted-foreground">Import a till export in Settings, or generate simulated sales for the demo.</p>
          <Button
            size="touch"
            variant="outline"
            className="mt-3"
            disabled={sales.isPending}
            onClick={() =>
              sales.mutate(
                { kind: "simulate" },
                {
                  onSuccess: (r) => toast.success(`Simulated ${r.rows} days of till sales`),
                  onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't generate sales"),
                },
              )
            }
          >
            {sales.isPending && <Loader2 className="animate-spin" />} Generate simulated sales
          </Button>
        </div>
      </Section>
    );
  }

  return (
    <Section
      title={
        <span className="flex items-center justify-between">
          <span>Stock loss</span>
          {simulated && <Pill tone="warn">Simulated sales</Pill>}
        </span>
      }
      footer="Expected = previous stock-take + deliveries − sales. Biggest losses by value first."
    >
      <div className="border-b border-border p-4">
        <div className={total > 0 ? "display text-[34px] text-short tabular" : "display text-[34px] text-ok"}>
          {total > 0 ? (
            <>
              <AnimatedNumber value={total} format={(n) => formatMoney(n)} /> <em>unaccounted</em>
            </>
          ) : (
            <>
              Nothing <em>missing</em>
            </>
          )}
        </div>
        <div className="label-mono mt-2 text-muted-foreground">
          {fmtDay(rows[0].previous_at)} → {fmtDay(rows[0].counted_at)}
        </div>
      </div>
      {losses.slice(0, 6).map((r) => (
        <div key={r.product_id} className="flex min-h-[64px] items-center gap-3 border-b border-border px-4 py-2.5 last:border-0">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[16px] font-medium tracking-[-0.01em]">{r.name}</div>
            <div className="text-[13px] text-muted-foreground tabular">
              Expected {formatQty(round1(r.expected))} · counted {formatQty(r.counted)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[20px] leading-none font-semibold tracking-[-0.03em] text-short tabular">
              {r.gap_value !== null ? `−${formatMoney(-r.gap_value)}` : `−${formatQty(round1(-r.gap))}`}
            </div>
            <div className="mt-1 text-[13px] text-muted-foreground tabular">
              {formatQty(round1(-r.gap))} {unitLabel(r.pack_type, round1(-r.gap))}
            </div>
          </div>
        </div>
      ))}
      {losses.length === 0 && <p className="px-4 py-4 text-[15px] text-muted-foreground">Every product is where it should be.</p>}
    </Section>
  );
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const fmtDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
