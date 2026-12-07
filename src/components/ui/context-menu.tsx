"use client";
import * as React from "react";
import { ContextMenu as Menu } from "radix-ui";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// A context menu as on a Mac (right-click: the row under the pointer turns blue) and on iPhone (long-press:
// grey rows, symbols on the right). Built on Radix, so it is reachable and readable without a mouse.

const panel =
  "glass-strong z-[60] min-w-[230px] max-w-[300px] overflow-hidden rounded-[14px] p-1 text-[0.875rem] shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 origin-[var(--radix-context-menu-content-transform-origin)]";
const row =
  "relative flex h-9 cursor-default items-center gap-3 rounded-[9px] px-2.5 outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-[var(--accent)] data-[highlighted]:text-white pointer-coarse:h-11 pointer-coarse:text-[1rem] pointer-coarse:data-[highlighted]:bg-[var(--fill-strong)] pointer-coarse:data-[highlighted]:text-foreground [&_svg]:size-4 [&_svg]:shrink-0";

const ContextMenu = Menu.Root;
const ContextMenuTrigger = Menu.Trigger;
const ContextMenuSub = Menu.Sub;

function ContextMenuContent({ className, ...props }: React.ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content collisionPadding={8} className={cn(panel, className)} {...props} />
    </Menu.Portal>
  );
}

function ContextMenuItem({ className, icon, destructive, children, ...props }: React.ComponentProps<typeof Menu.Item> & { icon?: React.ReactNode; destructive?: boolean }) {
  return (
    <Menu.Item className={cn(row, destructive && "text-[#ff3b30] dark:text-[#ff453a] data-[highlighted]:bg-[#ff3b30] pointer-coarse:data-[highlighted]:text-[#ff3b30]", className)} {...props}>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {icon}
    </Menu.Item>
  );
}

function ContextMenuCheckboxItem({ className, children, ...props }: React.ComponentProps<typeof Menu.CheckboxItem>) {
  return (
    <Menu.CheckboxItem className={cn(row, "pl-8", className)} {...props}>
      <Menu.ItemIndicator className="absolute left-2.5">
        <Check />
      </Menu.ItemIndicator>
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </Menu.CheckboxItem>
  );
}

function ContextMenuSubTrigger({ className, icon, children, ...props }: React.ComponentProps<typeof Menu.SubTrigger> & { icon?: React.ReactNode }) {
  return (
    <Menu.SubTrigger className={cn(row, "data-[state=open]:bg-[var(--fill-strong)]", className)} {...props}>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {icon}
      <ChevronRight className="opacity-60" />
    </Menu.SubTrigger>
  );
}

function ContextMenuSubContent({ className, ...props }: React.ComponentProps<typeof Menu.SubContent>) {
  return (
    <Menu.Portal>
      <Menu.SubContent collisionPadding={8} className={cn(panel, className)} {...props} />
    </Menu.Portal>
  );
}

function ContextMenuLabel({ className, ...props }: React.ComponentProps<typeof Menu.Label>) {
  return <Menu.Label className={cn("truncate px-2.5 pt-1.5 pb-1 text-[0.75rem] font-semibold text-muted-foreground", className)} {...props} />;
}

function ContextMenuSeparator({ className, ...props }: React.ComponentProps<typeof Menu.Separator>) {
  return <Menu.Separator className={cn("mx-2.5 my-1 h-px bg-[var(--hairline)]", className)} {...props} />;
}

export {
  ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuCheckboxItem,
  ContextMenuSub, ContextMenuSubTrigger, ContextMenuSubContent, ContextMenuLabel, ContextMenuSeparator,
};
