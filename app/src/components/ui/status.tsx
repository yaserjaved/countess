import type { RowStatus } from "@/lib/compare";
import { cn } from "@/lib/utils";

export const STATUS_STYLE: Record<RowStatus, { label: string; tone: "ok" | "warn" | "short" | "muted"; summary: (n: number) => string }> = {
  short: { label: "Short", tone: "short", summary: (n) => `${n} short` },
  review: { label: "Check", tone: "warn", summary: (n) => `${n} to check` },
  over: { label: "Over", tone: "warn", summary: (n) => `${n} over` },
  extra: { label: "Not invoiced", tone: "warn", summary: (n) => `${n} not invoiced` },
  match: { label: "Matches", tone: "ok", summary: (n) => `${n} correct` },
  counted: { label: "Counted", tone: "muted", summary: (n) => `${n} counted` },
};

const TONE = {
  ok: "bg-ok/12 text-ok",
  warn: "bg-warn/14 text-warn",
  short: "bg-short/12 text-short",
  muted: "bg-muted text-muted-foreground",
  accent: "bg-foreground text-background",
} as const;

export type Tone = keyof typeof TONE;

export function Pill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "label-mono inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: RowStatus }) {
  const s = STATUS_STYLE[status];
  return <Pill tone={s.tone}>{s.label}</Pill>;
}

export const TONE_TEXT: Record<Tone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  short: "text-short",
  muted: "text-foreground",
  accent: "text-primary",
};
