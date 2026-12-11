"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./nav-items";

// Sidebar links with the current page highlighted.
// Uses constant left padding (px-4) so icons stay anchored with zero horizontal jump
// while labels smoothly fade and collapse. Shows hover tooltips when collapsed.
export function SidebarNav({ onNavigate, collapsed = false }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="space-y-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            aria-label={collapsed ? label : undefined}
            className={`group relative flex h-10 items-center rounded-xl px-4 text-sm transition-colors duration-200 ${
              active
                ? "bg-surface-dark font-medium text-surface-dark-foreground shadow-xs"
                : "text-foreground/70 hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icon className="size-4 shrink-0" />
            <span
              className={`overflow-hidden whitespace-nowrap transition-[opacity,max-width,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[160px] opacity-100"
              }`}
            >
              {label}
            </span>

            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 whitespace-nowrap rounded-lg bg-surface-dark px-2.5 py-1.5 text-xs font-medium text-surface-dark-foreground opacity-0 shadow-lg ring-1 ring-white/10 transition-[opacity,transform] duration-200 ease-out group-hover:translate-x-0 group-hover:opacity-100"
              >
                {label}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
