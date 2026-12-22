"use client";

import type { ReactNode } from "react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

/** A bottom sheet: swipe down to close, content scrolls, footer stays in reach.
 *  Solid, not glass: in WebKit a backdrop-filter in the sheet let the page paint over the counts
 *  people are correcting. The page behind is dimmed instead. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <Drawer open={open} onOpenChange={(next) => onOpenChange(next)} showSwipeHandle>
      <DrawerContent
        className={cn(
          "mx-auto max-w-lg rounded-t-[28px] border-border bg-popover [--drawer-content-max-height:calc(100dvh-env(safe-area-inset-top)-12px)]",
          className,
        )}
      >
        <div className="px-screen shrink-0 pt-2 pb-3">
          <DrawerTitle className="text-[22px] leading-tight font-normal tracking-[-0.03em] text-balance">{title}</DrawerTitle>
          {description && (
            <DrawerDescription className="mt-0.5 text-[15px] text-muted-foreground">{description}</DrawerDescription>
          )}
        </div>
        <div className="px-screen min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">{children}</div>
        {footer && (
          <div className="px-screen shrink-0 border-t border-border pt-3" style={{ paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
            {footer}
          </div>
        )}
        {!footer && <div className="shrink-0" style={{ height: "env(safe-area-inset-bottom)" }} />}
      </DrawerContent>
    </Drawer>
  );
}
