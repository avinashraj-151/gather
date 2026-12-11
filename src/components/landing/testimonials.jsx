"use client";

import Image from "next/image";
import { Quote } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Reveal } from "./reveal";

const INTERVAL_MS = 1000;
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(callback) {
  const query = window.matchMedia(MOTION_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function getMotionPreference() {
  return window.matchMedia(MOTION_QUERY).matches;
}

function getServerMotionPreference() {
  return false;
}

const TESTIMONIALS = [
  {
    name: "Kabir Verma",
    role: "Co-founder, BLR Product Guild",
    event: "Product & AI Summit · 420 attendees",
    quote:
      "We used to stitch together a landing page, a Google Form, and three spreadsheets every meetup. With Gather, we built the event page in twenty minutes, capped our workshop seats, and every attendee had their QR pass in seconds.",
    image: "/testimonials/kabir.jpg",
    alt: "Candid portrait of Kabir Verma smiling inside a sunlit loft event venue",
    dark: true,
  },
  {
    name: "Ananya Nair",
    role: "Host, Sunday Design Club",
    event: "Bengaluru Design Salon · 180 attendees",
    quote:
      "People actually complimented our registration page before the event even started. No one had to create an account, seat counts updated live, and check-in at the door took half the usual time.",
    image: "/testimonials/ananya.jpg",
    alt: "Candid portrait of Ananya Nair smiling in a sunlit studio cafe",
    dark: false,
  },
  {
    name: "Rohan Kulkarni",
    role: "Technical Secretary, COEP TechFest",
    event: "TechFest Pune · 1,200 attendees",
    quote:
      "We ran twelve parallel tracks with separate student and general seat limits. Registrations closed automatically the second each track filled — zero overselling, zero midnight panic.",
    image: "/testimonials/portrait-02.webp",
    alt: "Candid portrait of Rohan Kulkarni",
    dark: true,
  },
  {
    name: "Priya Subramanian",
    role: "Program Lead, DevConf India",
    event: "DevConf Bengaluru · 680 attendees",
    quote:
      "Updating speaker bios and the schedule after we went live took thirty seconds. Exporting the filtered VIP list to CSV for our badge printer was literally one click.",
    image: "/testimonials/portrait-01.webp",
    alt: "Candid portrait of Priya Subramanian",
    dark: false,
  },
  {
    name: "Arjun Malhotra",
    role: "Founder, HackSprint Weekend",
    event: "48-Hour Hackathon · 310 hackers",
    quote:
      "Custom form fields let us collect GitHub links, team names, and dietary preferences in one clean step. Every participant got their registration ID and confirmation email instantly.",
    image: "/testimonials/portrait-04.webp",
    alt: "Candid portrait of Arjun Malhotra",
    dark: true,
  },
  {
    name: "Meera Deshmukh",
    role: "Curator, Clay & Craft Collective",
    event: "Weekend Pottery Studio · 65 seats",
    quote:
      "I am not technical at all, yet I launched a page that looked like our studio. Seeing remaining seats update live helped fill our Sunday batch two days early.",
    image: "/testimonials/portrait-03.webp",
    alt: "Candid portrait of Meera Deshmukh",
    dark: false,
  },
];

// Clone first 2 slides at the end so desktop's 2-up view loops forward seamlessly.
const TRACK_ITEMS = [...TESTIMONIALS, ...TESTIMONIALS.slice(0, 2)];

export function Testimonials() {
  const sectionRef = useRef(null);
  const touchStartX = useRef(null);
  const [index, setIndex] = useState(0);
  const [animating, setAnimating] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);

  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    getMotionPreference,
    getServerMotionPreference
  );

  const isPaused = !visible || hovered || focused || reducedMotion;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let inView = false;
    const updateVisibility = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        updateVisibility();
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  const goNext = useCallback(() => {
    setAnimating(true);
    setIndex((prev) => (prev >= TESTIMONIALS.length ? 1 : prev + 1));
  }, []);

  const goPrev = useCallback(() => {
    setAnimating(true);
    setIndex((prev) => (prev <= 0 ? TESTIMONIALS.length - 1 : prev - 1));
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = setTimeout(goNext, INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [goNext, index, isPaused]);

  const handleTransitionEnd = () => {
    if (index === TESTIMONIALS.length) {
      setAnimating(false);
      setIndex(0);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    }
  };

  const handleTouchStart = (event) => {
    touchStartX.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event) => {
    if (touchStartX.current === null) return;
    const delta = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <section
      ref={sectionRef}
      id="testimonials"
      className="scroll-mt-20 border-t bg-card"
      aria-labelledby="testimonials-heading"
    >
      <div className="mx-auto max-w-6xl px-5 py-24 sm:py-28">
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-foreground/[0.08] bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            From organizers
          </span>
          <h2
            id="testimonials-heading"
            className="mt-4 text-balance font-display text-4xl leading-[1.06] tracking-tight sm:text-5xl"
          >
            Loved by teams who{" "}
            <em className="text-primary">actually run events</em>
          </h2>
        </Reveal>

        <div
          className="mt-14"
          role="region"
          aria-roledescription="carousel"
          aria-label="Organizer stories"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible"))}
          onBlur={() => setFocused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="overflow-hidden rounded-[2rem]">
            <div
              onTransitionEnd={handleTransitionEnd}
              style={{ "--slide-index": index }}
              className={`flex items-stretch gap-7 [transform:translateX(calc(var(--slide-index)*-1*(100%+1.75rem)))] md:[transform:translateX(calc(var(--slide-index)*-1*(50%+0.875rem)))] ${
                animating && !reducedMotion
                  ? "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  : "transition-none"
              }`}
            >
              {TRACK_ITEMS.map((item, i) => (
                <div
                  key={`${item.name}-${i}`}
                  role="group"
                  aria-hidden={i >= TESTIMONIALS.length ? true : undefined}
                  aria-roledescription={i < TESTIMONIALS.length ? "slide" : undefined}
                  aria-label={
                    i < TESTIMONIALS.length
                      ? `${i + 1} of ${TESTIMONIALS.length}: ${item.name}`
                      : undefined
                  }
                  className="flex min-w-0 shrink-0 basis-full md:basis-[calc((100%-1.75rem)/2)]"
                >
                  <article
                    className={`group flex w-full flex-col overflow-hidden rounded-[2rem] border ${
                      item.dark
                        ? "border-transparent bg-surface-dark text-surface-dark-foreground"
                        : "border-foreground/[0.08] bg-[#f3eeea] text-foreground"
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      <Image
                        src={item.image}
                        alt={item.alt}
                        fill
                        sizes="(min-width: 1152px) 540px, (min-width: 768px) calc((100vw - 68px) / 2), calc(100vw - 40px)"
                        className="object-cover object-[50%_20%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
                      />
                      <div
                        className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t ${
                          item.dark
                            ? "from-surface-dark via-surface-dark/40 to-transparent"
                            : "from-[#f3eeea] via-[#f3eeea]/35 to-transparent"
                        }`}
                      />
                      <span
                        className={`absolute left-4 top-5 inline-flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full px-3 py-1 text-xs font-medium backdrop-blur-md ${
                          item.dark
                            ? "bg-surface-dark/75 text-surface-dark-foreground ring-1 ring-white/15"
                            : "bg-card/85 text-foreground ring-1 ring-foreground/10"
                        }`}
                      >
                        <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                        <span className="truncate">{item.event}</span>
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col px-6 pb-8 pt-2 sm:px-9 sm:pb-10">
                      <Quote className="size-6 text-primary/80" />
                      <blockquote className="mt-4 font-display text-2xl leading-[1.24] tracking-tight sm:text-[1.7rem]">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                      <div className="mt-auto pt-8">
                        <div
                          className={`flex flex-wrap items-center justify-between gap-4 border-t pt-6 ${
                            item.dark
                              ? "border-surface-dark-foreground/12"
                              : "border-foreground/10"
                          }`}
                        >
                          <div>
                            <p className="font-medium tracking-tight">{item.name}</p>
                            <p
                              className={`text-sm ${
                                item.dark
                                  ? "text-surface-dark-foreground/65"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {item.role}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              item.dark
                                ? "bg-primary/20 text-primary ring-1 ring-primary/30"
                                : "bg-card text-foreground/75 ring-1 ring-foreground/[0.08]"
                            }`}
                          >
                            Verified host
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
