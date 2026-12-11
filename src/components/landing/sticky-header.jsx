"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "./mobile-menu";
import { Logo, NAV_LINKS } from "./site-header";
import { AccountActions } from "./account-actions";

const SECTION_IDS = NAV_LINKS.map((link) => link.href.slice(1));

// Single unified sticky header:
// - Uses dedicated opacity-faded backdrop layers so backdrop-blur never snaps
//   in either direction (scrolling down OR scrolling back up to the hero).
// - Gently tucks into a floating glass pill with hysteresis so it never flickers.
// `account` is null for visitors, or { name, email, logo_url } when an organization is logged in.
export function StickyHeader({ account = null }) {
  const [scrolled, setScrolled] = useState(false);
  const [activeHash, setActiveHash] = useState("");

  useEffect(() => {
    let ticking = false;

    const update = () => {
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > 16 : y > 40));

      let current = "";
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 240) {
          current = `#${id}`;
        }
      }
      setActiveHash(current);
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    const rafId = requestAnimationFrame(update);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div
      className={`fixed inset-x-0 top-0 z-40 px-4 pt-3 transition-transform duration-400 ease-[cubic-bezier(0.25,1,0.5,1)] sm:px-6 ${
        scrolled ? "translate-y-0.5" : "translate-y-0"
      }`}
    >
      <header
        className={`relative mx-auto flex items-center justify-between transition-[max-width,height,padding] duration-400 ease-[cubic-bezier(0.25,1,0.5,1)] ${
          scrolled ? "h-14 max-w-5xl pl-5 pr-2" : "h-16 max-w-7xl px-2 sm:px-4"
        }`}
      >
        {/* Outer floating glass pill — fades opacity+scale so backdrop-blur never snaps */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 -z-10 rounded-full border border-foreground/[0.08] bg-card/85 shadow-[0_12px_34px_-12px_rgba(34,28,27,0.22)] backdrop-blur-xl transition-[opacity,transform] duration-400 ease-[cubic-bezier(0.25,1,0.5,1)] ${
            scrolled ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"
          }`}
        />

        <Logo className="transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] hover:scale-[1.03]" />

        <nav
          aria-label="Primary"
          className="relative hidden items-center gap-1 rounded-full p-1 text-sm md:flex"
        >
          {/* Inner nav frosted pill — cross-fades cleanly out when outer glass pill takes over */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 -z-10 rounded-full border border-foreground/[0.06] bg-card/65 shadow-[0_2px_10px_-4px_rgba(34,28,27,0.08)] backdrop-blur-md transition-opacity duration-300 ease-out ${
              scrolled ? "opacity-0" : "opacity-100"
            }`}
          />

          {NAV_LINKS.map((link) => {
            const active = activeHash === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={active ? "location" : undefined}
                className={`rounded-full px-4 py-1.5 transition-colors duration-250 ${
                  active
                    ? "bg-surface-dark font-medium text-surface-dark-foreground shadow-xs"
                    : scrolled
                      ? "text-foreground/70 hover:bg-foreground/[0.06] hover:text-foreground"
                      : "text-foreground/75 hover:bg-card/90 hover:text-foreground"
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {account ? (
            <AccountActions account={account} />
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                className="relative hidden h-10 overflow-hidden rounded-full px-4 text-sm hover:bg-foreground/[0.06] sm:inline-flex"
              >
                <Link href="/login">
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 -z-10 rounded-full bg-card/65 backdrop-blur-md transition-opacity duration-300 ease-out ${
                      scrolled ? "opacity-0" : "opacity-100"
                    }`}
                  />
                  Log in
                </Link>
              </Button>
              <Button
                asChild
                className="group h-10 rounded-full px-4 text-sm shadow-xs transition-colors duration-250 hover:bg-primary-hover sm:px-5"
              >
                <Link href="/signup">
                  Get started
                  <ArrowRight
                    data-icon="inline-end"
                    className="transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:translate-x-0.5"
                  />
                </Link>
              </Button>
            </>
          )}
          <MobileMenu links={NAV_LINKS} account={account} />
        </div>
      </header>
    </div>
  );
}
