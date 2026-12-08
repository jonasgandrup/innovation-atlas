"use client";
import { History, MousePointerClick, Route, Waypoints } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { fmtInt } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MadeBy } from "./made-by";

const KEY = "innovation-atlas:intro-seen";

/** True once the visitor has closed the intro (remembered per browser when storage is available). */
export function introSeen() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

const STEPS = [
  { icon: MousePointerClick, title: "Every dot is a person", body: "Coloured by heritage. Select one to see what they made and where life took them." },
  { icon: Waypoints, title: "Watch them move", body: "Switch between heritage, birthplace and where the work happened, and the dots travel." },
  { icon: History, title: "3.3 million years", body: "Drag the timeline from the first stone tools to today, or press play." },
  { icon: Route, title: "Take a tour", body: "Short stories with a guide, from the first printed books to the space age." },
];

export function IntroDialog({
  open, onOpenChange, total, people, onSurprise, onTours,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  total: number;
  people: number;
  onSurprise: () => void;
  onTours: () => void;
}) {
  const seen = () => { try { localStorage.setItem(KEY, "1"); } catch {} };
  const close = (o: boolean) => {
    if (!o) seen();
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      {/* laid out like a What's New sheet: centred title, tinted symbols, one Continue button */}
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] max-w-[440px] flex-col overflow-hidden p-0"
        showClose={false}
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
      >
        {/* on a small screen the list scrolls under a soft edge rather than stopping mid-line */}
        <div className="thin-scroll overflow-y-auto px-8 pt-10 pb-6 [mask-image:linear-gradient(to_bottom,#000_calc(100%-24px),transparent)] sm:px-10">
          <DialogPrimitive.Title className="text-center font-display text-[1.875rem] leading-[1.1] font-bold tracking-[-0.025em] [text-wrap:balance]">
            Welcome to Innovation Atlas
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mx-auto mt-3 max-w-[34ch] text-center text-[0.9375rem] leading-snug text-muted-foreground [text-wrap:pretty]">
            {fmtInt(total)} inventions and discoveries, and the {fmtInt(people)} people and cultures credited with them, on one map.
          </DialogPrimitive.Description>
          <ul className="mt-8 space-y-5">
            {STEPS.map((s) => (
              <li key={s.title} className="flex items-start gap-4">
                <s.icon className="mt-0.5 size-7 shrink-0 text-[var(--accent)]" strokeWidth={1.6} aria-hidden />
                <span>
                  <span className="block text-[0.9375rem] leading-snug font-semibold">{s.title}</span>
                  <span className="block text-[0.875rem] leading-snug text-muted-foreground">{s.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="px-8 pt-2 pb-7 sm:px-10">
          <Button onClick={() => close(false)} className="h-12 w-full text-[1rem] font-semibold">
            Continue
          </Button>
          <div className="mt-3 flex justify-center gap-6 text-[0.875rem] font-medium text-[var(--accent)]">
            <button className="rounded outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { seen(); onTours(); }}>Take a tour</button>
            <button className="rounded outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { seen(); onSurprise(); }}>Surprise me</button>
          </div>
          <MadeBy className="mt-5 text-center text-[0.75rem]" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
