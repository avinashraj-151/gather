"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  LayoutTemplate,
  ListChecks,
  Mail,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";

// Matches the warm linen background of the 3D illustrations in public/features/
// so each illustration blends straight into its card with no boxy edge.
const CARD_COLOR = "#f3eeea";
const STICKY_BASE_TOP = 96; // px — clears the floating StickyHeader cleanly
const STICKY_STEP = 14; // px — visible top lip of each stacked card behind the active one

const FEATURES = [
  {
    icon: LayoutTemplate,
    tag: "Page builder",
    title: "A landing page builder that needs no code",
    body: "Start from a template, then add, remove and reorder sections: about, schedule, speakers, sponsors, venue, FAQs and contact. Upload your banners and preview before you publish.",
    pills: ["Your colors & fonts", "Reorderable sections", "Live preview"],
    image: "/features/feature-page-builder.png",
    alt: "3D clay illustration of an event page layout with color swatches and a cursor",
  },
  {
    icon: ListChecks,
    tag: "Form builder",
    title: "Your form, your questions",
    body: "Short text, dropdowns, checkboxes, dates and more. Mark each field required or optional, and collect exactly what your event needs without touching a spreadsheet.",
    pills: ["Custom fields", "Required rules", "Validated automatically"],
    image: "/features/feature-custom-forms.png",
    alt: "3D clay illustration of a custom registration form with fields and checkmarks",
  },
  {
    icon: Ticket,
    tag: "Ticketing",
    title: "Ticket types and seat limits",
    body: "General, Student, VIP — each with its own seat cap and registration window. Remaining seats show live on the event page and close automatically the moment they fill up.",
    pills: ["Multiple tiers", "Live seat counts", "Auto-close when full"],
    image: "/features/feature-ticket-capacity.png",
    alt: "3D clay illustration of layered event tickets above filled and open seats",
  },
  {
    icon: Mail,
    tag: "Confirmations",
    title: "Confirmation, done for you",
    body: "Every attendee gets a unique registration ID, a QR pass, and a clean confirmation email the moment they submit — with zero manual follow-up from your team.",
    pills: ["Instant email", "Unique ID", "QR ticket pass"],
    image: "/features/feature-confirmation-email.png",
    alt: "3D clay illustration of an event confirmation email with a QR pass and check mark",
  },
  {
    icon: Users,
    tag: "Participants",
    title: "Know who's coming",
    body: "Search attendees, filter by ticket type or registration date, open full form responses, and export your entire participant list to CSV in one click.",
    pills: ["Search & filter", "Full responses", "One-click CSV export"],
    image: "/features/feature-attendee-management.png",
    alt: "3D clay illustration of an attendee roster dashboard with search and export controls",
  },
  {
    icon: ShieldCheck,
    tag: "Security",
    title: "Your data stays yours",
    body: "Each organization sees only its own events, tickets and attendees. Row Level Security enforces strict tenant isolation directly inside the database.",
    pills: ["Database-level RLS", "Org isolation", "Private by default"],
    image: "/features/feature-data-privacy.png",
    alt: "3D clay illustration of a protective shield locking event attendee records",
  },
];

export function Features() {
  const stackRef = useRef(null);
  const cardRefs = useRef([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let ticking = false;

    const update = () => {
      let current = 0;
      cardRefs.current.forEach((el, index) => {
        if (!el) return;
        const stickTop = STICKY_BASE_TOP + index * STICKY_STEP;
        if (el.getBoundingClientRect().top <= stickTop + 140) {
          current = index;
        }
      });
      setActiveIndex(current);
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

  const scrollToCard = (targetIndex) => {
    const stackEl = stackRef.current;
    if (!stackEl) return;

    const stackTopInDoc = stackEl.getBoundingClientRect().top + window.scrollY;
    const gap = parseFloat(getComputedStyle(stackEl).rowGap || "48");
    let offset = 0;
    for (let i = 0; i < targetIndex; i++) {
      const el = cardRefs.current[i];
      if (el) offset += el.offsetHeight + gap;
    }

    const stickTop = STICKY_BASE_TOP + targetIndex * STICKY_STEP;
    window.scrollTo({
      top: Math.max(0, stackTopInDoc + offset - stickTop + 4),
      behavior: "smooth",
    });
  };

  return (
    <section id="features" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-24 sm:py-28">
        {/* Section header */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-foreground/[0.08] bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            Features
          </span>
          <h2 className="mt-4 text-balance font-display text-4xl leading-[1.06] tracking-tight sm:text-5xl">
            Everything between &ldquo;we&apos;re hosting&rdquo; and{" "}
            <em className="text-primary">&ldquo;we&apos;re full&rdquo;</em>
          </h2>
        </div>

        {/* Left vertical dot rail + sticky stacking cards */}
        <div className="mt-14 flex items-start gap-6 lg:mt-16 lg:gap-9">
          {/* Progress dots (desktop) — no negative translate so it never overlaps the heading */}
          <nav
            aria-label="Feature cards"
            className="sticky top-56 hidden shrink-0 flex-col items-center gap-3 pt-28 lg:flex"
          >
            {FEATURES.map((feature, index) => {
              const isActive = activeIndex === index;
              return (
                <button
                  key={feature.title}
                  type="button"
                  onClick={() => scrollToCard(index)}
                  aria-label={`Jump to ${feature.title}`}
                  aria-current={isActive ? "step" : undefined}
                  title={feature.title}
                  className="group flex size-5 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span
                    className={`block rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? "h-6 w-2.5 bg-primary shadow-[0_0_0_4px_rgba(216,59,24,0.14)]"
                        : "size-2.5 border-[1.5px] border-foreground/25 bg-background group-hover:scale-110 group-hover:border-primary/70"
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Stacking deck */}
          <div ref={stackRef} className="flex flex-1 flex-col gap-8 lg:gap-12">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              const depth = Math.max(0, activeIndex - index);
              const scale = Math.max(0.94, 1 - depth * 0.015);
              return (
                <article
                  key={feature.title}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  style={{
                    backgroundColor: CARD_COLOR,
                    top: `${STICKY_BASE_TOP + index * STICKY_STEP}px`,
                    zIndex: index + 1,
                    "--card-scale": scale,
                  }}
                  className={`grid origin-top items-center gap-8 overflow-hidden rounded-[2rem] border border-foreground/[0.08] p-7 shadow-[0_-10px_30px_-18px_rgba(34,28,27,0.14),0_24px_54px_-24px_rgba(34,28,27,0.18)] ring-1 ring-inset ring-white/65 transition-[transform,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-10 lg:sticky lg:min-h-[440px] lg:grid-cols-[1fr_1.08fr] lg:gap-10 lg:p-12 lg:[transform:scale(var(--card-scale))] ${
                    depth > 0 ? "lg:brightness-[0.96]" : "lg:brightness-100"
                  }`}
                >
                  {/* Left: copy */}
                  <div className="flex flex-col">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-surface-dark text-surface-dark-foreground shadow-xs">
                        <Icon className="size-5" />
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full bg-card/85 px-3 py-1 text-xs font-medium text-foreground/75 ring-1 ring-foreground/[0.06]">
                        <span className="font-mono text-[11px] font-semibold text-primary">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span>/ 06</span>
                        <span className="text-foreground/30">·</span>
                        <span>{feature.tag}</span>
                      </span>
                    </div>

                    <h3 className="mt-6 font-display text-3xl leading-[1.08] tracking-tight text-foreground sm:text-4xl">
                      {feature.title}
                    </h3>

                    <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                      {feature.body}
                    </p>

                    <div className="mt-7 flex flex-wrap gap-2">
                      {feature.pills.map((pill) => (
                        <span
                          key={pill}
                          className="rounded-full bg-card/85 px-3 py-1 text-xs font-medium text-foreground/80 ring-1 ring-foreground/[0.06]"
                        >
                          {pill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Right: 3D illustration blending seamlessly into the card */}
                  <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl">
                    <Image
                      src={feature.image}
                      alt={feature.alt}
                      fill
                      sizes="(min-width: 1024px) 520px, 92vw"
                      className="object-cover"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
