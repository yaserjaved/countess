"use client";

import { Boxes, ListChecks, ScanLine, Settings2 } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/scan", label: "Scan", icon: ScanLine },
  { href: "/counts", label: "Counts", icon: ListChecks },
  { href: "/stock", label: "Stock", icon: Boxes },
  { href: "/settings", label: "Settings", icon: Settings2 },
] as const;

/** iOS-style floating tab bar: a glass capsule with a pill that slides to the selected tab.
 *  Its footprint is `--tabbar-clear` (globals.css); screens pad their content by it. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 z-40 px-4"
      style={{ bottom: "var(--tabbar-bottom)" }}
    >
      <ul className="liquid-solid pointer-events-auto mx-auto flex h-[62px] max-w-md rounded-full p-1.5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="relative flex-1">
              {active && (
                <motion.span
                  layoutId="tab-pill"
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-foreground/[0.07] dark:bg-foreground/[0.12]"
                  transition={{ type: "spring", stiffness: 480, damping: 36 }}
                />
              )}
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-[3px] rounded-full text-[13px] leading-none font-medium transition-colors duration-200",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <motion.span
                  initial={false}
                  animate={{ scale: active ? 1 : 0.92, y: active ? -1 : 0 }}
                  whileTap={{ scale: 0.82 }}
                  transition={{ type: "spring", stiffness: 520, damping: 26 }}
                >
                  <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
                </motion.span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
