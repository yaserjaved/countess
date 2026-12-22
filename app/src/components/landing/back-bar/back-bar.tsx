"use client";

import { RotateCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ART_SIZE, Art, BackBarDefs } from "./art";
import { CLAIM_TOTAL, SHELF, type ShelfItem, type Tone } from "./items";

/** The back bar: one delivery standing on a shelf, counted in front of you.
 *  A light sweeps the shelf and every product gets a neck tag with its count. Brush along the shelf
 *  and the bottles rock; drag one and it nudges its neighbours; tap one to lift it and see its line.
 *  (After the "product rail" pattern on 21st.dev: spring physics, hang tags, autoplay, lift to inspect.) */

const PAD = 18; // units of air at each end of the shelf
const GAP = 16; // units between products
const TOP = 46; // px above the tallest product: room to lift and for the scan label
const SHELF_H = 14;
const SCAN_MS = 2400;
const CYCLE_MS = 2600;

const TONE_BG: Record<Tone, string> = { ok: "bg-ok", warn: "bg-warn", short: "bg-short" };
const TONE_TEXT: Record<Tone, string> = { ok: "text-ok", warn: "text-warn", short: "text-short" };
const euro = (v: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(v);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Sim = {
  x: number[]; vx: number[]; // slide along the shelf (px from home)
  th: number[]; vth: number[]; // rock (deg), pivoting on the base
  y: number[]; vy: number[]; // hop and lift (px)
  tg: number[]; vtg: number[]; // neck tag swing (deg)
  ty: number[]; // lift target
  drag: number; grab: number; free: number; last: number; raf: number;
};

const blank = (n: number): Sim => ({
  x: Array(n).fill(0), vx: Array(n).fill(0), th: Array(n).fill(0), vth: Array(n).fill(0),
  y: Array(n).fill(0), vy: Array(n).fill(0), tg: Array(n).fill(0), vtg: Array(n).fill(0), ty: Array(n).fill(0),
  drag: -1, grab: 0, free: 0, last: 0, raf: 0,
}); // prettier-ignore

export function BackBar({ items = SHELF, compact = false, className }: { items?: ShelfItem[]; compact?: boolean; className?: string }) {
  const n = items.length;
  const stage = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLButtonElement | null)[]>([]);
  const bodies = useRef<(HTMLSpanElement | null)[]>([]);
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const shadows = useRef<(HTMLSpanElement | null)[]>([]);
  const sim = useRef<Sim>(blank(n));
  const [width, setWidth] = useState(0);
  const [counted, setCounted] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);
  const pointer = useRef({ id: -1, down: -1, x: 0, y: 0, moved: false, lastX: 0, lastT: 0, v: 0, hover: -1, kind: "" });

  // ---- layout: the shelf scales to fit, products keep their proportions. On a phone the products
  // stand on two shelves, so each one is twice the size it would be on one.
  const layout = useMemo(() => {
    const twoRows = !compact && width > 0 && width < 640;
    const split = twoRows ? Math.ceil(n / 2) : n;
    const groups = twoRows ? [items.slice(0, split), items.slice(split)] : [items];
    const units = (g: ShelfItem[]) => g.reduce((s, it) => s + ART_SIZE[it.kind].w, 0) + GAP * (g.length - 1) + PAD * 2;
    const widest = Math.max(...groups.map(units));
    const scale = width ? clamp(width / widest, 0.3, compact ? 0.78 : twoRows ? 1 : 1.02) : 1;
    const boxes: { left: number; w: number; h: number; cx: number; base: number; row: number }[] = [];
    const rows: { left: number; width: number; base: number }[] = [];
    let top = TOP;
    groups.forEach((g, r) => {
      const total = units(g) * scale;
      const left = (width - total) / 2;
      const maxH = Math.max(...g.map((it) => ART_SIZE[it.kind].h)) * scale;
      const base = top + maxH;
      let x = left + PAD * scale;
      for (const it of g) {
        const { w, h } = ART_SIZE[it.kind];
        boxes.push({ left: x, w: w * scale, h: h * scale, cx: x + (w * scale) / 2, base, row: r });
        x += (w + GAP) * scale;
      }
      rows.push({ left, width: total, base });
      top = base + SHELF_H + 44; // the next shelf, with room for the tags to hang
    });
    const shelfLeft = Math.min(...rows.map((r) => r.left));
    const shelfW = Math.max(...rows.map((r) => r.left + r.width)) - shelfLeft;
    const last = rows[rows.length - 1];
    return { scale, boxes, rows, height: last.base + SHELF_H + 30, shelfLeft, shelfW, small: scale < 0.62 };
  }, [items, n, width, compact]);
  const live = useRef({ layout, reduced, n });
  useLayoutEffect(() => {
    live.current = { layout, reduced, n };
  }, [layout, reduced, n]);
  // The frame loop calls itself through this ref.
  const loop = useRef<FrameRequestCallback>(() => {});

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  // ---- physics: springs, integrated each frame; the loop sleeps once everything is still
  const paint = useCallback((i: number) => {
    const s = sim.current;
    const b = live.current.layout.boxes[i];
    if (!b) return;
    const slot = slots.current[i];
    if (slot) slot.style.transform = `translate3d(${(b.left + s.x[i]).toFixed(2)}px, ${s.y[i].toFixed(2)}px, 0)`;
    const body = bodies.current[i];
    if (body) body.style.transform = `rotate(${s.th[i].toFixed(2)}deg)`;
    const tag = tags.current[i];
    if (tag) tag.style.transform = `rotate(${(-6 + s.tg[i]).toFixed(2)}deg)`;
    const sh = shadows.current[i];
    if (sh) {
      sh.style.transform = `translateY(${(-s.y[i]).toFixed(2)}px) scaleX(${(1 - Math.abs(s.th[i]) / 45 + s.y[i] / 200).toFixed(3)})`;
      sh.style.opacity = (0.5 + s.y[i] / 60).toFixed(3);
    }
  }, []);

  const step = useCallback(
    (now: number) => {
      const s = sim.current;
      const { layout: L, n: count } = live.current;
      const dt = s.last ? Math.min(0.033, (now - s.last) / 1000) : 1 / 60;
      s.last = now;
      let busy = s.drag >= 0 || now < s.free;
      for (let k = 0; k < 2; k++) {
        const h = dt / 2;
        for (let i = 0; i < count; i++) {
          const before = s.vx[i];
          if (i !== s.drag) {
            const restoring = now > s.free;
            const ax = restoring ? -110 * s.x[i] - 17 * s.vx[i] : -4 * s.vx[i];
            s.vx[i] += ax * h;
            s.x[i] += s.vx[i] * h;
          }
          // Sliding makes it rock the other way, like a bottle pushed along a bar.
          const accel = (s.vx[i] - before) / h;
          s.vth[i] += (-170 * s.th[i] - 7 * s.vth[i] - clamp(accel, -5000, 5000) * 0.004) * h;
          s.th[i] = clamp(s.th[i] + s.vth[i] * h, -16, 16);
          s.vy[i] += (-220 * (s.y[i] - s.ty[i]) - 22 * s.vy[i]) * h;
          s.y[i] += s.vy[i] * h;
          s.vtg[i] += (-60 * (s.tg[i] - s.th[i] * 0.8) - 3.2 * s.vtg[i] - s.vth[i] * 0.9) * h;
          s.tg[i] = clamp(s.tg[i] + s.vtg[i] * h, -40, 40);
        }
        // Products don't pass through each other: a slide pushes the neighbours along.
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < count - 1; i++) {
            const a = L.boxes[i];
            const b = L.boxes[i + 1];
            if (a.row !== b.row) continue;
            const pa = a.left + s.x[i];
            const pb = b.left + s.x[i + 1];
            const overlap = pa + a.w + 3 - pb;
            if (overlap <= 0) continue;
            if (i === s.drag) s.x[i + 1] += overlap;
            else if (i + 1 === s.drag) s.x[i] -= overlap;
            else {
              s.x[i] -= overlap / 2;
              s.x[i + 1] += overlap / 2;
            }
            const shared = (s.vx[i] + s.vx[i + 1]) / 2;
            if (i !== s.drag) s.vx[i] = shared;
            if (i + 1 !== s.drag) s.vx[i + 1] = shared;
          }
        }
      }
      for (let i = 0; i < count; i++) {
        paint(i);
        if (
          Math.abs(s.x[i]) > 0.2 || Math.abs(s.vx[i]) > 0.5 || Math.abs(s.th[i]) > 0.05 || Math.abs(s.vth[i]) > 0.2 ||
          Math.abs(s.y[i] - s.ty[i]) > 0.1 || Math.abs(s.vy[i]) > 0.5 || Math.abs(s.tg[i] - s.th[i] * 0.8) > 0.1 || Math.abs(s.vtg[i]) > 0.3
        ) busy = true; // prettier-ignore
      }
      if (busy) s.raf = requestAnimationFrame((t) => loop.current(t));
      else {
        s.raf = 0;
        s.last = 0;
      }
    },
    [paint],
  );

  const kick = useCallback(() => {
    const s = sim.current;
    if (live.current.reduced) {
      for (let i = 0; i < live.current.n; i++) {
        s.x[i] = 0; s.th[i] = 0; s.y[i] = s.ty[i]; s.tg[i] = 0; // prettier-ignore
        paint(i);
      }
      return;
    }
    if (!s.raf) s.raf = requestAnimationFrame((t) => loop.current(t));
  }, [paint]);

  useLayoutEffect(() => {
    loop.current = step;
  }, [step]);
  useEffect(() => {
    const s = sim.current;
    return () => {
      cancelAnimationFrame(s.raf);
      s.raf = 0; // or the next mount thinks a frame is still coming and never starts one
      s.last = 0;
    };
  }, []);
  useLayoutEffect(() => {
    for (let i = 0; i < n; i++) paint(i);
  }, [layout, n, paint]);

  // ---- lifting the selected product
  useEffect(() => {
    const s = sim.current;
    for (let i = 0; i < n; i++) s.ty[i] = i === selected ? (layout.small ? -8 : -16) : 0;
    kick();
  }, [selected, n, kick, layout.small]);

  // ---- the scan: a light sweeps the shelf; each product is counted as it passes
  const timers = useRef<number[]>([]);
  const scan = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setSelected(null);
    if (live.current.reduced) {
      setCounted(live.current.n);
      return;
    }
    setCounted(0);
    setScanning(true);
    const L = live.current.layout;
    const span = L.shelfW || 1;
    L.boxes.forEach((b, i) => {
      timers.current.push(
        window.setTimeout(
          () => {
            setCounted((c) => Math.max(c, i + 1));
            const s = sim.current;
            s.vy[i] -= L.small ? 160 : 260; // a little hop
            s.vtg[i] += i % 2 ? 160 : -160;
            kick();
          },
          ((b.cx - L.shelfLeft) / span) * SCAN_MS,
        ),
      );
    });
    timers.current.push(window.setTimeout(() => setScanning(false), SCAN_MS + 200));
  }, [kick]);

  // Start the first scan when the shelf comes into view.
  const started = useRef(false);
  useEffect(() => {
    const el = stage.current;
    if (!el || !width) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started.current) {
          started.current = true;
          // Settle the products in with a gentle rock, then count.
          items.forEach((_, i) => {
            sim.current.vth[i] += (i % 2 ? 1 : -1) * (40 - i * 2);
          });
          kick();
          timers.current.push(window.setTimeout(scan, 500));
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [width, items, kick, scan]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // ---- after the count, walk through the products one by one until someone takes over
  const done = counted >= n && !scanning;
  useEffect(() => {
    if (!playing || !done || reduced) return;
    const t = window.setTimeout(() => setSelected((s) => (s === null ? 0 : s + 1 >= n ? null : s + 1)), selected === null ? 3200 : CYCLE_MS);
    return () => clearTimeout(t);
  }, [playing, done, selected, n, reduced]);

  const takeOver = () => setPlaying(false);

  // ---- pointer: brush, drag, tap
  const hitTest = (px: number, py: number) => {
    const s = sim.current;
    for (let i = 0; i < n; i++) {
      const b = layout.boxes[i];
      const left = b.left + s.x[i];
      if (px >= left && px <= left + b.w && py >= b.base - b.h - 10 && py <= b.base + 6) return i;
    }
    return -1;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const el = stage.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    const p = pointer.current;
    const now = performance.now();
    const v = (e.clientX - p.lastX) / Math.max(1, now - p.lastT); // px/ms
    p.v = p.v * 0.5 + v * 0.5;
    p.lastX = e.clientX;
    p.lastT = now;
    const s = sim.current;

    if (p.id === e.pointerId) {
      if (!p.moved && Math.abs(e.clientX - p.x) > 6 && Math.abs(e.clientX - p.x) > Math.abs(e.clientY - p.y)) {
        p.moved = true;
        takeOver();
        el.setPointerCapture(e.pointerId);
        if (p.down >= 0) {
          s.drag = p.down;
          s.grab = px - (layout.boxes[p.down].left + s.x[p.down]);
        }
      }
      if (s.drag >= 0) {
        const b = layout.boxes[s.drag];
        const row = layout.rows[b.row];
        // Only as far as the products it pushes still fit on the shelf.
        const before = layout.boxes.filter((o, j) => o.row === b.row && j < s.drag).reduce((a, o) => a + o.w + 3, 0);
        const after = layout.boxes.filter((o, j) => o.row === b.row && j > s.drag).reduce((a, o) => a + o.w + 3, 0);
        const min = row.left + before - b.left;
        const max = row.left + row.width - after - b.w - b.left;
        s.x[s.drag] = clamp(px - s.grab - b.left, min, max);
        s.vx[s.drag] = p.v * 1000;
        s.free = now + 700;
        kick();
        return;
      }
    }
    // Brushing past a product rocks it, in the direction of the hand.
    const hit = hitTest(px, py);
    if (hit !== p.hover) {
      if (hit >= 0 && (e.pointerType === "mouse" || p.id === e.pointerId)) {
        s.vth[hit] += clamp(p.v * 90, -110, 110);
        s.vtg[hit] += clamp(p.v * 160, -200, 200);
        kick();
        if (e.pointerType === "mouse") {
          takeOver();
          setSelected(hit);
        }
      }
      p.hover = hit;
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const el = stage.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const now = performance.now();
    pointer.current = {
      ...pointer.current,
      id: e.pointerId,
      down: hitTest(e.clientX - box.left, e.clientY - box.top),
      x: e.clientX,
      y: e.clientY,
      moved: false,
      lastX: e.clientX,
      lastT: now,
      v: 0,
      kind: e.pointerType,
    };
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const p = pointer.current;
    if (p.id !== e.pointerId) return;
    const s = sim.current;
    const el = stage.current;
    if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    p.id = -1;
    if (s.drag >= 0) {
      s.drag = -1;
      s.free = performance.now() + 650;
      kick();
      return;
    }
    if (!p.moved && p.down >= 0) {
      takeOver();
      const i = p.down;
      setSelected((cur) => (cur === i && p.kind !== "mouse" ? null : i));
      s.vy[i] -= 120;
      s.vth[i] += i % 2 ? 30 : -30;
      kick();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End", "Escape"].includes(e.key)) return;
    e.preventDefault();
    takeOver();
    if (e.key === "Escape") return setSelected(null);
    const from = selected ?? 0;
    const next = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : clamp(from + (e.key === "ArrowRight" ? 1 : -1), 0, n - 1);
    setSelected(next);
    slots.current[next]?.focus({ preventScroll: true });
  };

  const sel = selected !== null ? items[selected] : null;
  const shortItems = items.filter((i) => i.tone === "short");

  return (
    <div className={cn("relative w-full", className)}>
      <BackBarDefs />
      <div
        ref={stage}
        role="group"
        aria-label="A delivery on the back bar, counted by Countess"
        className="relative w-full touch-pan-y select-none"
        style={{ height: layout.height }}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={(e) => {
          pointer.current.hover = -1;
          if (e.pointerType === "mouse" && !playing && pointer.current.id < 0) setSelected(null);
        }}
        onKeyDown={onKeyDown}
      >
        {/* Back-bar lighting: in the dark, a soft glow behind the bottles so the dark glass reads. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-6 bottom-6 hidden bg-[radial-gradient(ellipse_50%_60%_at_50%_60%,oklch(1_0_0/0.11),transparent_70%)] dark:block" />
        {/* The shelf: an ink plank with a lit top edge and a soft shadow on the wall below. */}
        {width > 0 &&
          layout.rows.map((r, k) => (
            <div key={k} aria-hidden className="pointer-events-none absolute" style={{ left: r.left, width: r.width, top: r.base }}>
              <div className="h-[14px] rounded-[4px] bg-[oklch(0.17_0_0)] shadow-[inset_0_1px_0_oklch(1_0_0/0.25)] dark:bg-[oklch(0.3_0_0)]" />
              <div className="mx-3 h-4 rounded-b-[10px] bg-gradient-to-b from-black/15 to-transparent blur-[3px] dark:from-black/60" />
            </div>
          ))}

        {/* The scanning light */}
        <AnimatePresence>
          {scanning && width > 0 && (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute top-1 z-30"
              style={{ height: layout.rows[layout.rows.length - 1].base + 6 }}
              initial={{ x: layout.shelfLeft, opacity: 0 }}
              animate={{ x: layout.shelfLeft + layout.shelfW, opacity: [0, 1, 1, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: SCAN_MS / 1000, ease: "linear", opacity: { duration: SCAN_MS / 1000, times: [0, 0.06, 0.92, 1] } }}
            >
              <div className="absolute top-8 bottom-0 -left-10 w-10 bg-gradient-to-l from-ok/25 to-transparent" />
              <div className="absolute top-8 bottom-0 left-0 w-[2px] bg-ok shadow-[0_0_12px_2px] shadow-ok/60" />
              <div className="label-mono absolute top-0 left-0 -translate-x-1/2 rounded-full bg-ok px-2.5 py-1 text-[11px] whitespace-nowrap text-white tabular">
                Counting {Math.min(counted, n)}/{n}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {width > 0 &&
          items.map((it, i) => {
            const b = layout.boxes[i];
            const size = ART_SIZE[it.kind];
            const isCounted = i < counted;
            const dim = selected !== null && selected !== i;
            return (
              <button
                key={it.id}
                ref={(el) => void (slots.current[i] = el)}
                type="button"
                tabIndex={i === (selected ?? 0) ? 0 : -1}
                aria-pressed={selected === i}
                aria-label={`${it.name}: invoiced ${it.invoiced}, counted ${it.counted}`}
                className="absolute top-0 left-0 cursor-grab outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:cursor-grabbing"
                style={{ width: b.w, height: b.h, top: b.base - b.h, zIndex: selected === i ? 20 : 10 }}
                onFocus={() => {
                  if (pointer.current.id < 0 && document.activeElement?.matches(":focus-visible")) {
                    takeOver();
                    setSelected(i);
                  }
                }}
              >
                {/* Contact shadow on the shelf */}
                <span
                  ref={(el) => void (shadows.current[i] = el)}
                  aria-hidden
                  className="pointer-events-none absolute inset-x-[8%] -bottom-[3px] h-[6px] rounded-[50%] bg-black/45 blur-[3px]"
                />
                <span
                  ref={(el) => void (bodies.current[i] = el)}
                  className={cn("absolute inset-0 origin-bottom transition-[opacity,filter] duration-300", dim && "opacity-45 saturate-50")}
                >
                  <Art kind={it.kind} />
                  {/* The neck tag: paper on a string, swinging with the bottle */}
                  <span
                    className="pointer-events-none absolute"
                    style={{ left: `${(size.tag[0] / size.w) * 100}%`, top: `${(size.tag[1] / size.h) * 100}%` }}
                  >
                    <span ref={(el) => void (tags.current[i] = el)} className="absolute top-0 left-0 block origin-top" style={{ transform: "rotate(-6deg)" }}>
                      <span className="mx-auto block h-[9px] w-px -translate-x-1/2 bg-foreground/50 dark:bg-white/60" />
                      <span
                        className={cn(
                          "relative flex -translate-x-1/2 items-center gap-1 rounded-[5px] border border-black/10 bg-[#fbfaf7] font-semibold whitespace-nowrap text-[#141414] shadow-[0_3px_8px_-2px_rgb(0_0_0/0.3)] transition-[padding] duration-300",
                          layout.small ? "px-1 pt-[7px] pb-[3px] text-[10px]" : "px-1.5 pt-[9px] pb-[4px] text-[12px]",
                        )}
                      >
                        <span className="absolute top-[3px] left-1/2 size-[3px] -translate-x-1/2 rounded-full bg-black/30" />
                        {isCounted ? (
                          <>
                            <span className={cn("size-1.5 shrink-0 rounded-full", TONE_BG[it.tone])} />
                            <span className="tabular">{it.tag}</span>
                          </>
                        ) : (
                          <span className="text-black/35">···</span>
                        )}
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
      </div>

      {/* What you're looking at: the whole delivery, or the product you picked. */}
      <div className={cn("relative mx-auto max-w-xl px-4", compact ? "mt-1 min-h-[76px]" : "mt-3 min-h-[104px]")} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {sel ? (
            <motion.div
              key={sel.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="text-center"
            >
              <div className="flex items-center justify-center gap-2">
                <span className={cn("size-2 rounded-full", TONE_BG[sel.tone])} />
                <span className="text-[17px] font-medium tracking-[-0.01em]">{sel.name}</span>
              </div>
              <div className="label-mono mt-1.5 text-muted-foreground tabular">
                Invoiced {sel.invoiced} · counted {sel.counted} {sel.unit}
                {sel.value ? <span className={cn("ml-2", TONE_TEXT[sel.tone])}>−{euro(sel.value)}</span> : null}
              </div>
              {!compact && <p className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">{sel.note}</p>}
            </motion.div>
          ) : (
            <motion.div
              key={done ? "done" : "counting"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="flex flex-col items-center text-center"
            >
              {done ? (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                    <span className="text-[17px] font-medium tracking-[-0.01em]">
                      {n} products counted · {shortItems.length} short
                    </span>
                    <span className="display text-[26px] leading-none text-short tabular">{euro(CLAIM_TOTAL)}</span>
                  </div>
                  {!compact && (
                    <div className="mt-3 flex items-center gap-2">
                      <Link
                        href="/login"
                        className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-[13px] font-medium tracking-[0.02em] text-primary-foreground uppercase transition-transform active:scale-95"
                      >
                        Draft the claim
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          takeOver();
                          scan();
                        }}
                        className="liquid inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium tracking-[0.02em] uppercase transition-transform active:scale-95"
                      >
                        <RotateCw className="size-4" /> Count again
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <span className="label-mono text-muted-foreground">
                  {counted ? `Counting the delivery · ${counted} of ${n}` : "Brush along the shelf · tap a bottle"}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
