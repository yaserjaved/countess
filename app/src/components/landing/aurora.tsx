import { cn } from "@/lib/utils";

/** Soft, slowly drifting light behind a section, over a faint dot grid that fades at the edges.
 *  Monochrome (ink and paper), so the status colours stay the only colours. */
export function Aurora({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_75%,transparent)]", className)}>
      <div className="drift-a absolute -top-[20%] -left-[25%] size-[80vmax] max-h-[900px] max-w-[900px] rounded-full bg-[radial-gradient(closest-side,oklch(0.86_0_0/0.9),transparent)] blur-2xl dark:bg-[radial-gradient(closest-side,oklch(0.32_0_0/0.9),transparent)]" />
      <div className="drift-b absolute -right-[30%] top-[10%] size-[70vmax] max-h-[800px] max-w-[800px] rounded-full bg-[radial-gradient(closest-side,oklch(0.9_0_0/0.8),transparent)] blur-2xl dark:bg-[radial-gradient(closest-side,oklch(0.26_0_0/0.9),transparent)]" />
      <div className="absolute inset-0 bg-[radial-gradient(oklch(0_0_0/0.09)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_50%_30%,black,transparent_70%)] dark:bg-[radial-gradient(oklch(1_0_0/0.1)_1px,transparent_1px)]" />
    </div>
  );
}
