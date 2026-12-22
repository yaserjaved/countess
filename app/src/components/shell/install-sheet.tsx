"use client";

import { EllipsisVertical, Share, SquarePlus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Emph } from "@/components/ui/emph";
import { Sheet } from "@/components/ui/sheet";

/** Chrome's install prompt event (not in the DOM types). */
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Chrome fires this once, early: keep it from the first moment this module loads.
let deferred: InstallPrompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own sheet instead of Chrome's mini bar
    deferred = e as InstallPrompt;
  });
}

const DISMISSED = "countess.install-dismissed";

/** A phone browser tab, not the Home Screen app, and the person hasn't said "not now" before. */
export function shouldOfferInstall(): boolean {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const phone = window.matchMedia("(pointer: coarse)").matches;
  return phone && !standalone && localStorage.getItem(DISMISSED) !== "1";
}

export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Before the demo signs in: put Countess on the Home Screen, so it opens full screen like an app.
 *  On iPhone that has to happen first: the Home Screen app keeps its own sign-in, apart from Safari's. */
export function InstallSheet({
  open,
  onOpenChange,
  onContinue,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: () => void; // stay in the browser and start the demo
}) {
  const [ios, setIos] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- navigator is only readable in the browser
    setIos(isIOS());
    setCanPrompt(deferred !== null);
  }, [open]);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    if (outcome === "accepted") onOpenChange(false);
  }

  function continueHere() {
    localStorage.setItem(DISMISSED, "1");
    onOpenChange(false);
    onContinue();
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={<Emph text="Put Countess on your _Home Screen_" />}
      description="It opens full screen, like an app, and keeps counting when the signal drops."
      footer={
        <div className="grid gap-2.5">
          {canPrompt && (
            <Button size="xl" className="sheen" onClick={() => void install()}>
              Install Countess
            </Button>
          )}
          <Button size="xl" variant="outline" onClick={continueHere}>
            Continue in the browser
          </Button>
        </div>
      }
    >
      {!canPrompt && (
        <ol className="overflow-hidden rounded-[20px] border border-border bg-card">
          {ios ? (
            <>
              <Step n={1} icon={<Share className="size-5" />}>
                Tap <b className="font-semibold">Share</b> in Safari&apos;s toolbar
              </Step>
              <Step n={2} icon={<SquarePlus className="size-5" />}>
                Choose <b className="font-semibold">Add to Home Screen</b>, then <b className="font-semibold">Add</b>
              </Step>
            </>
          ) : (
            <>
              <Step n={1} icon={<EllipsisVertical className="size-5" />}>
                Open the browser&apos;s <b className="font-semibold">menu</b>
              </Step>
              <Step n={2} icon={<SquarePlus className="size-5" />}>
                Choose <b className="font-semibold">Install app</b> or <b className="font-semibold">Add to Home screen</b>
              </Step>
            </>
          )}
          <Step n={3} icon={<LogoMark className="size-5" />}>
            Open <b className="font-semibold">Countess</b> from your Home Screen and tap <b className="font-semibold">Try the demo</b>
          </Step>
        </ol>
      )}
    </Sheet>
  );
}

function Step({ n, icon, children }: { n: number; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex min-h-16 items-center gap-3.5 border-b border-border px-4 py-3 last:border-b-0">
      <span className="label-mono w-4 shrink-0 text-muted-foreground">{n}</span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted">{icon}</span>
      <span className="text-[15px] leading-snug">{children}</span>
    </li>
  );
}
