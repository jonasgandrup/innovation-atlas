"use client";
import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function Segmented<T extends string>({
  value, onChange, options, className, size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { id: T; label: string; title?: string }[];
  className?: string;
  size?: "sm" | "md";
}) {
  const id = useId();
  // a radio group is one stop for Tab; the arrow keys move the choice, as in a native segmented control
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.id === value);
    const next = options[(i + dir + options.length) % options.length];
    onChange(next.id);
    (e.currentTarget.querySelector(`[data-seg="${next.id}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div role="radiogroup" onKeyDown={onKeyDown} className={cn("glass relative flex items-center rounded-full p-1", size === "md" && "w-max", className)}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            data-seg={o.id}
            title={o.title}
            onClick={() => onChange(o.id)}
            className={cn(
              "relative z-0 rounded-full px-4", size === "md" ? "flex-none" : "flex-1", " font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              size === "md" ? "h-9 text-[0.875rem]" : "h-8 px-3 text-[0.8125rem]",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 -z-10 rounded-full bg-[var(--glass-strong)] shadow-[0_1px_3px_rgba(0,0,0,0.15),0_0_0_0.5px_var(--glass-border)] dark:bg-white/[0.16]"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
