"use client";

import { Boxes, ChevronRight, Truck } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import type { Tone } from "@/components/ui/status";
import { cn } from "@/lib/utils";

const DOT: Record<Tone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  short: "bg-short",
  muted: "bg-muted-foreground/50",
  accent: "bg-primary",
};
const LABEL: Record<Tone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  short: "text-short",
  muted: "text-muted-foreground",
  accent: "text-primary",
};

/** One count in a list, iOS Mail style: the title gets the full width, status lives in the meta line. */
export function SessionRow({
  href,
  kind,
  title,
  meta,
  status,
}: {
  href: string;
  kind: string;
  title: string;
  meta: string;
  status: { label: string; tone: Tone };
}) {
  const Icon = kind === "receiving" ? Truck : Boxes;
  return (
    <Link href={href} className="group flex min-h-[64px] items-center gap-3 pl-4 transition-colors active:bg-muted">
      <div
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full",
          kind === "receiving" ? "bg-primary text-primary-foreground" : "border border-border bg-muted text-foreground",
        )}
      >
        <Icon className="size-[18px]" strokeWidth={2} />
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-2 self-stretch border-b border-border py-2.5 pr-3 group-last:border-0">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] leading-snug font-medium tracking-[-0.01em]">{title}</div>
          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[15px] text-muted-foreground">
            <span className={cn("size-2 shrink-0 rounded-full", DOT[status.tone])} />
            <span className={cn("shrink-0 font-medium", LABEL[status.tone])}>{status.label}</span>
            <span className="truncate">· {meta}</span>
          </div>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground/60" />
      </div>
    </Link>
  );
}

export function RowSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-16 items-center gap-3 border-b border-border px-4 last:border-0">
          <Skeleton className="size-[34px] rounded-[9px]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </>
  );
}
