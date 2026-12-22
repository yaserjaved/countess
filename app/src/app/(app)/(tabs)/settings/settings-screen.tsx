"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut, RefreshCw, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand/logo";
import { Screen, Section } from "@/components/shell/screen";
import { SalesSection } from "@/components/stock/sales-section";
import { Segmented } from "@/components/ui/segmented";
import { useDrafts } from "@/hooks/use-drafts";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";
import { syncAll } from "@/lib/sync";

export function SettingsScreen() {
  const { session } = useAuth();
  const { theme, setTheme } = useTheme();
  const drafts = useDrafts();
  const router = useRouter();
  const qc = useQueryClient();
  // The theme is only known in the browser.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  const user = session?.user;
  const waiting = drafts?.filter((d) => d.status !== "capturing").length ?? 0;

  async function signOut() {
    if (waiting > 0 && !confirm(`${waiting} count(s) haven't been sent yet. Signing out keeps them on this phone, but they'll only send when you sign in again. Sign out?`)) return;
    await supabase().auth.signOut();
    qc.clear();
    router.replace("/login");
  }

  return (
    <Screen title="Settings">
      <Section title="Account">
        <div className="flex min-h-[64px] items-center gap-3 border-b border-border px-4 py-3">
          <div className="grid size-10 place-items-center rounded-full bg-primary/12 text-primary">
            <UserRound className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[16px] font-semibold">{user?.is_anonymous ? "Demo account" : (user?.email ?? "Signed in")}</div>
            <div className="text-[13px] text-muted-foreground">{user?.is_anonymous ? "Counts stay with this phone" : "Signed in with email"}</div>
          </div>
        </div>
        <button type="button" onClick={signOut} className="flex h-12 w-full items-center gap-3 px-4 text-[16px] text-short active:bg-muted">
          <LogOut className="size-5" /> Sign out
        </button>
      </Section>

      <Section title="Appearance">
        <div className="p-3">
          {mounted ? (
            <Segmented
              label="Theme"
              value={(theme ?? "light") as "dark" | "light" | "system"}
              onChange={setTheme}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "system", label: "Automatic" },
              ]}
            />
          ) : (
            <div className="h-11 rounded-xl bg-muted" />
          )}
        </div>
      </Section>

      <SalesSection />

      <Section title="On this phone" footer="Counts taken without signal wait here and send themselves when you're back in range.">
        <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2">
          <span className="text-[16px]">{waiting === 0 ? "Everything is sent" : `${waiting} ${waiting === 1 ? "count" : "counts"} waiting`}</span>
          {waiting > 0 && (
            <button
              type="button"
              onClick={async () => {
                if (!navigator.onLine) return toast("Still no signal", { description: "They'll send as soon as there is." });
                await syncAll();
                toast.success("Sending");
              }}
              className="flex h-11 items-center gap-2 rounded-xl px-3 text-[15px] font-semibold text-primary active:bg-muted"
            >
              <RefreshCw className="size-4" /> Send now
            </button>
          )}
        </div>
      </Section>

      <Section title="About">
        <div className="flex items-center gap-3 px-4 py-4">
          <LogoMark className="size-9 text-primary" />
          <div>
            <div className="text-[16px] font-semibold">Countess</div>
            <div className="text-[13px] text-muted-foreground">Counts everything. Misses nothing.</div>
          </div>
        </div>
        <div className="border-t border-border px-4 py-3 text-[13px] text-muted-foreground">
          Countess identifies and outlines every crate, case and item. Anything it isn&apos;t sure of is marked for you to check.
        </div>
      </Section>
    </Screen>
  );
}

const noop = () => () => {};
