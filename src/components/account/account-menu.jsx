"use client";

import Link from "next/link";
import { useTransition } from "react";
import { ChevronsUpDown, LayoutDashboard, Loader2, LogOut, Settings } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout } from "@/lib/actions/auth";

function initials(name = "") {
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "?";
}

// Org logo, or vermilion initials when there's no logo. `account` = { name, email, logo_url }.
export function OrgAvatar({ account, className = "size-9" }) {
  return (
    <Avatar className={className}>
      {account.logo_url && <AvatarImage src={account.logo_url} alt="" />}
      <AvatarFallback className="bg-primary text-sm font-semibold tracking-tight text-primary-foreground">
        {initials(account.name)}
      </AvatarFallback>
    </Avatar>
  );
}

const MENU_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

// ONE shared account menu (only the trigger differs; the menu is identical everywhere):
//   variant="avatar" -> round avatar trigger (home page header & mobile top bar)
//   variant="card"   -> full-width org row trigger (dashboard sidebar, opens cleanly upward)
export function AccountMenu({ account, variant = "avatar", avatarSize = "size-11", collapsed = false }) {
  const [isPending, startTransition] = useTransition();
  const isCard = variant === "card";

  return (
    <DropdownMenu>
      {isCard ? (
        <DropdownMenuTrigger
          aria-label={collapsed ? `${account.name} account menu` : undefined}
          title={collapsed ? account.name : undefined}
          className="group flex w-full cursor-pointer items-center rounded-xl border border-transparent p-1.5 text-left transition-colors outline-none hover:border-foreground/[0.08] hover:bg-background focus-visible:ring-2 focus-visible:ring-primary/30 data-[state=open]:border-foreground/[0.08] data-[state=open]:bg-background"
        >
          <OrgAvatar account={account} className="size-9 shrink-0 ring-1 ring-white/20 ring-inset" />
          <div
            className={`min-w-0 flex-1 overflow-hidden leading-snug transition-[opacity,max-width,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[160px] opacity-100"
            }`}
          >
            <p className="truncate text-sm font-medium text-foreground">{account.name}</p>
            <p className="truncate text-xs text-muted-foreground">{account.email}</p>
          </div>
          <ChevronsUpDown
            className={`size-4 shrink-0 text-muted-foreground/70 transition-[opacity,width,margin,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-foreground ${
              collapsed ? "ml-0 w-0 opacity-0" : "ml-2 opacity-100"
            }`}
          />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger
          aria-label="Open account menu"
          className="group relative cursor-pointer rounded-full shadow-[0_6px_18px_-6px_rgba(34,28,27,0.35)] transition-[transform,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:scale-105 hover:shadow-[0_10px_24px_-8px_rgba(34,28,27,0.45)] focus-visible:shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_35%,transparent)] data-[state=open]:scale-105"
        >
          <OrgAvatar account={account} className={avatarSize} />
        </DropdownMenuTrigger>
      )}

      <DropdownMenuContent
        side={isCard ? (collapsed ? "right" : "top") : "bottom"}
        align={isCard ? (collapsed ? "end" : "start") : "end"}
        sideOffset={collapsed ? 12 : 8}
        className="w-64"
        // Don't move focus back to the trigger on close: avoids a leftover focus ring after clicking.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DropdownMenuLabel className="flex items-center gap-3 px-2.5 py-2.5">
          <OrgAvatar account={account} className="size-10" />
          <div className="min-w-0 leading-snug">
            <p className="truncate text-sm font-semibold text-foreground">{account.name}</p>
            {account.email !== account.name && (
              <p className="truncate text-xs font-normal text-muted-foreground">{account.email}</p>
            )}
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {MENU_LINKS.map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild>
            <Link href={href}>
              <Icon /> {label}
            </Link>
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          disabled={isPending}
          onSelect={(event) => {
            event.preventDefault(); // keep the menu open while logging out
            startTransition(() => logout());
          }}
        >
          {isPending ? <Loader2 className="animate-spin" /> : <LogOut />}
          {isPending ? "Logging out..." : "Log out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
