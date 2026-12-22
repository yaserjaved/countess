"use client";

import { Check, FileText, Loader2, Mail, ScanLine, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollTilt } from "@/components/landing/scroll-tilt";
import { cn } from "@/lib/utils";

// A delivery of 20 crates, seen from above, with 2 missing.
const COLS = 5;
const ROWS = 4;
const INVOICED = COLS * ROWS;
const DELIVERED = INVOICED - 2;
const CW = 70;
const CH = 72;
const PERIM = 2 * (CW + CH + 8);
const crate = (i: number) => ({ x: 8 + (i % COLS) * 78, y: 8 + Math.floor(i / COLS) * 80 });

type Phase = 0 | 1 | 2 | 3; // invoice · counting · missing · claim
const PHASE_MS: Record<Phase, number> = { 0: 1900, 1: 2500, 2: 1000, 3: 4200 };
const COUNT_STEP = 2200 / DELIVERED;

const STEPS = [
  { icon: FileText, title: "Photograph the invoice", body: "Every line, quantity and price, read for you. No typing, ever." },
  { icon: ScanLine, title: "Photograph the delivery", body: "Every crate and bottle counted in seconds, even stacked and in dim light." },
  { icon: TriangleAlert, title: "See what's missing", body: "Short, over and damaged lines with their value, before the driver has left." },
  { icon: Mail, title: "Send the claim", body: "One tap writes the email to the supplier, with the photos as proof." },
] as const;

/** How it works: the phone plays a real check while the steps beside it light up in turn. Tap a
 *  step to see that moment. Runs only while it is on screen. */
export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduced ? 3 : 0);
  const [tick, setTick] = useState({ round: -1, n: 0 }); // crates outlined so far in this round
  const [round, setRound] = useState(0);
  const [held, setHeld] = useState(false); // someone picked a step: stay there a while

  useEffect(() => {
    if (!inView || reduced || held) return;
    const t = setTimeout(() => {
      setPhase((p) => ((p + 1) % 4) as Phase);
      setRound((r) => r + 1);
    }, PHASE_MS[phase]);
    return () => clearTimeout(t);
  }, [phase, inView, reduced, held]);

  // Crates are outlined one after another while counting.
  useEffect(() => {
    if (phase !== 1) return;
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setTick({ round, n: i });
      if (i >= DELIVERED) clearInterval(t);
    }, COUNT_STEP);
    return () => clearInterval(t);
  }, [phase, round]);
  const n = phase === 0 ? 0 : phase >= 2 ? DELIVERED : tick.round === round ? tick.n : 0;

  useEffect(() => {
    if (!held) return;
    const t = setTimeout(() => setHeld(false), 6000);
    return () => clearTimeout(t);
  }, [held, phase]);

  const pick = useCallback((p: Phase) => {
    setHeld(true);
    setPhase(p);
    setRound((r) => r + 1);
  }, []);

  return (
    <div ref={ref} className="grid items-center gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
      <ol className="order-2 grid gap-2 lg:order-1">
        {STEPS.map((s, i) => {
          const on = i === phase;
          const past = i < phase;
          return (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => pick(i as Phase)}
                className={cn(
                  "group relative flex w-full items-start gap-4 overflow-hidden rounded-[24px] p-4 text-left transition-colors duration-300",
                  on ? "liquid" : "hover:bg-muted/60",
                )}
              >
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full border transition-colors duration-300",
                    on ? "border-foreground bg-foreground text-background" : past ? "border-foreground/30 text-foreground" : "border-border text-muted-foreground",
                  )}
                >
                  {past ? <Check className="size-5" /> : <s.icon className="size-5" strokeWidth={1.7} />}
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  <span className="label-mono text-muted-foreground">Step 0{i + 1}</span>
                  <span className={cn("mt-1 block text-[20px] leading-tight tracking-[-0.02em] transition-opacity", on ? "opacity-100" : "opacity-60")}>{s.title}</span>
                  <span className={cn("grid transition-[grid-template-rows,opacity] duration-500", on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                    <span className="overflow-hidden">
                      <span className="mt-1 block text-[15px] text-muted-foreground">{s.body}</span>
                    </span>
                  </span>
                </span>
                {/* Progress through this step */}
                {on && !held && !reduced && (
                  <motion.span
                    key={`p${phase}`}
                    className="absolute inset-x-4 bottom-0 h-[2px] origin-left rounded-full bg-foreground/70"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: PHASE_MS[phase] / 1000, ease: "linear" }}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="order-1 flex justify-center lg:order-2">
        <ScrollTilt>
          <Phone phase={phase} n={n} />
        </ScrollTilt>
      </div>
    </div>
  );
}

function Phone({ phase, n }: { phase: Phase; n: number }) {
  const done = phase >= 2;
  return (
    <div
      className="relative w-[300px] rounded-[54px] bg-[oklch(0.145_0_0)] p-[9px] shadow-[0_40px_80px_-30px_oklch(0_0_0/0.45)] ring-1 ring-black/10 dark:ring-white/15 sm:w-[330px]"
      role="img"
      aria-label="Countess checking a delivery: invoice read, 18 of 20 crates found, 2 short, €12.98 to claim"
    >
      <div className="relative aspect-[9/19] overflow-hidden rounded-[45px] bg-background">
        <div className="absolute top-2.5 left-1/2 z-20 h-[26px] w-[88px] -translate-x-1/2 rounded-full bg-black" />
        <div className="flex h-11 items-end justify-between px-7 pb-1 text-[13px] font-semibold tabular">
          <span>7:42</span>
          <span className="h-2.5 w-4 rounded-[3px] border border-foreground/70 p-[1px]">
            <span className="block h-full w-2/3 rounded-[1px] bg-foreground" />
          </span>
        </div>
        <div className="flex h-10 items-center justify-center border-b border-border text-[15px] font-medium tracking-[-0.01em]">Delivery check</div>

        {/* The photo: the invoice first, then the crates from above */}
        <div className="relative mx-3 mt-3 aspect-[400/328] overflow-hidden rounded-[18px] bg-muted">
          <AnimatePresence initial={false}>
            {phase === 0 ? (
              <motion.div key="invoice" className="absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                <Invoice />
              </motion.div>
            ) : (
              <motion.div key="crates" className="absolute inset-0" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }}>
                <Crates n={n} missing={done} />
              </motion.div>
            )}
          </AnimatePresence>
          {/* A camera flash between the two photos */}
          <AnimatePresence>
            {phase === 1 && n === 0 && (
              <motion.div key="flash" className="absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />
            )}
          </AnimatePresence>
          {(phase === 0 || phase === 1) && (
            <div aria-hidden className="absolute inset-x-0 h-16 animate-[scan_1.6s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-foreground/10 to-transparent" />
          )}
          {phase >= 1 && (
            <span className="liquid absolute right-3 bottom-3 rounded-full px-2.5 py-1 text-[13px] font-semibold tabular">{n} outlined</span>
          )}
        </div>

        {/* The invoice line it's matched against */}
        <div className="mx-3 mt-3 flex items-center gap-3 rounded-[18px] border border-border bg-card px-3.5 py-3">
          <span className={cn("h-9 w-1 shrink-0 rounded-full transition-colors duration-300", done ? "bg-short" : "bg-border")} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium">Rhön Naturell 1 l</div>
            <div className="truncate text-[13px] text-muted-foreground tabular">
              Invoiced {INVOICED} · counted {phase === 0 ? "–" : n}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[24px] leading-none font-semibold tracking-[-0.03em] tabular">{phase === 0 ? "–" : n}</span>
            {done && <span className="label-mono animate-in zoom-in-50 fade-in rounded-full bg-short/12 px-2 py-0.5 text-short duration-300">Short</span>}
          </div>
        </div>

        <ol className="mx-3 mt-3 space-y-2.5 px-1">
          {(
            [
              [phase === 0 ? "Reading the invoice" : "Invoice read · 1 line", phase > 0, phase === 0],
              [phase >= 2 ? "Counted every crate" : `Counting every crate · ${n} of ${INVOICED}`, phase >= 2, phase === 1],
              ["Checked against the invoice", phase === 3, phase === 2],
            ] as const
          ).map(([label, ok, busy], i) => (
            <li key={i} className="flex items-center gap-2.5 text-[13px]">
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-300", ok ? "bg-ok text-black" : busy ? "bg-foreground/10" : "bg-muted")}>
                {ok ? <Check className="size-3" strokeWidth={3} /> : busy ? <Loader2 className="size-3 animate-spin" /> : null}
              </span>
              <span className={cn("tabular", !ok && !busy && "text-muted-foreground")}>{label}</span>
            </li>
          ))}
        </ol>

        <AnimatePresence>
          {phase === 3 && (
            <motion.div
              initial={{ y: "110%" }}
              animate={{ y: 0 }}
              exit={{ y: "110%", transition: { duration: 0.3 } }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className="panel-ink absolute inset-x-2 bottom-2 rounded-[38px] px-5 pt-5 pb-4"
            >
              <div className="label-mono text-muted-foreground">Brunnen &amp; Co.</div>
              <div className="display mt-2 text-[34px] text-short tabular">
                €12.98 <em>short</em>
              </div>
              <div className="mt-1 text-[13px] text-muted-foreground">2 crates missing · photo evidence attached</div>
              <div className="sheen mt-4 flex h-12 items-center justify-center rounded-full bg-white text-[13px] font-medium tracking-[0.02em] text-black uppercase">
                Draft claim email
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** The supplier's invoice, being read line by line. */
function Invoice() {
  const lines = [
    ["Rhön Naturell 12 × 1 l", "20", "€129.80"],
    ["Pfand Kasten", "20", "€66.00"],
    ["Lieferung", "1", "€0.00"],
  ];
  return (
    <div className="w-[78%] -rotate-2 rounded-[6px] bg-[#fbfaf7] p-3 text-[#141414] shadow-[0_10px_24px_-10px_rgb(0_0_0/0.35)]">
      <div className="flex items-start justify-between">
        <div className="text-[9px] font-semibold">Brunnen &amp; Co.</div>
        <div className="font-mono text-[7px] opacity-60">RE-2026-1187</div>
      </div>
      <div className="mt-2 h-px bg-black/10" />
      {lines.map(([name, qty, price], i) => (
        <motion.div
          key={name}
          className="flex items-center gap-1 py-1 text-[8px]"
          initial={{ backgroundColor: "rgba(34,165,91,0)" }}
          animate={{ backgroundColor: ["rgba(34,165,91,0)", "rgba(34,165,91,0.16)", "rgba(34,165,91,0)"] }}
          transition={{ delay: 0.3 + i * 0.4, duration: 0.6 }}
        >
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.45 + i * 0.4, type: "spring", stiffness: 500, damping: 20 }} className="grid size-2.5 place-items-center rounded-full bg-[#22a55b] text-white">
            <Check className="size-2" strokeWidth={4} />
          </motion.span>
          <span className="flex-1 truncate">{name}</span>
          <span className="w-4 text-right font-mono">{qty}</span>
          <span className="w-10 text-right font-mono">{price}</span>
        </motion.div>
      ))}
      <div className="mt-1 h-px bg-black/10" />
      <div className="mt-1 flex justify-between text-[8px] font-semibold">
        <span>Total</span>
        <span className="font-mono">€195.80</span>
      </div>
    </div>
  );
}

/** The crates from above: dark plastic with bottle caps showing; each one outlined as it's counted. */
function Crates({ n, missing }: { n: number; missing: boolean }) {
  return (
    <svg viewBox="0 0 400 328" className="block size-full">
      <defs>
        <radialGradient id="pd-cap" cx="0.35" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#c9c9c9" />
          <stop offset="1" stopColor="#7c7c7c" />
        </radialGradient>
      </defs>
      {Array.from({ length: INVOICED }, (_, i) => {
        const { x, y } = crate(i);
        if (i >= DELIVERED) {
          return (
            <g key={i} className={cn("transition-opacity duration-500", missing ? "opacity-100" : "opacity-0")}>
              <rect x={x} y={y} width={CW} height={CH} rx={9} fill="none" className="stroke-short" strokeWidth={3} strokeDasharray="8 7" />
              <text x={x + CW / 2} y={y + CH / 2 + 5} textAnchor="middle" className="fill-short" fontSize="15" fontWeight="600">
                ?
              </text>
            </g>
          );
        }
        const on = i < n;
        return (
          <g key={i}>
            <rect x={x} y={y} width={CW} height={CH} rx={9} fill="#1b1b1b" />
            <rect x={x + 3} y={y + 3} width={CW - 6} height={CH - 6} rx={7} fill="none" stroke="white" strokeOpacity="0.12" />
            {Array.from({ length: 6 }, (_, b) => (
              <circle key={b} cx={x + 15 + (b % 3) * 20} cy={y + 22 + Math.floor(b / 3) * 28} r={7.5} fill="url(#pd-cap)" />
            ))}
            <rect
              x={x - 3}
              y={y - 3}
              width={CW + 6}
              height={CH + 6}
              rx={12}
              fill="none"
              className="stroke-ok"
              strokeWidth={3.5}
              strokeDasharray={PERIM}
              style={{ strokeDashoffset: on ? 0 : PERIM, transition: "stroke-dashoffset 0.35s ease-out" }}
            />
          </g>
        );
      })}
    </svg>
  );
}
