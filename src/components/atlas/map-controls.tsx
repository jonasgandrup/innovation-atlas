"use client";
import { Minus, Plus, Maximize2, Navigation, Shuffle, Waypoints } from "lucide-react";
import { cn } from "@/lib/utils";

export function MapControls({ className, onZoomIn, onZoomOut, onReset, journeys, onJourneys, onSurprise, onNear, nearOn }: { className?: string; onZoomIn: () => void; onZoomOut: () => void; onReset: () => void; journeys: boolean; onJourneys: () => void; onSurprise?: () => void; onNear?: () => void; nearOn?: boolean }) {
  const btn = "grid size-10 place-items-center text-foreground/80 transition-colors hover:bg-[var(--glass-hover)] hover:text-foreground outline-none focus-visible:bg-[var(--glass-hover)] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset";
  return (
    <div className={cn("absolute z-10 flex flex-col gap-2 transition-[right] duration-300", className)}>
    {onSurprise && (
      <button onClick={onSurprise} aria-label="Surprise me: open a random innovation" title="Surprise me" className="glass grid size-10 place-items-center rounded-2xl text-foreground/80 outline-none hover:bg-[var(--glass-hover)] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Shuffle className="size-4" />
      </button>
    )}
    {onNear && (
      <button
        onClick={onNear}
        aria-label="What happened near you"
        title="Near you (L)"
        className="glass grid size-10 place-items-center rounded-2xl text-foreground/80 outline-none hover:bg-[var(--glass-hover)] hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Navigation className={cn("size-4", nearOn && "fill-current text-[var(--accent)]")} />
      </button>
    )}
    <button
      onClick={onJourneys}
      aria-pressed={journeys}
      aria-label="Show journeys from heritage to where the work happened"
      title="Journeys: heritage → where it happened"
      className={cn("grid size-10 place-items-center rounded-2xl transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", journeys ? "bg-[var(--accent)] text-white shadow-lg" : "glass text-foreground/80 hover:bg-[var(--glass-hover)] hover:text-foreground")}
    >
      <Waypoints className="size-4" />
    </button>
    <div className="glass flex flex-col overflow-hidden rounded-2xl">
      <button className={btn} onClick={onZoomIn} aria-label="Zoom in"><Plus className="size-4" /></button>
      <span className="mx-2 h-px bg-[var(--hairline)]" />
      <button className={btn} onClick={onZoomOut} aria-label="Zoom out"><Minus className="size-4" /></button>
      <span className="mx-2 h-px bg-[var(--hairline)]" />
      <button className={btn} onClick={onReset} aria-label="Show whole world"><Maximize2 className="size-3.5" /></button>
    </div>
    </div>
  );
}
