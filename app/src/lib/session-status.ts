import type { Tone } from "@/components/ui/status";
import type { Draft } from "./local/drafts";

export function sessionStatus(status: string): { label: string; tone: Tone } {
  switch (status) {
    case "open":
      return { label: "Sending", tone: "accent" };
    case "processing":
      return { label: "Counting", tone: "accent" };
    case "review":
      return { label: "To review", tone: "warn" };
    case "confirmed":
      return { label: "Done", tone: "ok" };
    case "failed":
      return { label: "Failed", tone: "short" };
    default:
      return { label: status, tone: "muted" };
  }
}

export function draftStatus(draft: Draft): { label: string; tone: Tone } {
  switch (draft.status) {
    case "capturing":
      return { label: "In progress", tone: "muted" };
    case "queued":
      return { label: "Waiting for signal", tone: "warn" };
    case "uploading":
      return { label: "Sending", tone: "accent" };
    case "failed":
      return { label: "Not sent", tone: "short" };
  }
}

export const kindLabel = (kind: string) => (kind === "receiving" ? "Delivery check" : "Stock-take");
