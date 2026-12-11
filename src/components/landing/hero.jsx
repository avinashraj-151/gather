import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const PANEL_COLOR = "#d8c4b0"; // matches the wall in hero.jpg, so photo and panel blend

export function Hero() {
  return (
    // Full-width panel (no outer margins). On large screens it fills the viewport height,
    // the photo covers the right side and the text is centered vertically on the left.
    <section
      className="relative overflow-hidden pt-20 lg:flex lg:min-h-[min(100svh,900px)] lg:flex-col"
      style={{ backgroundColor: PANEL_COLOR }}
    >
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center">
        <div className="px-6 pt-4 pb-12 sm:px-10 lg:max-w-[50%] lg:pt-0 lg:pb-20 lg:pr-0">
          <span className="rise inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <span className="size-1.5 rounded-full bg-primary" />
            Free registrations · No code
          </span>

          <h1
            className="rise mt-5 font-display text-5xl leading-[0.95] tracking-tight sm:text-6xl xl:text-[5.25rem]"
            style={{ animationDelay: "0.08s" }}
          >
            Your whole event, <em className="whitespace-nowrap text-primary">one link</em> away.
          </h1>

          <p
            className="rise mt-5 max-w-[34rem] text-lg text-pretty text-foreground/75"
            style={{ animationDelay: "0.16s" }}
          >
            Build the event page, choose what to ask attendees, set seat limits, and share a
            link. Gather handles registrations, confirmation emails, and the participant list.
          </p>

          <div className="rise mt-7 flex flex-wrap gap-3" style={{ animationDelay: "0.24s" }}>
            <Button asChild size="lg" className="h-11 rounded-full px-6 text-base">
              <Link href="/signup">
                Create your organization <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-11 rounded-full border-foreground/15 bg-card/70 px-6 text-base backdrop-blur"
            >
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>

          <p className="rise mt-5 text-sm text-foreground/60" style={{ animationDelay: "0.32s" }}>
            For college fests, hackathons, workshops, meetups and conferences.
          </p>
        </div>
      </div>

      {/* Photo: a block under the text on mobile, the right-side background on desktop */}
      <div className="relative aspect-[3/2] lg:absolute lg:inset-y-0 lg:right-0 lg:left-[34%] lg:aspect-auto">
        <Image
          src="/hero.jpg"
          alt="An organizer hands a badge to a smiling attendee at a registration desk"
          fill
          priority
          sizes="(min-width: 1024px) 70vw, 100vw"
          className="object-cover object-[40%_center]"
        />
        {/* fades the photo's left edge into the panel color, so there is no hard seam */}
        <div
          className="absolute inset-0 hidden lg:block"
          style={{
            background: `linear-gradient(to right, ${PANEL_COLOR} 0%, ${PANEL_COLOR}4d 25%, transparent 45%)`,
          }}
        />
        {/* fades the photo's bottom edge into the panel color, so the hero melts into the space below */}
        <div
          className="absolute inset-x-0 bottom-0 h-1/3 lg:h-48"
          style={{ background: `linear-gradient(to top, ${PANEL_COLOR} 0%, ${PANEL_COLOR}99 40%, transparent 100%)` }}
        />
      </div>

    </section>
  );
}
