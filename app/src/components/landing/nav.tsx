"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

export const SECTIONS = [
  { id: "how", label: "How it works" },
  { id: "features", label: "Features" },
  { id: "why", label: "Why Countess" },
  { id: "faq", label: "FAQ" },
] as const;

const NEWS = ["Free demo, no sign-up", "Works with no signal", "Installs from Safari, no App Store", "Claim emails in one tap"];

/** The header: a slim strip of what matters, over a floating glass capsule with the sections.
 *  The strip tucks away once you scroll; the capsule follows you and marks where you are. */
export function LandingNav() {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [news, setNews] = useState(0);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 40));

  useEffect(() => {
    const t = setInterval(() => setNews((i) => (i + 1) % NEWS.length), 3200);
    return () => clearInterval(t);
  }, []);

  // Which section is on screen: the last one whose top has passed 40% of the window.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      let current: string | null = null;
      for (const { id } of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-safe">
      {/* The info strip */}
      <motion.div
        initial={false}
        animate={{ height: scrolled ? 0 : 34, opacity: scrolled ? 0 : 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 34 }}
        className="mx-auto flex max-w-5xl items-center justify-center overflow-hidden"
      >
        <div className="label-mono pointer-events-auto hidden items-center gap-5 text-[12px] text-muted-foreground md:flex">
          <span className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60" />
              <span className="relative size-2 rounded-full bg-ok" />
            </span>
            Live demo
          </span>
          {NEWS.map((t) => (
            <span key={t} className="flex items-center gap-5">
              <span className="size-1 rounded-full bg-border" />
              {t}
            </span>
          ))}
        </div>
        {/* Phone: one line at a time */}
        <div className="label-mono relative h-5 w-full overflow-hidden text-center text-[12px] text-muted-foreground md:hidden">
          <AnimatePresence initial={false}>
            <motion.span
              key={news}
              className="absolute inset-x-0 flex items-center justify-center gap-2"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <span className="size-1.5 rounded-full bg-ok" />
              {NEWS[news]}
            </motion.span>
          </AnimatePresence>
        </div>
      </motion.div>

      <motion.nav
        initial={false}
        animate={{ maxWidth: scrolled ? 920 : 1024, marginTop: scrolled ? 8 : 2 }}
        transition={{ type: "spring", stiffness: 260, damping: 32 }}
        className="liquid-solid pointer-events-auto mx-auto overflow-hidden rounded-[28px]"
      >
        <div className="flex h-14 items-center justify-between gap-2 pr-1.5 pl-4">
          <Link href="/" className="flex shrink-0 items-center gap-2 text-[17px] font-medium tracking-[-0.02em]" onClick={() => setOpen(false)}>
            <LogoMark className="size-[22px]" /> Countess
          </Link>

          <ul className="hidden items-center lg:flex">
            {SECTIONS.map((s) => (
              <li key={s.id} className="relative">
                {active === s.id && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-foreground/[0.07] dark:bg-foreground/[0.12]" transition={{ type: "spring", stiffness: 480, damping: 36 }} />
                )}
                <a
                  href={`#${s.id}`}
                  className={cn(
                    "relative flex h-10 items-center rounded-full px-3.5 text-[14px] whitespace-nowrap transition-colors",
                    active === s.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-1">
            <Link href="/login" className="hidden h-11 items-center rounded-full px-4 text-[14px] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:flex">
              Sign in
            </Link>
            <Link
              href="/login"
              className="sheen inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-5 whitespace-nowrap text-[13px] font-medium tracking-[0.02em] text-primary-foreground uppercase transition-transform active:scale-95"
            >
              Try the demo <ArrowUpRight className="hidden size-4 sm:block" />
            </Link>
            <button
              type="button"
              aria-label={open ? "Close the menu" : "Open the menu"}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="grid size-11 place-items-center rounded-full transition-colors active:bg-muted lg:hidden"
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.span key={open ? "x" : "m"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
                  {open ? <X className="size-5" /> : <Menu className="size-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Phone menu: the capsule grows into a panel */}
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="lg:hidden"
            >
              <ul className="px-2 pb-2">
                {SECTIONS.map((s, i) => (
                  <motion.li key={s.id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }}>
                    <a
                      href={`#${s.id}`}
                      onClick={() => setOpen(false)}
                      className="flex h-12 items-center justify-between rounded-2xl px-3 text-[17px] tracking-[-0.01em] active:bg-muted"
                    >
                      {s.label}
                      <span className="label-mono text-muted-foreground">0{i + 1}</span>
                    </a>
                  </motion.li>
                ))}
                <li className="mt-1 border-t border-border pt-1">
                  <Link href="/login" className="flex h-12 items-center rounded-2xl px-3 text-[17px] tracking-[-0.01em] text-muted-foreground active:bg-muted">
                    Sign in
                  </Link>
                </li>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </div>
  );
}
