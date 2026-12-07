import { cn } from "@/lib/utils";

export const AUTHOR = { name: "Jonas Gandrup", url: "https://jonasgandrup.com" } as const;

/** The maker's credit: one quiet line, linked to their site. */
export function MadeBy({ className }: { className?: string }) {
  return (
    <p className={cn("text-[0.8125rem] text-muted-foreground", className)}>
      Made by{" "}
      <a
        href={AUTHOR.url}
        target="_blank"
        rel="noopener"
        className="rounded font-medium text-foreground/80 outline-none hover:text-[var(--accent)] hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {AUTHOR.name}
      </a>
    </p>
  );
}
