"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState, type ReactNode } from "react";
import { Emph, plainText } from "@/components/ui/emph";
import { cn } from "@/lib/utils";

/** A tab screen: a large editorial title (light, tight, an _italic_ word) that collapses into a glass
 *  top bar as you scroll. */
export function Screen({
  title,
  subtitle,
  eyebrow,
  action,
  children,
  footer,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: ReactNode; // small line above the large title, e.g. today's date
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode; // pinned above the tab bar (primary actions live in the bottom third)
  className?: string;
}) {
  const { scrollY } = useScroll();
  const [collapsed, setCollapsed] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setCollapsed(y > 44));

  return (
    <div className="min-h-dvh">
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-30 pt-safe transition-[background-color,border-color] duration-200",
          collapsed ? "liquid-solid border-b border-transparent" : "border-b border-transparent",
        )}
      >
        <div className="px-screen mx-auto flex h-11 max-w-lg items-center justify-between">
          <motion.span
            className="text-[17px] font-medium tracking-[-0.01em]"
            initial={false}
            animate={{ opacity: collapsed ? 1 : 0, y: collapsed ? 0 : 4 }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
          >
            {plainText(title)}
          </motion.span>
          <div className="flex items-center">{action}</div>
        </div>
      </header>

      <main
        className={cn("px-screen mx-auto max-w-lg", className)}
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 44px)",
          paddingBottom: footer
            ? "calc(var(--tabbar-clear) + 172px)"
            : "calc(var(--tabbar-clear) + 24px)",
        }}
      >
        <div className="pt-3 pb-6 [animation:rise_0.5s_cubic-bezier(0.22,1,0.36,1)_both]">
          {eyebrow && <div className="label-mono mb-2 h-4 text-muted-foreground">{eyebrow}</div>}
          <h1 className="display text-[40px]">
            <Emph text={title} />
          </h1>
          {subtitle && <div className="mt-2 text-[15px] text-muted-foreground">{subtitle}</div>}
        </div>
        <div className="stagger">{children}</div>
      </main>

      {footer && (
        <div
          className="px-screen pointer-events-none fixed inset-x-0 z-30 mx-auto max-w-lg"
          style={{ bottom: "calc(var(--tabbar-clear) + 12px)" }}
        >
          <div className="pointer-events-auto">{footer}</div>
        </div>
      )}
    </div>
  );
}

/** A grouped list section, like iOS Settings. */
export function Section({
  title,
  children,
  footer,
  className,
}: {
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mb-7", className)}>
      {title && (
        <h2 className="label-mono mb-2 px-1 text-muted-foreground">{title}</h2>
      )}
      <div className="overflow-hidden rounded-[20px] border border-border bg-card">{children}</div>
      {footer && <p className="mt-2 px-1 text-[13px] text-muted-foreground">{footer}</p>}
    </section>
  );
}
