"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { ArrowRight, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrgAvatar } from "@/components/account/account-menu";
import { logout } from "@/lib/actions/auth";

// Slide-in vertical menu for phones and small tablets (hidden from md up).
// Built on Radix Dialog, so it traps focus, closes on Esc / outside click,
// and locks page scroll while open.
export function MobileMenu({ links, account = null }) {
  const [open, setOpen] = useState(false);
  const pendingSection = useRef(null); // e.g. "#features", scrolled to after the menu closes
  const close = () => setOpen(false);

  // The dialog locks page scroll while open, so jumping to a section must wait
  // until it has closed. Radix calls onCloseAutoFocus right after closing.
  const goToSection = (event, href) => {
    event.preventDefault();
    pendingSection.current = href;
    close();
  };
  const handleCloseAutoFocus = (event) => {
    const href = pendingSection.current;
    if (!href) return;
    event.preventDefault(); // don't jump focus back to the menu button
    pendingSection.current = null;
    document.querySelector(href)?.scrollIntoView({ behavior: "smooth" });
    history.replaceState(null, "", href);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label="Open menu"
          className="rounded-full bg-card/60 backdrop-blur hover:bg-card md:hidden"
        >
          <Menu />
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onCloseAutoFocus={handleCloseAutoFocus}
          className="fixed inset-y-0 right-0 z-50 flex w-[82%] max-w-xs flex-col bg-background p-6 shadow-xl data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold">Menu</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Close menu" className="rounded-full">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Site navigation</Dialog.Description>

          <nav className="mt-8 flex flex-col">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(event) => goToSection(event, link.href)}
                className="border-b py-4 font-display text-3xl transition-colors hover:text-primary"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {account ? (
            <div className="mt-auto space-y-3">
              <div className="flex items-center gap-3 rounded-2xl border bg-card p-3">
                <OrgAvatar account={account} className="size-10" />
                <div className="min-w-0 text-sm leading-tight">
                  <p className="truncate font-medium">{account.name}</p>
                  <p className="truncate text-muted-foreground">{account.email}</p>
                </div>
              </div>
              <Button asChild size="lg" className="h-11 w-full rounded-full text-base">
                <Link href="/dashboard" onClick={close}>
                  <LayoutDashboard data-icon="inline-start" /> Go to dashboard
                </Link>
              </Button>
              <form action={logout}>
                <Button
                  type="submit"
                  variant="outline"
                  size="lg"
                  className="h-11 w-full rounded-full text-base"
                >
                  <LogOut data-icon="inline-start" /> Log out
                </Button>
              </form>
            </div>
          ) : (
            <div className="mt-auto flex flex-col gap-3">
              <Button asChild variant="outline" size="lg" className="h-11 rounded-full text-base">
                <Link href="/login" onClick={close}>
                  Log in
                </Link>
              </Button>
              <Button asChild size="lg" className="h-11 rounded-full text-base">
                <Link href="/signup" onClick={close}>
                  Get started <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
