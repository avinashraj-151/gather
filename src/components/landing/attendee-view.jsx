import Image from "next/image";
import { Armchair, MailCheck, MousePointerClick } from "lucide-react";
import { PANEL_COLOR } from "./hero";
import { Reveal } from "./reveal";

const POINTS = [
  {
    icon: Armchair,
    title: "Live seats left",
    text: "For every ticket type, updated as people register.",
  },
  {
    icon: MousePointerClick,
    title: "No account needed",
    text: "Open the link, pick a ticket, done.",
  },
  {
    icon: MailCheck,
    title: "Instant confirmation",
    text: "A registration ID and email, right after signing up.",
  },
];

export function AttendeeView() {
  return (
    // The hero's tan color continues around the dark band, so the space between sections
    // is never plain white. The bottom fades smoothly into the page background.
    <div style={{ backgroundColor: PANEL_COLOR }} className="pt-14 sm:pt-20 lg:pt-24">
    <section className="relative grid overflow-hidden bg-surface-dark text-surface-dark-foreground lg:min-h-[min(90svh,760px)] lg:grid-cols-2">

      {/* Photo */}
      <div className="relative min-h-[26rem] sm:min-h-[32rem] lg:min-h-full">
        <Image
          src="/attendee.jpg"
          alt="A smiling attendee collects her badge at the registration desk"
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-[50%_25%]"
        />
        {/* blends the photo's right edge into the dark panel, and darkens the bottom on mobile */}
        <div className="absolute inset-0 hidden bg-gradient-to-l from-surface-dark via-surface-dark/10 to-transparent lg:block" />
        <div className="absolute inset-0 bg-gradient-to-t from-surface-dark via-transparent to-transparent lg:hidden" />
      </div>

      {/* Copy */}
      <div className="relative flex items-center px-6 py-14 sm:px-12 lg:px-16 lg:py-20 xl:pl-20 xl:pr-28">
        <Reveal className="w-full max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-surface-dark-foreground/15 bg-surface-dark-foreground/5 px-3 py-1 text-xs font-medium text-surface-dark-foreground/80">
            <span className="size-1.5 rounded-full bg-primary" />
            What attendees see
          </span>

          <h2 className="mt-5 font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            A page worth sharing, and a form that{" "}
            <em className="text-primary">takes a minute</em>
          </h2>

          <ul className="mt-10 divide-y divide-surface-dark-foreground/10 border-y border-surface-dark-foreground/10">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4 py-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary ring-1 ring-primary/30">
                  <Icon className="size-[18px]" />
                </span>
                <div className="text-sm leading-snug">
                  <p className="font-medium text-surface-dark-foreground">{title}</p>
                  <p className="mt-0.5 text-surface-dark-foreground/60">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
    <div
      className="h-20 sm:h-28 lg:h-36"
      style={{ background: `linear-gradient(to bottom, ${PANEL_COLOR}, var(--background))` }}
    />
    </div>
  );
}
