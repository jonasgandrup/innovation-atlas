import { cn } from "@/lib/utils";
export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[var(--fill-strong)] px-1.5 font-sans text-[0.6875rem] font-medium text-muted-foreground", className)} {...props} />;
}
