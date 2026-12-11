import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "./mobile-menu";
import { AccountActions } from "./account-actions";

export const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#faq", label: "FAQ" },
];

export function Logo({ className = "" }) {
  return (
    <Link href="/" className={`flex items-center gap-2 ${className}`}>
      <Image src="/gather-logo.png" alt="" width={32} height={32} />
      <span className="text-lg font-semibold tracking-tight">Gather</span>
    </Link>
  );
}

// Transparent header. On the home page it sits inside the hero panel,
// so the header and hero read as one piece.
export function SiteHeader({ className = "", account = null }) {
  return (
    <header className={className}>
      <div className="flex h-20 items-center justify-between px-6 sm:px-10">
        <Logo />
        <nav className="hidden items-center gap-1 rounded-full bg-card/60 p-1 text-sm text-foreground/70 backdrop-blur md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-4 py-1.5 transition-colors hover:bg-card hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {account ? (
            <AccountActions account={account} />
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                size="lg"
                className="hidden rounded-full bg-card/60 px-4 backdrop-blur hover:bg-card sm:inline-flex"
              >
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="lg" className="rounded-full px-4">
                <Link href="/signup">Get started</Link>
              </Button>
            </>
          )}
          <MobileMenu links={NAV_LINKS} account={account} />
        </div>
      </div>
    </header>
  );
}
