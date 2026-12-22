"use client";

import { Copy, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Stepper } from "@/components/ui/stepper";
import { capitalize, unitLabel } from "@/lib/format";
import { useSetLevel, type StockItem } from "@/lib/queries";
import { orderText, type OrderLine } from "@/lib/reorder";

/** Minimum and par level for one product. Saves a moment after the last tap. */
export function LevelSheet({
  item,
  onClose,
}: {
  item: StockItem | null;
  onClose: () => void;
}) {
  const unit = item ? unitLabel(item.product.pack_type, 2) : "";
  return (
    <Sheet
      open={!!item}
      onOpenChange={(open) => !open && onClose()}
      title={item?.product.name ?? ""}
      description={
        item &&
        `${capitalize(item.product.category)} · ${item.count ?? 0} ${unit} on the shelf`
      }
    >
      {/* Keyed per product: opening another product starts from its saved levels, while refetches
          don't reset numbers mid-edit. */}
      {item && <LevelEditor key={item.product.id} item={item} unit={unit} />}
    </Sheet>
  );
}

function LevelEditor({ item, unit }: { item: StockItem; unit: string }) {
  const setLevel = useSetLevel();
  const [min, setMin] = useState(item.level?.min_level ?? 0);
  const [par, setPar] = useState(item.level?.par_level ?? 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const productId = item.product.id;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function save(nextMin: number, nextPar: number) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () =>
        setLevel.mutate(
          { product_id: productId, min_level: nextMin, par_level: nextPar },
          { onError: () => toast.error("Couldn't save the levels") },
        ),
      400,
    );
  }

  return (
    <div className="space-y-3">
      <LevelRow label="Minimum" hint="Reorder when stock falls below this">
        <Stepper
          value={min}
          label={`minimum ${unit}`}
          onChange={(v) => {
            const nextPar = Math.max(par, v);
            setMin(v);
            setPar(nextPar);
            save(v, nextPar);
          }}
        />
      </LevelRow>
      <LevelRow label="Par level" hint="Order back up to this">
        <Stepper
          value={par}
          min={min}
          label={`par ${unit}`}
          onChange={(v) => {
            setPar(v);
            save(min, v);
          }}
        />
      </LevelRow>
    </div>
  );
}

function LevelRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[20px] border border-border bg-card p-4">
      <div>
        <div className="text-[16px] font-semibold">{label}</div>
        <div className="text-[13px] text-muted-foreground">{hint}</div>
      </div>
      {children}
    </div>
  );
}

export function OrderSheet({
  open,
  onOpenChange,
  lines,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lines: OrderLine[];
}) {
  const text = orderText(lines);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Suggested order"
      description="Everything below its minimum, topped up to par in whole cases"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="xl"
            onClick={() =>
              canShare
                ? void navigator.share({ title: "Purchase order", text }).catch(() => {})
                : (window.location.href = `mailto:?subject=${encodeURIComponent("Purchase order")}&body=${encodeURIComponent(text)}`)
            }
          >
            <Share /> Send
          </Button>
          <Button
            size="xl"
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(text);
              toast.success("Order copied");
            }}
          >
            <Copy /> Copy
          </Button>
        </div>
      }
    >
      <ul className="overflow-hidden rounded-[20px] border border-border bg-card">
        {lines.map((l) => (
          <li
            key={l.item.product.id}
            className="flex min-h-[60px] items-center gap-3 border-b border-border px-4 py-2.5 last:border-0"
          >
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 text-[16px] leading-snug font-semibold">
                {l.item.product.name}
              </div>
              <div className="text-[13px] text-muted-foreground">
                {l.item.count} on the shelf · par {l.item.level?.par_level}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[22px] leading-none font-bold tabular">
                {l.cases ?? l.quantity}
              </div>
              <div className="text-[13px] text-muted-foreground">
                {l.cases !== null
                  ? `${l.cases === 1 ? "case" : "cases"} of ${l.packSize}`
                  : unitLabel(l.item.product.pack_type, l.quantity)}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
