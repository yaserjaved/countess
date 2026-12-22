"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SerwistProvider } from "@serwist/turbopack/react";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import { syncAll } from "@/lib/sync";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 2, refetchOnWindowFocus: true, networkMode: "offlineFirst" },
          mutations: { networkMode: "offlineFirst" },
        },
      }),
  );

  return (
    <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === "development"}>
      {/* Every Motion animation follows the phone's "Reduce Motion" setting. */}
      <MotionConfig reducedMotion="user">
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BackgroundSync />
            {children}
            <Toaster position="top-center" offset={{ top: "calc(env(safe-area-inset-top) + 8px)" }} />
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
      </MotionConfig>
    </SerwistProvider>
  );
}

/** Sends queued counts on launch, when the signal returns and when the app comes back to front. */
function BackgroundSync() {
  const { session } = useAuth();
  useEffect(() => {
    if (!session) return;
    void syncAll();
    const onVisible = () => document.visibilityState === "visible" && void syncAll();
    const onOnline = () => void syncAll();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session]);
  return null;
}
