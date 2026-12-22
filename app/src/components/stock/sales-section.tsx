"use client";

import { Loader2 } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { Section } from "@/components/shell/screen";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/status";
import { ApiError } from "@/lib/api";

import { useSalesInfo, useSalesMutation } from "@/lib/queries";

/** Sales from the till, for stock-loss checks: import a till export (CSV), or simulate six months. */
export function SalesSection() {
  const info = useSalesInfo();
  const sales = useSalesMutation();
  const fileRef = useRef<HTMLInputElement>(null);
  const data = info.data;
  const simulated = !!data && data.simulatedRows > 0;

  const run = (v: Parameters<typeof sales.mutate>[0]) =>
    sales.mutate(v, {
      onSuccess: (r) =>
        toast.success(
          r.simulated
            ? `Simulated ${r.rows} sales rows for ${r.products} products`
            : `Imported ${r.rows} rows${r.unknown.length ? ` · ${r.unknown.length} items not recognised` : ""}`,
        ),
      onError: (e) => toast.error(e instanceof ApiError ? e.message : "That didn't work"),
    });

  return (
    <Section
      title={
        <span className="flex items-center justify-between">
          <span>Sales</span>
          {simulated && <Pill tone="warn">Simulated</Pill>}
        </span>
      }
      footer="Sales are used for stock-loss checks. The demo's sales are simulated: six months of till data with a realistic weekly pattern."
    >
      <div className="flex min-h-[52px] items-center px-4 py-3 text-[16px]">
        {info.isPending ? (
          <span className="text-muted-foreground">…</span>
        ) : data && data.rows > 0 ? (
          <span>
            {data.rows.toLocaleString("en-GB")} rows
            {data.start && data.end && (
              <span className="text-muted-foreground">
                {" "}
                · {shortRange(data.start, data.end)}
              </span>
            )}
          </span>
        ) : (
          <span className="text-muted-foreground">No sales yet</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
        <Button size="touch" variant="outline" disabled={sales.isPending} onClick={() => run({ kind: "simulate" })}>
          {sales.isPending && <Loader2 className="animate-spin" />} Simulate
        </Button>
        <Button size="touch" variant="secondary" disabled={sales.isPending} onClick={() => fileRef.current?.click()}>
          Import CSV
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            run({ kind: "import", csv: await file.text() });
          }}
        />
      </div>
    </Section>
  );
}

/** "31 May – 28 Nov 2026" */
function shortRange(start: string, end: string) {
  const f = (iso: string, year: boolean) =>
    new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) }).format(new Date(iso));
  return `${f(start, start.slice(0, 4) !== end.slice(0, 4))} – ${f(end, true)}`;
}
