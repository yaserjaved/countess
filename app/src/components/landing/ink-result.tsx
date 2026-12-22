import { AnimatedNumber } from "@/components/motion/animated-number";
import { Reveal } from "@/components/landing/reveal";
import { Pill } from "@/components/ui/status";

const SAMPLE = [
  { name: "Indian Tonic 0.2 l", invoiced: 6, counted: 5, value: "−€26.40", tone: "short" as const, label: "Short" },
  { name: "Still Water 0.75 l", invoiced: 2, counted: 0, value: "−€19.60", tone: "short" as const, label: "Short" },
  { name: "Whole Milk 1 l", invoiced: 12, counted: 14, value: "+€2.58", tone: "warn" as const, label: "Over" },
  { name: "Cola Zero 0.33 l", invoiced: 4, counted: 4, value: null, tone: "ok" as const, label: "Matches" },
];

/** The ink panel: a real result, drawn with the app's own pieces. */
export function InkResult() {
  return (
        <Reveal className="mx-2 max-w-5xl sm:mx-auto">
          <section aria-label="Example delivery check">
            <div className="panel-ink relative overflow-hidden rounded-[32px] px-5 py-10 sm:px-12 sm:py-14">
              <div
                aria-hidden
                className="drift-a pointer-events-none absolute -top-40 -right-40 size-[420px] rounded-full bg-[radial-gradient(closest-side,oklch(1_0_0/0.12),transparent)]"
              />
              <div className="relative grid gap-10 sm:grid-cols-2 sm:items-end">
                <h2 className="display text-[40px] sm:text-[52px]">
                  Before the driver <em>leaves.</em>
                </h2>
                <div className="grid grid-cols-3 gap-4">
                  {(
                    [
                      [46, "€", "", "Caught"],
                      [4, "", "", "Photos"],
                      [30, "", "s", "To count"],
                    ] as const
                  ).map(([v, pre, post, l]) => (
                    <div key={l}>
                      <div className="display text-[34px] tabular">
                        {pre}
                        <AnimatedNumber value={v} />
                        {post}
                      </div>
                      <div className="label-mono mt-2 text-muted-foreground">{l}</div>
                    </div>
                  ))}
                </div>
              </div>
  
              <div className="relative mt-10 overflow-hidden rounded-[24px] border border-border bg-white/[0.04]">
                <div className="flex items-center justify-between border-b border-border px-5 py-4 text-muted-foreground">
                  <span className="label-mono">Getränke Müller</span>
                  <span className="label-mono">07:42</span>
                </div>
                <div className="px-5 pt-5 pb-4">
                  <div className="display text-[40px] text-short tabular">
                    €46.00 <em>short</em>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Pill tone="short">2 short</Pill>
                    <Pill tone="warn">1 over</Pill>
                    <Pill tone="ok">1 correct</Pill>
                  </div>
                </div>
                <ul>
                  {SAMPLE.map((r, i) => (
                    <li key={r.name}>
                      <Reveal delay={0.1 + i * 0.08} className="flex items-center gap-3 border-t border-border px-5 py-3.5">
                        <span
                          aria-hidden
                          className={`h-9 w-1 shrink-0 rounded-full ${r.tone === "short" ? "bg-short" : r.tone === "warn" ? "bg-warn" : "bg-ok"}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[15px] font-medium">{r.name}</div>
                          <div className="text-[13px] text-muted-foreground tabular">
                            Invoiced {r.invoiced} · counted {r.counted}
                            {r.value && <span className={r.tone === "short" ? "ml-2 text-short" : "ml-2 text-warn"}>{r.value}</span>}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-[24px] leading-none font-semibold tracking-[-0.03em] tabular">{r.counted}</span>
                          <Pill tone={r.tone}>{r.label}</Pill>
                        </div>
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </Reveal>
  );
}
