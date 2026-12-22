"use client";

import { ArrowLeft, ArrowRight, Loader2, Mail, RotateCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand/logo";
import { Aurora } from "@/components/landing/aurora";
import { CodeBoxes } from "@/components/login/code-boxes";
import { Envelope } from "@/components/login/envelope";
import { BackBar } from "@/components/landing/back-bar/back-bar";
import { InstallSheet, isIOS, shouldOfferInstall } from "@/components/shell/install-sheet";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { pendingHandoff, startHandoff, takeHandoff } from "@/lib/handoff";
import { supabase } from "@/lib/supabase/client";

const spring = { type: "spring", stiffness: 380, damping: 34 } as const;
const RESEND_S = 60; // the auth server refuses a second email sooner
const POLL_MS = 2500;
/** The default Supabase email only carries a link. With custom SMTP and the templates in
 *  supabase/templates it also carries a 6-digit code; set this to show the code boxes then. */
const EMAIL_HAS_CODE = process.env.NEXT_PUBLIC_EMAIL_CODE === "1";

const noop = () => () => {};

export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { session, loading } = useAuth();
  const ios = useSyncExternalStore(noop, isIOS, () => false);

  const [step, setStep] = useState<"start" | "sent">("start");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<null | "email" | "code" | "demo">(null);
  const [wait, setWait] = useState(0);
  const [installOpen, setInstallOpen] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && session) router.replace(next);
  }, [loading, session, router, next]);

  // Coming back to the app with a link still on its way: go straight to "check your email".
  useEffect(() => {
    const p = pendingHandoff();
    if (!p) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
    setEmail(p.email);
    setStep("sent");
  }, []);

  // Resend countdown.
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // While the email is out: check whether the link was opened somewhere else (Safari, another
  // device), every few seconds and the moment the app comes back to the front.
  const poll = useCallback(async () => {
    const p = pendingHandoff();
    if (p && (await takeHandoff(p.secret))) toast.success("Signed in");
  }, []);
  useEffect(() => {
    if (step !== "sent") return;
    const t = setInterval(() => document.visibilityState === "visible" && void poll(), POLL_MS);
    const onShow = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [step, poll]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(address)) return toast.error("That email doesn't look right");
    setBusy("email");
    const secret = startHandoff(address);
    const redirect = `${window.location.origin}/auth/callback?h=${secret}&next=${encodeURIComponent(next)}`;
    const { error } = await supabase().auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: redirect, shouldCreateUser: true },
    });
    setBusy(null);
    if (error) return toast.error(friendly(error.message));
    setEmail(address);
    setWait(RESEND_S);
    setStep("sent");
  }

  async function verify(token: string) {
    setBusy("code");
    const { error } = await supabase().auth.verifyOtp({ email: email.trim(), token, type: "email" });
    setBusy(null);
    if (error) {
      setCode("");
      return toast.error("That code didn't work. Check the latest email, or send a new one.");
    }
  }

  function tryDemo() {
    if (shouldOfferInstall()) setInstallOpen(true);
    else void demo();
  }

  async function demo() {
    setBusy("demo");
    const { error } = await supabase().auth.signInAnonymously();
    setBusy(null);
    if (error) return toast.error(friendly(error.message));
  }

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden lg:grid lg:grid-cols-[1.15fr_1fr]">
      {/* The delivery, counted: the same 3D scene as the landing page. */}
      <section className="relative flex min-h-[44dvh] flex-1 flex-col lg:min-h-dvh lg:bg-muted/40">
        <Aurora />
        <header className="px-screen relative z-10 flex items-center justify-between" style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}>
          <Link href="/" className="flex h-11 items-center gap-2 text-[18px] font-medium tracking-[-0.02em]">
            <LogoMark className="size-6" /> Countess
          </Link>
          <span className="label-mono text-muted-foreground">Sign in</span>
        </header>
        <div className="relative flex flex-1 items-center pt-4 pb-10 lg:px-10">
          <BackBar compact />
        </div>
        <p className="display px-screen relative z-10 hidden pb-14 text-[56px] lg:block xl:text-[72px]">
          Counts <em>everything.</em>
          <br />
          Misses <em>nothing.</em>
        </p>
      </section>

      {/* The form, in a sheet that sits in the thumb's reach. */}
      <section className="relative z-10 -mt-8 lg:mt-0 lg:flex lg:items-center lg:justify-center">
        <div
          className="liquid-solid px-screen mx-auto w-full max-w-lg rounded-t-[32px] pt-7 lg:max-w-md lg:rounded-[32px] lg:px-8 lg:py-10"
          style={{ paddingBottom: "max(24px, calc(env(safe-area-inset-bottom) + 12px))" }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {step === "start" ? (
              <motion.div key="start" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={spring}>
                <h1 className="display text-[36px]">
                  Welcome <em>back</em>
                </h1>
                <p className="mt-1.5 text-[15px] text-muted-foreground">One tap from your email, no password to remember.</p>
                <form onSubmit={send} className="mt-6 space-y-3">
                  <label htmlFor="email" className="sr-only">
                    Work email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="you@hotel.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-14 w-full rounded-full border border-input bg-card pr-6 pl-13 text-[17px] transition-colors outline-none placeholder:text-muted-foreground focus:border-foreground"
                    />
                  </div>
                  <Button type="submit" size="xl" disabled={!!busy} className="sheen">
                    {busy === "email" ? <Loader2 className="animate-spin" /> : null}
                    Email me a sign-in link
                    {busy !== "email" && <ArrowRight />}
                  </Button>
                </form>
                <div className="label-mono my-5 flex items-center gap-3 text-muted-foreground">
                  <div className="h-px flex-1 bg-border" />
                  or
                  <div className="h-px flex-1 bg-border" />
                </div>
                <Button size="xl" variant="outline" onClick={tryDemo} disabled={!!busy}>
                  {busy === "demo" && <Loader2 className="animate-spin" />}
                  Try the demo
                </Button>
                <p className="mt-3 text-center text-[13px] text-muted-foreground">The demo keeps its counts on this device&apos;s account.</p>
              </motion.div>
            ) : (
              <motion.div key="sent" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={spring}>
                <div className="flex items-start gap-4">
                  <Envelope className="h-[72px] w-[90px] shrink-0" />
                  <div className="min-w-0 pt-1">
                    <h1 className="display text-[34px]">
                      Check your <em>email</em>
                    </h1>
                    <p className="mt-1 truncate text-[15px] font-medium">{email}</p>
                  </div>
                </div>
                <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">
                  Tap <span className="font-medium text-foreground">Sign in</span> in the email from Countess. This screen signs you in by
                  itself, even if the link opens in Safari or on another device.
                </p>

                <div className="mt-5 flex items-center gap-3 rounded-[20px] border border-border bg-card px-4 py-3.5" role="status" aria-live="polite">
                  <span className="relative flex size-2.5">
                    <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60" />
                    <span className="relative size-2.5 rounded-full bg-ok" />
                  </span>
                  <span className="flex-1 text-[15px]">Waiting for you to tap the link</span>
                  <span className="label-mono text-muted-foreground">Live</span>
                </div>

                {EMAIL_HAS_CODE && (
                  <div className="mt-5">
                    <p className="label-mono mb-2 text-muted-foreground">Or type the 6-digit code</p>
                    <CodeBoxes
                      ref={codeRef}
                      value={code}
                      disabled={busy === "code"}
                      onChange={(digits) => {
                        setCode(digits);
                        if (digits.length === 6) void verify(digits);
                      }}
                    />
                  </div>
                )}

                <div className="mt-5 grid gap-2">
                  {ios && (
                    <a href="message://" className="sheen inline-flex h-14 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[14px] font-medium tracking-[0.02em] text-primary-foreground uppercase active:scale-[0.97]">
                      <Mail className="size-[18px]" /> Open Mail
                    </a>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="xl" onClick={() => setStep("start")}>
                      <ArrowLeft /> Change
                    </Button>
                    <Button variant="secondary" size="xl" onClick={() => void send()} disabled={wait > 0 || !!busy}>
                      {busy === "email" ? <Loader2 className="animate-spin" /> : <RotateCw />}
                      {wait > 0 ? <span className="tabular">Resend {wait}s</span> : "Resend"}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
      <InstallSheet open={installOpen} onOpenChange={setInstallOpen} onContinue={() => void demo()} />
    </main>
  );
}

function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && next !== "/login" ? next : "/scan";
}

function friendly(message: string) {
  if (/rate limit|security purposes/i.test(message)) return "Please wait a minute before asking for another email.";
  if (/anonymous/i.test(message)) return "The demo account is switched off right now.";
  return message;
}
