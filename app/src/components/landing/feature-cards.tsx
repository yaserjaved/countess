"use client";

import { ArrowDownRight, ArrowUpRight, Camera, Check, CloudUpload, FileText, Paperclip } from "lucide-react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Plays `steps` states in a loop while the tile is on screen. */
function useLoop(steps: number, ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const t = setInterval(() => setStep((s) => (s + 1) % steps), ms);
    return () => clearInterval(t);
  }, [inView, steps, ms]);
  return [ref, step, inView] as const;
}

/** A bento tile: live demo on top, the advantage underneath. A soft light follows the mouse. */
function Tile({ children, title, body, className, tileRef, eyebrow }: { children: ReactNode; title: ReactNode; body: string; className?: string; tileRef?: React.Ref<HTMLDivElement>; eyebrow: string }) {
  return (
    <motion.div
      ref={tileRef}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className={cn(
        "group liquid relative flex flex-col overflow-hidden rounded-[28px] p-5 sm:p-6",
        "before:pointer-events-none before:absolute before:inset-0 before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100",
        "before:bg-[radial-gradient(320px_circle_at_var(--mx)_var(--my),oklch(0.5_0_0/0.08),transparent_70%)]",
        className,
      )}
    >
      <div className="relative flex min-h-[170px] flex-1 flex-col justify-center" aria-hidden>
        {children}
      </div>
      <div className="relative mt-5">
        <div className="label-mono text-muted-foreground">{eyebrow}</div>
        <h3 className="mt-1.5 text-[22px] leading-tight tracking-[-0.02em]">{title}</h3>
        <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </motion.div>
  );
}

// ---- Claims -------------------------------------------------------------------------------------

const CLAIM_LINES = [
  ["Rhön Naturell 12 × 1 l", "2 crates short", "€12.98"],
  ["Champagne Brut 0.75 l", "1 bottle short", "€38.40"],
  ["Indian Tonic 0.2 l", "4 bottles short", "€7.60"],
];

function ClaimTile() {
  const [ref, step] = useLoop(6, 900); // 0..3 lines appear · 4 total · 5 sent
  return (
    <Tile
      tileRef={ref}
      eyebrow="Get your money back"
      title={<>Claims that <em className="italic">write themselves</em></>}
      body="Short items, damage and overcharges become one clear email to the supplier, with the photos as proof. Sent before the van has turned the corner."
      className="sm:col-span-2"
    >
      <div className="rounded-[20px] border border-border bg-background p-4 shadow-[0_18px_40px_-28px_rgb(0_0_0/0.4)]">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">BC</span>
            <span className="truncate text-[14px]">orders@brunnen.de</span>
          </div>
          <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted-foreground">
            <Paperclip className="size-3.5" /> 3
          </span>
        </div>
        <div className="mt-3 text-[15px] font-semibold tracking-[-0.01em]">Delivery 30 Nov – 3 items short – €58.98</div>
        <ul className="mt-3 space-y-1.5">
          {CLAIM_LINES.map(([name, what, value], i) => (
            <motion.li
              key={name}
              animate={{ opacity: step > i ? 1 : 0.15, x: step > i ? 0 : -6 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
              className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2 text-[13px]"
            >
              <span className="size-1.5 shrink-0 rounded-full bg-short" />
              <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
              <span className="hidden text-muted-foreground sm:inline">{what}</span>
              <span className="font-semibold text-short tabular">{value}</span>
            </motion.li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between">
          <span className="label-mono text-muted-foreground">Checked by Countess</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={step >= 5 ? "sent" : "send"}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 26 }}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-medium tracking-[0.02em] uppercase",
                step >= 5 ? "bg-ok/15 text-ok" : "bg-primary text-primary-foreground",
              )}
            >
              {step >= 5 ? (
                <>
                  <Check className="size-3.5" strokeWidth={3} /> Sent
                </>
              ) : (
                "Send claim"
              )}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
    </Tile>
  );
}

// ---- Offline ------------------------------------------------------------------------------------

/** Small pictures of what was photographed: a crate from above, bottles on a shelf, an invoice. */
function Thumb({ kind }: { kind: 0 | 1 | 2 }) {
  if (kind === 0)
    return (
      <svg viewBox="0 0 60 60" className="size-full">
        <rect width="60" height="60" className="fill-muted" />
        {[0, 1].map((r) =>
          [0, 1].map((c) => (
            <g key={`${r}${c}`}>
              <rect x={6 + c * 25} y={6 + r * 25} width="23" height="23" rx="4" fill="#1b1b1b" />
              {[0, 1, 2, 3].map((b) => (
                <circle key={b} cx={12 + c * 25 + (b % 2) * 11} cy={12 + r * 25 + Math.floor(b / 2) * 11} r="3.4" fill="#cfcfcf" />
              ))}
            </g>
          )),
        )}
      </svg>
    );
  if (kind === 1)
    return (
      <svg viewBox="0 0 60 60" className="size-full">
        <rect width="60" height="60" className="fill-muted" />
        <rect x="4" y="48" width="52" height="4" rx="1" fill="#1b1b1b" />
        {[8, 20, 32, 44].map((x, i) => (
          <path key={x} d={`M${x},48 L${x},${26 + (i % 2) * 4} q0,-6 3,-9 L${x + 3},${8 + (i % 2) * 6} L${x + 5},${8 + (i % 2) * 6} L${x + 5},${17 + (i % 2) * 4} q3,3 3,9 L${x + 8},48 Z`} fill="#1b1b1b" />
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 60 60" className="size-full">
      <rect width="60" height="60" className="fill-muted" />
      <rect x="12" y="7" width="36" height="46" rx="2" fill="#fbfaf7" stroke="#0001" />
      {[16, 23, 30, 37].map((y) => (
        <rect key={y} x="17" y={y} width={y === 16 ? 14 : 26} height="2.4" rx="1" fill="#141414" opacity={y === 16 ? 0.9 : 0.35} />
      ))}
      <rect x="31" y="44" width="12" height="3" rx="1" fill="#141414" />
    </svg>
  );
}

function OfflineTile() {
  // 0 no signal, waiting · 1..3 a bar at a time · 4 uploading · 5 sent
  const [ref, step] = useLoop(7, 850);
  const bars = Math.min(4, Math.max(0, step - 0));
  const uploading = step >= 4;
  const sent = step >= 6;
  return (
    <Tile
      tileRef={ref}
      eyebrow="Works in the cellar"
      title={<>No signal? <em className="italic">Keep counting.</em></>}
      body="Photos wait safely on the phone and send themselves the moment you're back upstairs. Nothing to retry, nothing lost."
    >
      <div className="rounded-[20px] border border-border bg-background p-3.5">
        <div className="flex items-center justify-between">
          <span className="label-mono text-muted-foreground">{bars === 0 ? "No service" : uploading ? "Back online" : "Searching…"}</span>
          <span className="flex items-end gap-[3px]" aria-hidden>
            {[0, 1, 2, 3].map((b) => (
              <span key={b} className={cn("w-[4px] rounded-[1px] transition-colors duration-300", b < bars ? "bg-foreground" : "bg-foreground/15")} style={{ height: 5 + b * 3 }} />
            ))}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {([0, 1, 2] as const).map((k) => {
            const done = sent || (uploading && step - 4 > k * 0.6);
            return (
              <motion.div
                key={k}
                className="relative aspect-square overflow-hidden rounded-xl"
                animate={{ y: uploading && !done ? -3 : 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 20, delay: k * 0.08 }}
              >
                <Thumb kind={k} />
                <span className="absolute inset-0 grid place-items-center">
                  {done ? (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }} className="grid size-7 place-items-center rounded-full bg-ok text-white shadow">
                      <Check className="size-4" strokeWidth={3} />
                    </motion.span>
                  ) : uploading ? (
                    <svg viewBox="0 0 28 28" className="size-7 -rotate-90 drop-shadow">
                      <circle cx="14" cy="14" r="11" fill="white" fillOpacity="0.85" />
                      <motion.circle cx="14" cy="14" r="9" fill="none" stroke="#141414" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: k * 0.25 }} />
                    </svg>
                  ) : (
                    <span className="grid size-7 place-items-center rounded-full bg-white/85 text-[#141414] shadow">
                      <CloudUpload className="size-3.5" />
                    </span>
                  )}
                </span>
              </motion.div>
            );
          })}
        </div>
        <div className={cn("mt-3 flex h-8 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-colors duration-300", sent ? "bg-ok/15 text-ok" : "bg-muted text-muted-foreground")}>
          {sent ? (
            <>
              <Check className="size-3.5" strokeWidth={3} /> 3 photos sent
            </>
          ) : uploading ? (
            "Sending…"
          ) : (
            <>
              <Camera className="size-3.5" /> 3 photos safe on this phone
            </>
          )}
        </div>
      </div>
    </Tile>
  );
}

// ---- Prices -------------------------------------------------------------------------------------

function PriceTile() {
  const [ref, step] = useLoop(2, 2400);
  const up = step === 1;
  return (
    <Tile
      tileRef={ref}
      eyebrow="Pay what you agreed"
      title={<>Never pay <em className="italic">above contract</em></>}
      body="Every invoice line is held against the agreed price. If it creeps up, you see the extra in euros and it goes in the claim."
    >
      <div className="rounded-[20px] border border-border bg-background p-4">
        <div className="flex items-center justify-between">
          <span className="label-mono text-muted-foreground">{up ? "Invoice RE-1204" : "Invoice RE-1187"}</span>
          <span className="label-mono text-muted-foreground">Agreed €6.49</span>
        </div>
        <div className="mt-1 text-[15px] font-medium">Rhön Naturell · per crate</div>
        <div className="relative mt-1 h-[54px] overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.span
              key={step}
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "-100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={cn("display absolute inset-x-0 top-0 text-[48px] tabular", up ? "text-short" : "text-foreground")}
            >
              {up ? "€6.99" : "€6.49"}
            </motion.span>
          </AnimatePresence>
        </div>
        <span className={cn("label-mono mt-2 inline-flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors", up ? "bg-short/12 text-short" : "bg-ok/12 text-ok")}>
          {up ? "+8% · €10.00 extra" : (
            <>
              <Check className="size-3.5" strokeWidth={3} /> Matches
            </>
          )}
        </span>
      </div>
    </Tile>
  );
}

// ---- Damage -------------------------------------------------------------------------------------

function DamageTile() {
  return (
    <Tile
      eyebrow="Don't pay for breakage"
      title={<>Damage, <em className="italic">with proof</em></>}
      body="Broken, dented or leaking items are outlined on the photo and kept off what you accept, with the picture attached."
    >
      <div className="relative mx-auto aspect-[4/3] w-full max-w-[280px] overflow-hidden rounded-[20px] bg-muted">
        <svg viewBox="0 0 160 120" className="size-full">
          <rect x="22" y="14" width="116" height="92" rx="10" fill="#1b1b1b" />
          <rect x="26" y="18" width="108" height="84" rx="8" fill="none" stroke="white" strokeOpacity="0.12" />
          {Array.from({ length: 12 }, (_, i) => {
            const cx = 40 + (i % 4) * 27;
            const cy = 36 + Math.floor(i / 4) * 26;
            const broken = i === 6;
            return broken ? (
              <g key={i}>
                <circle cx={cx} cy={cy} r="9" fill="#3a3a3a" />
                <path d={`M${cx - 7},${cy - 3} l5,2 l-2,5 l6,-1 l2,5 M${cx + 2},${cy - 8} l-1,6 l6,1`} stroke="#d9d9d9" strokeWidth="1.2" fill="none" />
              </g>
            ) : (
              <circle key={i} cx={cx} cy={cy} r="9" fill="#cfcfcf" />
            );
          })}
        </svg>
        <motion.span
          className="absolute rounded-full border-[3px] border-short"
          style={{ left: "35.5%", top: "41%", width: "19%", height: "25%" }}
          initial={{ scale: 1.6, opacity: 0 }}
          whileInView={{ scale: [1.6, 1, 1.08, 1], opacity: 1 }}
          viewport={{ once: false, amount: 0.6 }}
          transition={{ duration: 0.9, delay: 0.3 }}
        />
        <motion.span
          className="label-mono absolute right-3 bottom-3 rounded-full bg-short px-2.5 py-1 text-[11px] text-white"
          initial={{ opacity: 0, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.6 }}
          transition={{ delay: 0.9 }}
        >
          1 broken · not accepted
        </motion.span>
      </div>
    </Tile>
  );
}

// ---- Use first ----------------------------------------------------------------------------------

const EXPIRY = [
  { name: "Alpenhof Milk 1 l", when: "Tomorrow", tone: "bg-short/12 text-short", left: 0.12 },
  { name: "Alpenhof Cream 0.5 l", when: "In 2 days", tone: "bg-warn/15 text-warn", left: 0.3 },
  { name: "Alpenhof Yoghurt", when: "In 6 days", tone: "bg-muted text-muted-foreground", left: 0.8 },
];

function ExpiryTile() {
  return (
    <Tile eyebrow="Waste less" title={<>Oldest stock, <em className="italic">first</em></>} body="Best-before dates are read from the label, so the team always knows what to use up today.">
      <ul className="space-y-2">
        {EXPIRY.map((e, i) => (
          <motion.li
            key={e.name}
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 + i * 0.12, type: "spring", stiffness: 300, damping: 28 }}
            className="rounded-2xl border border-border bg-background px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[15px] font-medium">{e.name}</span>
              <span className={cn("label-mono shrink-0 rounded-full px-2 py-0.5", e.tone)}>{e.when}</span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-foreground/70"
                initial={{ width: "100%" }}
                whileInView={{ width: `${e.left * 100}%` }}
                viewport={{ once: true }}
                transition={{ delay: 0.4 + i * 0.12, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </motion.li>
        ))}
      </ul>
    </Tile>
  );
}

// ---- Reorder ------------------------------------------------------------------------------------

// Bottles of tonic used per day over two weeks, then the forecast.
const USED = [14, 9, 10, 12, 18, 26, 22, 15, 10, 11, 13, 19, 27, 24];
const FORECAST = [16, 11, 11, 13, 20, 27];

function ReorderTile() {
  const all = [...USED, ...FORECAST];
  const max = 30;
  const W = 520;
  const H = 150;
  const x = (i: number) => (i / (all.length - 1)) * W;
  const y = (v: number) => H - (v / max) * (H - 16) - 4;
  const line = (vals: number[], from: number) => vals.map((v, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const pastPath = line(USED, 0);
  const futurePath = line([USED[USED.length - 1], ...FORECAST], USED.length - 1);
  const orderAt = USED.length + 2;
  return (
    <Tile
      eyebrow="Never run dry"
      title={<>Order <em className="italic">before</em> you run out</>}
      body="Countess learns how fast each product goes, week by week, and tells you what to order and when: in whole cases, ready to send."
      className="sm:col-span-2"
    >
      <div className="rounded-[20px] border border-border bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[15px] font-medium">Indian Tonic 0.2 l · bottles a day</span>
          <span className="label-mono flex items-center gap-3 text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-foreground" /> Used</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-foreground/60" /> Forecast</span>
          </span>
        </div>
        <div className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" preserveAspectRatio="none">
            {[0.25, 0.5, 0.75].map((g) => (
              <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} className="stroke-border" strokeDasharray="3 5" />
            ))}
            <motion.path d={`${pastPath} L${x(USED.length - 1)},${H} L0,${H} Z`} className="fill-foreground/[0.05]" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.8 }} />
            <motion.path d={pastPath} fill="none" className="stroke-foreground" strokeWidth="2.5" strokeLinejoin="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: "easeInOut" }} />
            <motion.path d={futurePath} fill="none" className="stroke-foreground/60" strokeWidth="2.5" strokeDasharray="6 6" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 1.4, duration: 0.6 }} />
            <motion.line x1={x(orderAt)} x2={x(orderAt)} y1="6" y2={H} className="stroke-ok" strokeWidth="2" initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: 1.8, type: "spring", stiffness: 200, damping: 20 }} style={{ transformOrigin: `0 ${H}px` }} />
          </svg>
          <motion.div
            className="absolute top-0 -translate-x-1/2"
            style={{ left: `${(orderAt / (all.length - 1)) * 100}%` }}
            initial={{ opacity: 0, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 2.1 }}
          >
            <span className="label-mono -mt-3 block rounded-full bg-ok px-2.5 py-1 text-[11px] whitespace-nowrap text-white">Order Thu · 6 cases</span>
          </motion.div>
        </div>
        <div className="label-mono mt-2 flex justify-between text-muted-foreground">
          <span>2 weeks ago</span>
          <span>Today</span>
          <span>Next week</span>
        </div>
      </div>
    </Tile>
  );
}

// ---- Suppliers ----------------------------------------------------------------------------------

const SUPPLIERS = [
  { name: "Brunnen & Co.", rate: 0.12, trend: "up" as const },
  { name: "Weinhaus Keller", rate: 0.03, trend: "down" as const },
  { name: "Molkerei Alpenhof", rate: 0, trend: "down" as const },
];

function SupplierTile() {
  return (
    <Tile
      eyebrow="Know who to trust"
      title={<>Suppliers, <em className="italic">scored</em></>}
      body="Short deliveries, damage and price creep add up per supplier, so the next negotiation starts with facts."
      className="sm:col-span-2 lg:col-span-1"
    >
      <ul className="space-y-3">
        {SUPPLIERS.map((s, i) => (
          <li key={s.name}>
            <div className="flex items-center justify-between gap-2 text-[14px]">
              <span className="truncate font-medium">{s.name}</span>
              <span className={cn("flex shrink-0 items-center gap-1 tabular", s.rate > 0.05 ? "text-short" : "text-ok")}>
                {s.trend === "up" ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                {Math.round(s.rate * 100)}% short
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <motion.div
                className={cn("h-full rounded-full", s.rate > 0.05 ? "bg-short" : "bg-ok")}
                initial={{ width: 0 }}
                whileInView={{ width: `${Math.max(3, s.rate * 600)}%` }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 + i * 0.12, duration: 1, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="label-mono mt-4 flex items-center gap-1.5 text-muted-foreground">
        <FileText className="size-3.5" /> Last 12 deliveries
      </div>
    </Tile>
  );
}

export function FeatureCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <ClaimTile />
      <OfflineTile />
      <PriceTile />
      <DamageTile />
      <ExpiryTile />
      <ReorderTile />
      <SupplierTile />
    </div>
  );
}
