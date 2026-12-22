"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { LogoAnimated } from "@/components/brand/logo-animated";
import { useAuth } from "@/lib/auth";

const SPLASH_MS = 1150;
const SPLASH_KEY = "countess:splash";
const noop = () => () => {};

/** Signed-in screens only. Shows the splash on launch, then the app (or the sign-in screen). */
export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  // The splash greets a fresh launch, not every navigation.
  const seen = useSyncExternalStore(noop, () => !!sessionStorage.getItem(SPLASH_KEY), () => false);
  const [timerDone, setTimerDone] = useState(false);
  const splashDone = seen || timerDone;

  useEffect(() => {
    if (seen) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(SPLASH_KEY, "1");
      setTimerDone(true);
    }, SPLASH_MS);
    return () => clearTimeout(t);
  }, [seen]);

  useEffect(() => {
    if (!loading && !session) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, session, router, pathname]);

  const ready = !loading && !!session && splashDone;
  return (
    <>
      <AnimatePresence>{!ready && <Splash key="splash" />}</AnimatePresence>
      {!loading && session && children}
    </>
  );
}

const ease = [0.22, 1, 0.36, 1] as const;

export function Splash() {
  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.4, ease } }}
    >
      <LogoAnimated className="size-16 text-foreground" />
      <div className="mt-6 overflow-hidden pb-1">
        <motion.div className="display text-[40px]" initial={{ y: "105%" }} animate={{ y: 0 }} transition={{ duration: 0.7, ease, delay: 0.35 }}>
          Countess
        </motion.div>
      </div>
      <div className="overflow-hidden">
        <motion.div
          className="display text-[20px] text-muted-foreground"
          initial={{ y: "105%" }}
          animate={{ y: 0 }}
          transition={{ duration: 0.7, ease, delay: 0.5 }}
        >
          Counts <em>everything.</em> Misses <em>nothing.</em>
        </motion.div>
      </div>
      {/* A hairline that fills while the app gets ready. */}
      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+48px)] h-px w-24 overflow-hidden bg-border">
        <motion.div className="h-full bg-foreground" initial={{ x: "-100%" }} animate={{ x: 0 }} transition={{ duration: 1, ease, delay: 0.15 }} />
      </div>
    </motion.div>
  );
}
