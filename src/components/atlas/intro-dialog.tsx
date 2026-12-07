"use client";
import { History, MousePointerClick, Route, Shuffle, Waypoints } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { GROUPS } from "@/lib/taxonomy";
import { fmtInt } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const KEY = "innovation-atlas:intro-seen";

/** True once the visitor has closed the intro (remembered per browser when storage is available). */
export function introSeen() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

const STEPS = [
  { icon: MousePointerClick, title: "Every dot is a person", body: "Coloured by heritage. Select one to meet the people behind an invention and trace their journey." },
  { icon: Waypoints, title: "Watch them move", body: "Switch between heritage, birthplace and where the work happened, and the dots travel." },
  { icon: History, title: "3.3 million years", body: "Drag the timeline from the first stone tools to today, or press play." },
  { icon: Route, title: "Take a tour", body: "Short guided stories, from the first stone tools to the space age. Or open any place to see who came there." },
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
  const close = (o: boolean) => {
    if (!o) try { localStorage.setItem(KEY, "1"); } catch {}
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-[460px] overflow-hidden p-0" showClose={false}>
        <div className="relative px-7 pt-8 pb-6 sm:px-8">
          <div className="flex gap-1.5" aria-hidden>
            {GROUPS.map((g) => (
              <span key={g.id} className="size-2.5 rounded-full" style={{ background: `var(--g-${g.id})` }} />
            ))}
          </div>
          <DialogPrimitive.Title className="mt-4 font-display text-[32px] leading-[1.05] font-semibold tracking-[-0.03em] [text-wrap:balance]">
            Where human ingenuity comes from
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
            {fmtInt(total)} inventions and discoveries, and the {fmtInt(people)} people and cultures credited with them, on one map.
          </DialogPrimitive.Description>
          <ul className="mt-6 space-y-4">
            {STEPS.map((s) => (
              <li key={s.title} className="flex gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--fill)]">
                  <s.icon className="size-[18px]" aria-hidden />
                </span>
                <span>
                  <span className="block text-[15px] leading-snug font-semibold">{s.title}</span>
                  <span className="block text-[14px] leading-snug text-muted-foreground">{s.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--hairline)] bg-[var(--fill)] px-7 py-4 sm:flex-row sm:justify-end sm:px-8">
          <Button variant="ghost" onClick={() => { try { localStorage.setItem(KEY, "1"); } catch {} onSurprise(); }} className="gap-2">
            <Shuffle className="size-4" /> Surprise me
          </Button>
          <Button variant="subtle" onClick={() => { try { localStorage.setItem(KEY, "1"); } catch {} onTours(); }} className="gap-2">
            <Route className="size-4" /> Take a tour
          </Button>
          <Button onClick={() => close(false)} autoFocus className="px-6">
            Start exploring
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
