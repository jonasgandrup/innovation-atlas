"use client";
import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

function Slider({
  className, value, defaultValue, thumbLabels, valueText, ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & {
  thumbLabels?: string[];
  /** What a screen reader hears for a thumb's value (a year, not the slider's internal number). */
  valueText?: (v: number) => string;
}) {
  const values = value ?? defaultValue ?? [0];
  return (
    <SliderPrimitive.Root
      value={value}
      defaultValue={defaultValue}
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
          className="block size-5 rounded-full border border-black/5 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3),0_0_0_0.5px_rgba(0,0,0,0.08)] transition-[box-shadow,transform] outline-none hover:scale-105 focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-110"
        />
      ))}
    </SliderPrimitive.Root>
  );
}

export { Slider };
