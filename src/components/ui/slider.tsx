"use client";
import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

function Slider({
  className, value, defaultValue, thumbLabels, valueText, bubble, onValueChange, onValueCommit, min = 0, max = 100, ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & {
  thumbLabels?: string[];
  /** What a screen reader hears for a thumb's value (a year, not the slider's internal number). */
  valueText?: (v: number) => string;
  /** A value shown in a bubble above the thumb while it moves, as in iOS. */
  bubble?: (v: number) => string;
}) {
  const values = value ?? defaultValue ?? [0];
  // the thumb that is moving, and a timer to let its bubble go once it stops
  const [active, setActive] = React.useState<number | null>(null);
  const hide = React.useRef(0);
  React.useEffect(() => () => window.clearTimeout(hide.current), []);
  return (
    <SliderPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      min={min}
      max={max}
      onValueChange={(v) => {
        if (bubble) {
          const i = v.findIndex((x, j) => x !== values[j]);
          if (i >= 0) setActive(i);
          window.clearTimeout(hide.current);
        }
        onValueChange?.(v);
      }}
      onValueCommit={(v) => {
        if (bubble) hide.current = window.setTimeout(() => setActive(null), 700);
        onValueCommit?.(v);
      }}
      className={cn("relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50", className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-[var(--fill-strong)]">
        <SliderPrimitive.Range className="absolute h-full bg-[var(--accent)]" />
      </SliderPrimitive.Track>
      {values.map((_, i) => (
        <SliderPrimitive.Thumb
          key={i}
          aria-label={thumbLabels?.[i]}
          aria-valuetext={valueText ? valueText(values[i]) : undefined}
          className="relative block size-5 rounded-full border border-black/5 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3),0_0_0_0.5px_rgba(0,0,0,0.08)] transition-[box-shadow,transform] outline-none hover:scale-105 focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-110"
        >
          {bubble && active === i && (
            // leans in from the ends so it never leaves the track's width
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-full left-1/2 mb-2.5"
              style={{ transform: `translateX(-${((values[i] - min) / (max - min || 1)) * 100}%)` }}
            >
              <span className="glass-strong block rounded-full px-2.5 py-1 text-[0.75rem] font-semibold whitespace-nowrap text-foreground shadow-lg tabular animate-in fade-in-0 zoom-in-90 duration-150">
                {bubble(values[i])}
              </span>
            </span>
          )}
        </SliderPrimitive.Thumb>
      ))}
    </SliderPrimitive.Root>
  );
}

export { Slider };
