"use client";

import { ArrowUpRight, Check, Copy, Smartphone } from "lucide-react";
import { useInView } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

// The magnetic pull (after 21st.dev's "Weird Brief CTA"): the pill follows the pointer by this share
// of its distance from the centre; the label inside a little less, so it floats in the pill.
const PULL = [0.22, 0.32] as const;
const PULL_INNER = [0.1, 0.14] as const;
const SPRING = "cubic-bezier(.2,1.5,.4,1)"; // a little overshoot, like a card dropped on a table

/** The last word: what's waiting on your phone, a magnetic way in, and a QR code to get there. */
export function Cta({ qr, url }: { qr: string; url: string }) {
  const panel = useRef<HTMLDivElement>(null);
  const inView = useInView(panel, { amount: 0.4 });
  const [fanned, setFanned] = useState(false);
  const [copied, setCopied] = useState(false);
  const magnet = useRef<HTMLAnchorElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const spread = fanned;
  // Fan out once by itself when the panel comes into view; after that, hover or tap.
  const shown = useRef(false);
  useEffect(() => {
    if (!inView || shown.current) return;
    shown.current = true;
    const t = setTimeout(() => setFanned(true), 700);
    return () => clearTimeout(t);
  }, [inView]);

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const p = panel.current!;
    const r = p.getBoundingClientRect();
    p.style.setProperty("--sx", `${e.clientX - r.left}px`);
    p.style.setProperty("--sy", `${e.clientY - r.top}px`);
    const m = magnet.current;
    if (!m) return;
    const b = m.getBoundingClientRect();
    const dx = e.clientX - (b.left + b.width / 2);
    const dy = e.clientY - (b.top + b.height / 2);
    const near = Math.hypot(dx, dy) < 160;
    m.style.transform = near ? `translate(${(dx * PULL[0]).toFixed(1)}px, ${(dy * PULL[1]).toFixed(1)}px)` : "";
    if (label.current) label.current.style.transform = near ? `translate(${(dx * PULL_INNER[0]).toFixed(1)}px, ${(dy * PULL_INNER[1]).toFixed(1)}px)` : "";
  };
  const onLeave = () => {
    if (magnet.current) magnet.current.style.transform = "";
    if (label.current) label.current.style.transform = "";
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* no clipboard: nothing to do */
    }
  };

  return (
    <section
      ref={panel}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="panel-ink relative isolate overflow-hidden rounded-[32px] px-6 py-12 sm:px-12 sm:py-16"
    >
      {/* A light that follows the cursor, over a faint dot grid */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(oklch(1_0_0/0.09)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_at_30%_50%,black,transparent_75%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(420px_circle_at_var(--sx,30%)_var(--sy,40%),oklch(1_0_0/0.10),transparent_70%)]" />

      <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <span className="label-mono inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-ok" /> Free demo · nothing to install
          </span>
          <h2 className="display mt-6 text-[48px] sm:text-[72px]">
            Ready for the next <em>delivery?</em>
          </h2>
          <p className="mt-4 max-w-md text-[17px] leading-relaxed text-muted-foreground">
            Open it on your phone, add it to your home screen, and check the next van in under a minute. The demo needs no sign-up: point it at any shelf.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              ref={magnet}
              href="/login"
              className="sheen inline-flex h-14 items-center justify-center gap-2 rounded-full bg-white px-7 text-[14px] font-medium tracking-[0.02em] text-black uppercase transition-transform duration-300 will-change-transform active:scale-95"
              style={{ transitionTimingFunction: SPRING }}
            >
              <span ref={label} className="inline-flex items-center gap-2 transition-transform duration-300" style={{ transitionTimingFunction: SPRING }}>
                Try the demo <ArrowUpRight className="size-[18px]" />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full border border-white/20 px-6 text-[14px] text-white/85 transition-colors hover:border-white/40 active:scale-95"
            >
              {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}
              <span className="font-mono text-[13px]">{copied ? "Link copied" : url.replace(/^https?:\/\//, "")}</span>
            </button>
          </div>

          <div className="mt-8 hidden items-center gap-4 lg:flex">
            <div className="rounded-2xl bg-white p-2" aria-hidden dangerouslySetInnerHTML={{ __html: qr }} style={{ width: 96, height: 96 }} />
            <div className="text-[14px] text-muted-foreground">
              <div className="flex items-center gap-1.5 text-white">
                <Smartphone className="size-4" /> On your desk?
              </div>
              Point your iPhone camera here
              <br />
              to open Countess on it.
            </div>
          </div>
        </div>

        {/* What's waiting: three results, fanned out like cards on the pass */}
        <button
          type="button"
          aria-label="Fan out the cards"
          onClick={() => setFanned((f) => !f)}
          onPointerEnter={(e) => e.pointerType === "mouse" && setFanned(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setFanned(false)}
          className="group relative mx-auto h-[300px] w-full max-w-[360px] cursor-pointer"
        >
          <FanCard spread={spread} rest="rotate(-7deg)" out="translate(-62%, 6%) rotate(-12deg)" z={1}>
            <div className="label-mono text-black/50">Use first</div>
            <div className="mt-2 text-[17px] font-medium">Whole Milk 1 l</div>
            <span className="label-mono mt-3 inline-block rounded-full bg-[#e5484d]/12 px-2 py-0.5 text-[#c9353a]">Tomorrow</span>
          </FanCard>
          <FanCard spread={spread} rest="rotate(6deg)" out="translate(62%, 6%) rotate(11deg)" z={2}>
            <div className="label-mono text-black/50">Counted</div>
            <div className="display mt-1 text-[44px] leading-none tabular">18/20</div>
            <div className="mt-2 text-[13px] text-black/55">Rhön Naturell · 2 crates short</div>
          </FanCard>
          <FanCard spread={spread} rest="rotate(-1deg)" out="translateY(-18%) rotate(-2deg)" z={3} ink>
            <div className="flex items-center justify-between">
              <span className="label-mono text-white/55">Claim ready</span>
              <LogoMark className="size-4 text-white" />
            </div>
            <div className="display mt-2 text-[40px] leading-none text-[#ff8a8e] tabular">€58.98</div>
            <div className="mt-2 text-[13px] text-white/60">3 lines · photos attached</div>
            <div className="mt-4 flex h-10 items-center justify-center rounded-full bg-white text-[12px] font-medium tracking-[0.02em] text-black uppercase">Send claim</div>
          </FanCard>
          <span className="label-mono absolute inset-x-0 -bottom-2 text-center text-muted-foreground opacity-70">{spread ? "What's waiting on your phone" : "Tap the cards"}</span>
        </button>
      </div>
    </section>
  );
}

function FanCard({ children, spread, rest, out, z, ink }: { children: React.ReactNode; spread: boolean; rest: string; out: string; z: number; ink?: boolean }) {
  return (
    <span
      className={cn(
        // Centred with `translate`, fanned with `transform`: two properties, so they don't fight.
        "absolute top-1/2 left-1/2 block w-[200px] -translate-x-1/2 -translate-y-1/2 rounded-[22px] p-4 text-left shadow-[0_24px_48px_-20px_rgb(0_0_0/0.6)] transition-transform duration-700 sm:w-[220px]",
        ink ? "bg-[#1f1f1f] text-white ring-1 ring-white/15" : "bg-[#fbfaf7] text-[#141414]",
      )}
      style={{ zIndex: z, transform: spread ? out : rest, transitionTimingFunction: SPRING, transitionDelay: `${z * 60}ms` }}
    >
      {children}
    </span>
  );
}
