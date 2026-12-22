"use client";

import { ListChecks } from "lucide-react";
import Link from "next/link";
import { RowSkeleton, SessionRow } from "@/components/scan/session-row";
import { Screen, Section } from "@/components/shell/screen";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { useDrafts } from "@/hooks/use-drafts";
import { formatWhen, plural } from "@/lib/format";
import { useSessions, type SessionListItem } from "@/lib/queries";
import { draftStatus, kindLabel, sessionStatus } from "@/lib/session-status";

export function CountsScreen() {
  const sessions = useSessions();
  const drafts = useDrafts()?.filter((d) => d.status !== "capturing") ?? [];
  const list = sessions.data ?? [];
  const local = drafts.filter((d) => !list.some((s) => s.id === d.id && s.status !== "open"));

  const empty = !sessions.isPending && list.length === 0 && local.length === 0;

  return (
    <Screen title="Your _counts_" subtitle="Every delivery check and stock-take">
      {sessions.isError && (
        <p className="mb-4 rounded-[14px] bg-short/12 px-4 py-3 text-[15px] text-short">Couldn&apos;t load your counts. Pull down or reopen to try again.</p>
      )}

      {local.length > 0 && (
        <Section title="On this phone">
          {local.map((d) => (
            <SessionRow
              key={d.id}
              href={`/review?id=${d.id}`}
              kind={d.kind}
              title={kindLabel(d.kind)}
              meta={`${plural(d.photos.length, "photo")} · ${formatWhen(d.createdAt)}`}
              status={draftStatus(d)}
            />
          ))}
        </Section>
      )}

      {sessions.isPending ? (
        <Section>
          <RowSkeleton rows={5} />
        </Section>
      ) : empty ? (
        <EmptyState
          icon={ListChecks}
          title="No counts yet"
          action={
            <Link href="/capture/receiving" className={buttonVariants({ size: "touch" })}>
              Check a delivery
            </Link>
          }
        >
          Your delivery checks and stock-takes will be listed here.
        </EmptyState>
      ) : (
        groupByDay(list.filter((s) => !local.some((d) => d.id === s.id))).map(([day, items]) => (
          <Section key={day} title={day}>
            {items.map((s) => (
              <SessionRow
                key={s.id}
                href={`/review?id=${s.id}`}
                kind={s.kind}
                title={s.supplier ?? s.invoices[0]?.supplier ?? kindLabel(s.kind)}
                meta={`${formatWhen(s.created_at)} · ${plural(s.count_lines[0]?.count ?? 0, "product")}`}
                status={sessionStatus(s.status)}
              />
            ))}
          </Section>
        ))
      )}
    </Screen>
  );
}

function groupByDay(sessions: SessionListItem[]): [string, SessionListItem[]][] {
  const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const groups = new Map<string, SessionListItem[]>();
  const today = fmt.format(new Date());
  for (const s of sessions) {
    let label = fmt.format(new Date(s.created_at));
    if (label === today) label = "Today";
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return [...groups.entries()];
}
