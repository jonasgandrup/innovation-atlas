"use client";
import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import { SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return <CommandPrimitive className={cn("flex h-full w-full flex-col overflow-hidden", className)} {...props} />;
}

/** The search field. On iPhone it is a grey rounded field with Cancel beside it, as in any iOS search. */
function CommandInput({ className, cancel, ...props }: React.ComponentProps<typeof CommandPrimitive.Input> & { cancel?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-[var(--hairline)] px-5 max-sm:border-0 max-sm:px-4 max-sm:pt-[max(12px,env(safe-area-inset-top))] max-sm:pb-2">
      <div className="flex min-w-0 flex-1 items-center gap-3 max-sm:h-10 max-sm:gap-2 max-sm:rounded-[11px] max-sm:bg-[var(--fill-strong)] max-sm:px-2.5">
        <SearchIcon className="size-5 shrink-0 text-muted-foreground max-sm:size-[18px]" />
        <CommandPrimitive.Input
          className={cn("h-14 w-full bg-transparent text-[1.0625rem] outline-none placeholder:text-muted-foreground max-sm:h-10", className)}
          {...props}
        />
      </div>
      {cancel}
    </div>
  );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return <CommandPrimitive.List className={cn("max-h-[min(60vh,520px)] max-sm:max-h-none max-sm:flex-1 max-sm:px-1 scroll-py-2 overflow-x-hidden overflow-y-auto overscroll-contain p-2", className)} {...props} />;
}

function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className="py-10 text-center text-[0.9375rem] text-muted-foreground" {...props} />;
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      className={cn("[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[0.75rem] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground max-sm:[&_[cmdk-group-heading]]:pt-5 max-sm:[&_[cmdk-group-heading]]:text-[1.25rem] max-sm:[&_[cmdk-group-heading]]:font-bold max-sm:[&_[cmdk-group-heading]]:tracking-[-0.02em] max-sm:[&_[cmdk-group-heading]]:text-foreground", className)}
      {...props}
    />
  );
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn("relative flex cursor-default items-center gap-3 rounded-xl px-3 py-2.5 text-[0.9375rem] outline-none select-none data-[selected=true]:bg-[var(--fill-strong)] pointer-coarse:data-[selected=true]:bg-transparent pointer-coarse:active:bg-[var(--fill-strong)] data-[disabled=true]:opacity-50", className)}
      {...props}
    />
  );
}

export { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem };
