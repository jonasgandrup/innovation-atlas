"use client";
import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;
const DialogTitle = ({ className, ...p }: React.ComponentProps<typeof DialogPrimitive.Title>) => (
  <DialogPrimitive.Title className={cn("text-xl font-semibold tracking-tight", className)} {...p} />
);
const DialogDescription = ({ className, ...p }: React.ComponentProps<typeof DialogPrimitive.Description>) => (
  <DialogPrimitive.Description className={cn("text-[0.9375rem] text-muted-foreground", className)} {...p} />
);

/**
 * On iPhone a dialog is a sheet, as in iOS: it slides up from the bottom, leaves a strip of the map showing above
 * it, and its grabber can be dragged down to dismiss it. On larger screens it is a card in the middle.
 */
const PHONE_SHEET = [
  "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0",
  "max-sm:max-h-[calc(100dvh-max(48px,env(safe-area-inset-top)+12px))] max-sm:rounded-t-[28px] max-sm:rounded-b-none",
  "max-sm:border-x-0 max-sm:border-b-0 max-sm:bg-[var(--sheet)] max-sm:backdrop-blur-none",
  "max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=closed]:duration-200",
].join(" ");

/** The sheet's grabber: drag it down (or flick it) to dismiss, as in iOS. */
function Grabber() {
  const close = React.useRef<HTMLButtonElement>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const sheet = e.currentTarget.closest<HTMLElement>("[role=dialog]");
    if (!sheet || e.button !== 0) return;
    const zone = e.currentTarget;
    zone.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    let dy = 0, v = 0, last = y0, t = performance.now();
    const move = (ev: PointerEvent) => {
      dy = Math.max(0, ev.clientY - y0);
      const now = performance.now();
      v = (ev.clientY - last) / Math.max(1, now - t);
      last = ev.clientY;
      t = now;
      sheet.style.transition = "none";
      sheet.style.transform = `translateY(${dy}px)`;
    };
    const up = () => {
      zone.removeEventListener("pointermove", move);
      zone.removeEventListener("pointerup", up);
      zone.removeEventListener("pointercancel", up);
      if (dy > Math.min(160, sheet.offsetHeight * 0.3) || v > 0.6) {
        close.current?.click();
        return;
      }
      sheet.style.transition = "transform 320ms cubic-bezier(0.32,0.72,0,1)";
      sheet.style.transform = "";
    };
    zone.addEventListener("pointermove", move);
    zone.addEventListener("pointerup", up);
    zone.addEventListener("pointercancel", up);
  };
  return (
    <div onPointerDown={onPointerDown} className="absolute inset-x-0 top-0 z-10 hidden h-6 touch-none justify-center pt-1.5 max-sm:flex" aria-hidden>
      <span className="h-[5px] w-9 rounded-full bg-[var(--fill-strong)]" />
      <DialogPrimitive.Close ref={close} tabIndex={-1} className="sr-only" />
    </div>
  );
}

function DialogContent({
  className, children, showClose = true, sheet = true, ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showClose?: boolean;
  /** Present as a sheet on iPhone (off for a dialog with its own phone layout, such as full-screen search). */
  sheet?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        className={cn(
          "glass-strong fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-3xl p-6 shadow-2xl outline-none",
          "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-[0.97] data-[state=open]:zoom-in-[0.94] data-[state=open]:duration-[380ms] data-[state=closed]:duration-150 ease-[cubic-bezier(0.32,0.72,0,1)]",
          sheet && PHONE_SHEET,
          className,
        )}
        {...props}
      >
        {sheet && <Grabber />}
        {children}
        {showClose && (
          <DialogPrimitive.Close className="absolute top-4 right-4 z-10 grid size-8 place-items-center rounded-full bg-[var(--fill)] text-muted-foreground transition hover:bg-[var(--fill-strong)] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none">
            <XIcon className="size-4" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogTitle, DialogDescription };
