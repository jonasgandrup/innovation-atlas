"use client";
import { useRef, useState, type ReactNode } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Copies text, falling back to a hidden textarea where the async clipboard is blocked (sandboxed frames). */
export async function copyText(text: string, input: HTMLInputElement | null = null) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!input) return false;
    input.select();
    try { return document.execCommand("copy"); } catch { return false; }
  }
}

/**
 * A link to the current view (filters, time range, view mode and, optionally, the open innovation).
 * Shows the URL in a field as well as copying it, so it still works where the clipboard is blocked.
 */
export function SharePopover({
  getUrl, label, variant = "glass", size = "icon", side = "bottom", align = "end", title, trigger, className, note = "Opens with the same view, filters and time range.",
}: {
  className?: string;
  getUrl: () => string;
  label: string;
  variant?: "glass" | "ghost" | "subtle";
  size?: "icon" | "icon-sm";
  side?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Title for the system share sheet. */
  title?: string;
  /** Replaces the default link button. */
  trigger?: ReactNode;
  note?: string;
}) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState<null | boolean>(null);
  const input = useRef<HTMLInputElement>(null);
  return (
    <Popover
      onOpenChange={(o) => {
        if (!o) return;
        const u = getUrl();
        setUrl(u);
        setCopied(null);
        requestAnimationFrame(() => copyText(u, input.current).then(setCopied));
      }}
    >
      <PopoverTrigger
        asChild
        onClick={(e) => {
          // phones and tablets: the system share sheet, as in any Apple app
          if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
            e.preventDefault();
            navigator.share({ title: title ?? document.title, url: getUrl() }).catch(() => {});
          }
        }}
      >
        {trigger ?? (
          <Button variant={variant} size={size} aria-label={label} title={label} className={className}>
            <Link2 className={size === "icon-sm" ? "size-4" : undefined} />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-80" side={side} align={align} onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="px-1.5 pt-1">
          <div className="flex items-center gap-1.5 text-[0.875rem] font-semibold">
            {copied ? <Check className="size-4 text-[#30a14e] dark:text-[#32d74b]" /> : <Link2 className="size-4" />}
            {copied ? "Link copied" : label}
          </div>
          <p className="mt-0.5 text-[0.75rem] text-muted-foreground">{note}</p>
          <div className="mt-2.5 flex items-center gap-1.5">
            <input
              ref={input}
              readOnly
              value={url}
              className="h-8 min-w-0 flex-1 rounded-lg bg-[var(--fill)] px-2.5 text-[0.75rem] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              aria-label="Link"
            />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => copyText(url, input.current).then(setCopied)}
              aria-label="Copy link"
              className={cn(copied && "text-foreground")}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
          </div>
          {copied === false && <p className="mt-1.5 text-[0.75rem] text-muted-foreground">Select the link and copy it.</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
