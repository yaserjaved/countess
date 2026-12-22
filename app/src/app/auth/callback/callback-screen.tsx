"use client";

import { createClient } from "@supabase/supabase-js";
import { ArrowRight, Loader2, MailWarning } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { DrawnCheck } from "@/components/motion/drawn-check";
import { buttonVariants } from "@/components/ui/button";
import { clearHandoff, pendingHandoff } from "@/lib/handoff";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

type State = { kind: "working" } | { kind: "handed" } | { kind: "failed"; message: string };

const spring = { type: "spring", stiffness: 300, damping: 26 } as const;

/** Where every sign-in link lands. Same browser that asked: sign in and go on. Any other browser
 *  (Safari for the home-screen app, or another device): hand the session over and say so. */
export function CallbackScreen() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "working" });
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    // The tokens are in the address bar: take them out before anything else can see them.
    window.history.replaceState(null, "", window.location.pathname);

    const next = safeNext(query.get("next"));
    const secret = query.get("h");
    const access = hash.get("access_token");
    const refresh = hash.get("refresh_token");
    const error = hash.get("error_description") ?? query.get("error_description");

    void (async () => {
      if (error || !access || !refresh) {
        return setState({
          kind: "failed",
          message: /expired|invalid/i.test(error ?? "")
            ? "This link has expired or was already used. Ask for a new one, it only takes a moment."
            : "This link didn't work. Ask for a new one from the sign-in screen.",
        });
      }
      const mine = !secret || pendingHandoff()?.secret === secret;
      if (mine) {
        const { error: e } = await supabase().auth.setSession({ access_token: access, refresh_token: refresh });
        if (e) return setState({ kind: "failed", message: "Couldn't sign you in. Ask for a new link." });
        clearHandoff();
        return router.replace(next);
      }
      // Another browser asked: park the session for it, signed in as this user, and keep nothing here.
      const courier = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        global: { headers: { Authorization: `Bearer ${access}` } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { error: e } = await courier.rpc("handoff_put", { p_secret: secret, p_refresh_token: refresh });
      if (e) return setState({ kind: "failed", message: "Couldn't reach Countess. Check your signal and tap the link again." });
      setState({ kind: "handed" });
    })();
  }, [router]);

  return (
    <main className="px-screen mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center text-center">
      {state.kind === "working" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center">
          <LogoMark className="size-12" />
          <div className="display mt-6 text-[32px]">
            Signing you <em>in</em>
          </div>
          <Loader2 className="mt-6 size-6 animate-spin text-muted-foreground" />
        </motion.div>
      )}

      {state.kind === "handed" && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="flex flex-col items-center">
          <DrawnCheck className="size-20" />
          <h1 className="display mt-7 text-[40px]">
            You&apos;re <em>in.</em>
          </h1>
          <p className="mt-3 max-w-72 text-[17px] text-muted-foreground">
            Go back to Countess on your home screen. It has signed itself in, there&apos;s nothing to type.
          </p>
          <p className="label-mono mt-8 text-muted-foreground">You can close this page</p>
        </motion.div>
      )}

      {state.kind === "failed" && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="flex w-full flex-col items-center">
          <div className="grid size-16 place-items-center rounded-full border border-foreground">
            <MailWarning className="size-6" strokeWidth={1.5} />
          </div>
          <h1 className="display mt-6 text-[36px]">
            Link <em>expired</em>
          </h1>
          <p className="mt-3 max-w-72 text-[17px] text-muted-foreground">{state.message}</p>
          <Link href="/login" className={buttonVariants({ size: "xl", className: "mt-8" })}>
            New sign-in link <ArrowRight />
          </Link>
        </motion.div>
      )}
    </main>
  );
}

function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/scan";
}
