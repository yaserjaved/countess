"use client";

import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="flex flex-col items-center px-6 py-14 text-center"
    >
      {/* The icon floats in slow rings of ink, like a calm sonar: nothing here yet, still listening. */}
      <div className="relative mb-6 grid size-28 place-items-center">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            aria-hidden
            className="absolute inset-0 rounded-full border border-foreground/15"
            initial={{ scale: 0.55, opacity: 0 }}
            animate={{ scale: [0.55, 1.15], opacity: [0, 0.9, 0] }}
            transition={{ duration: 3.6, delay: i * 1.2, repeat: Infinity, ease: "easeOut" }}
          />
        ))}
        <motion.div
          className="liquid relative grid size-16 place-items-center rounded-full"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <Icon className="size-6" strokeWidth={1.5} />
        </motion.div>
      </div>
      <h2 className="display text-[28px]">{title}</h2>
      {children && <p className="mt-2 max-w-72 text-[15px] text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}
