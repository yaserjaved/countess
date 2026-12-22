import { WifiOff } from "lucide-react";
import Link from "next/link";

export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main className="px-screen flex min-h-dvh flex-col items-center justify-center gap-3 text-center">
      <WifiOff className="size-10 text-muted-foreground" />
      <h1 className="text-[22px] font-semibold">No signal</h1>
      <p className="max-w-xs text-[15px] text-muted-foreground">
        This page isn&apos;t saved on your phone yet. Your counts are safe and will send when the signal returns.
      </p>
      <Link href="/scan" className="mt-2 inline-flex h-11 items-center rounded-xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground">
        Back to Scan
      </Link>
    </main>
  );
}
