"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { ChevronLeft, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountMenu } from "@/components/account/account-menu";
import { SidebarNav } from "./sidebar-nav";

const STORAGE_KEY = "gather:sidebar-collapsed";

function Brand({ collapsed = false }) {
  return (
    <Link
      href="/dashboard"
      aria-label="Gather dashboard"
      className="flex items-center px-2.5 py-1"
    >
      <Image
        src="/gather-logo.png"
        alt=""
        width={28}
        height={28}
        className="size-7 shrink-0"
      />
      <span
        className={`overflow-hidden whitespace-nowrap text-lg font-semibold tracking-tight transition-[opacity,max-width,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? "ml-0 max-w-0 opacity-0" : "ml-2.5 max-w-[140px] opacity-100"
        }`}
      >
        Gather
      </span>
    </Link>
  );
}

// Everything inside the sidebar: brand, nav links, and the org account card at the bottom.
function SidebarContent({ org, onNavigate, collapsed = false }) {
  return (
    <div className="flex h-full flex-col gap-5 p-3">
      <div className="pt-1">
        <Brand collapsed={collapsed} />
      </div>

      <div className="flex-1">
        <p
          aria-hidden={collapsed}
          className={`overflow-hidden px-4 text-xs font-medium tracking-wide text-muted-foreground uppercase transition-[opacity,max-height,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            collapsed ? "mb-0 max-h-0 opacity-0" : "mb-2 max-h-5 opacity-100"
          }`}
        >
          Menu
        </p>
        <SidebarNav onNavigate={onNavigate} collapsed={collapsed} />
      </div>

      <div className="border-t border-border/80 pt-3">
        <AccountMenu account={org} variant="card" collapsed={collapsed} />
      </div>
    </div>
  );
}

// Desktop (lg+): collapsible fixed sidebar (w-64 <-> w-[72px]) synced smoothly with main content.
// Mobile: sticky top bar with a slide-in sheet drawer.
export function DashboardShell({ org, isActive = true, children }) {
  const pathname = usePathname();
  const isStudio = Boolean(
    pathname === "/dashboard/events/new" ||
      pathname?.endsWith("/builder") ||
      pathname?.endsWith("/form") ||
      pathname?.endsWith("/tickets") ||
      pathname?.endsWith("/publish")
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Restore saved collapsed state after hydration (via rAF so React doesn't warn on mount).
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      try {
        if (window.localStorage.getItem(STORAGE_KEY) === "1") {
          setCollapsed(true);
        }
      } catch {
        // ignore storage errors in restricted browsing modes
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Cmd/Ctrl + B toggles the sidebar on desktop.
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-svh bg-background">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r bg-card transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <SidebarContent org={org} collapsed={collapsed} />

        {/* Collapse / expand button anchored on the right edge */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar (⌘B)" : "Collapse sidebar (⌘B)"}
          className="absolute top-6 -right-3.5 z-40 flex size-7 cursor-pointer items-center justify-center rounded-full border border-foreground/10 bg-card text-muted-foreground shadow-[0_4px_12px_-2px_rgba(34,28,27,0.16)] transition-all duration-200 hover:scale-105 hover:border-transparent hover:bg-surface-dark hover:text-surface-dark-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ChevronLeft
            className={`size-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>
      </aside>

      {/* Mobile header + drawer */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur lg:hidden">
        <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <Dialog.Trigger asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Open menu" className="-ml-2 rounded-full">
              <Menu />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
            <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85%] bg-card shadow-xl data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left">
              <Dialog.Title className="sr-only">Dashboard menu</Dialog.Title>
              <Dialog.Description className="sr-only">Navigate the dashboard</Dialog.Description>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close menu" className="absolute top-3.5 right-3 rounded-full">
                  <X />
                </Button>
              </Dialog.Close>
              <SidebarContent org={org} onNavigate={() => setMobileOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Brand />
        <AccountMenu account={org} variant="avatar" avatarSize="size-8" />
      </div>

      {/* Main content shifts smoothly in sync with the sidebar width */}
      <div
        className={`transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        }`}
      >
        {!isActive && (
          <div
            role="alert"
            className="border-b border-destructive/20 bg-destructive/5 px-5 py-3 text-center text-sm text-destructive"
          >
            This organization has been deactivated by the platform admin. You can view your data but can&apos;t
            create or edit events.
          </div>
        )}
        {/* Content fills the space next to the sidebar, so collapsing it gives the page more room
            instead of leaving empty margins. Capped only on very wide monitors. */}
        {isStudio ? (
          <main className="w-full">{children}</main>
        ) : (
          <main className="mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</main>
        )}
      </div>
    </div>
  );
}
