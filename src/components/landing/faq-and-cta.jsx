import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "./reveal";

const CTA_COLOR = "#cd3b16"; // matches the left edge of public/cta-banner.jpg

const FAQS = [
  {
    q: "Does it cost anything to register for an event?",
    a: "No. Every registration on Gather is free, so there's no payment step for attendees.",
  },
  {
    q: "Do attendees need an account?",
    a: "No. They open your event link, pick a ticket, fill in the form and they're registered.",
  },
  {
    q: "What happens when seats run out?",
    a: "Registrations for that ticket type stop on their own. The same happens when your registration end date passes.",
  },
  {
    q: "Can I change the page after publishing?",
    a: "Yes. Edit the page, form or tickets at any time, unpublish the event, or close registrations early.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-24 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="text-sm font-medium text-primary">FAQ</p>
          <h2 className="mt-2 font-display text-4xl leading-tight sm:text-5xl">Questions, answered</h2>
        </div>
        <div className="divide-y rounded-2xl border bg-card">
          {FAQS.map((item) => (
            <details key={item.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {item.q}
                <Plus className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="px-5 pb-24 pt-4 sm:pb-28">
      <Reveal className="mx-auto max-w-6xl drop-shadow-[0_24px_48px_rgba(34,28,27,0.22)]">
        <div
          className="ticket relative overflow-hidden rounded-[2rem] text-primary-foreground ring-1 ring-inset ring-white/15"
          style={{ backgroundColor: CTA_COLOR }}
        >
          {/* Full-bleed 3D ticket illustration anchored to the right on md+ */}
          <div className="pointer-events-none absolute inset-0 hidden md:block">
            <Image
              src="/cta-banner.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 1152px, 100vw"
              className="object-cover object-right"
            />
            {/* Smooth vermilion wash on the left keeps typography crisp at every width */}
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to right, ${CTA_COLOR} 0%, ${CTA_COLOR}f2 44%, ${CTA_COLOR}66 64%, transparent 80%)`,
              }}
            />
          </div>

          {/* Copy + actions */}
          <div className="relative z-10 max-w-xl px-8 py-12 sm:px-14 sm:py-16 lg:py-20">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-primary-foreground/95 backdrop-blur-sm">
              <span className="size-1.5 rounded-full bg-primary-foreground" />
              Free to start · No code needed
            </span>

            <h2 className="mt-5 text-balance font-display text-4xl leading-[1.04] tracking-tight sm:text-5xl">
              Your next event deserves better than a spreadsheet.
            </h2>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
              Publish your event page in minutes, cap seats by ticket tier, and send instant QR
              confirmations to every attendee.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="group h-12 rounded-full bg-surface-dark px-7 text-base text-surface-dark-foreground shadow-lg transition-colors hover:bg-surface-dark/90"
              >
                <Link href="/signup">
                  Start for free
                  <ArrowRight
                    data-icon="inline-end"
                    className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                  />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-12 rounded-full border border-white/25 bg-white/10 px-6 text-base text-primary-foreground backdrop-blur-sm hover:bg-white/20 hover:text-primary-foreground"
              >
                <Link href="/login">Log in</Link>
              </Button>
            </div>
          </div>

          {/* Compact 3D artwork strip on mobile */}
          <div className="relative aspect-[3/1] w-full md:hidden">
            <Image
              src="/cta-banner.jpg"
              alt="3D illustration of event tickets and a confirmation check mark"
              fill
              sizes="100vw"
              className="object-cover object-right"
            />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
