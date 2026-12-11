"use client";

import Link from "next/link";
import { ArrowRight, Lock, Ticket } from "lucide-react";
import { useLiveSeats } from "@/components/public/registration-area";
import { formatEventDate } from "@/lib/format";
import { isLightColor } from "@/lib/page-builder";

function shortCity(event) {
  if (event.mode === "online") return "Online";
  const raw = event.venue?.trim();
  if (!raw) return "";
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : raw;
}

// Bottom of the public event page: editorial dark CTA band with live seat count,
// plus a register bar pinned to the bottom of the screen on phones.
export function EventCta({ event, tickets, initialCounts, state, stateNote, theme }) {
  const accent = theme.accent || "#d83b18";
  const onAccent = isLightColor(accent) ? "#221c1b" : "#ffffff";
  const { counts } = useLiveSeats(event.id, initialCounts);
  const href = `/event/${event.slug}/register`;

  const registered = Object.values(counts).reduce((a, b) => a + b, 0);
  const ticketSeats = tickets.reduce((s, t) => s + t.quantity, 0);
  const capacity =
    event.max_capacity != null ? Math.min(event.max_capacity, ticketSeats) : ticketSeats;
  const seatsLeft = Math.max(0, capacity - registered);
  const pct = capacity ? Math.min(100, Math.round((registered / capacity) * 100)) : 0;
  const live = state === "open" && seatsLeft <= 0 ? "sold_out" : state;
  const open = live === "open";
  const closedLabel = {
    not_open: "Registration opens soon.",
    sold_out: "All seats are taken.",
    closed: "Registration is closed.",
  }[live];

  const city = shortCity(event);

  return (
    <>
      <section id="register" className="px-4 pt-6 pb-28 sm:px-6 lg:pb-16">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-[22px] bg-[#221c1b] px-7 py-10 text-[#faf8f6] shadow-[0_28px_72px_-36px_rgba(34,28,27,0.55)] sm:px-12 sm:py-12">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.35fr)_1px_minmax(0,1fr)] lg:gap-12">
            {/* Left column: editorial invitation */}
            <div className="min-w-0">
              <p
                style={{ color: accent }}
                className="text-[11px] font-bold tracking-[0.2em] uppercase"
              >
                {open ? "Your next connection starts here" : event.organizer_name || "Event registration"}
              </p>

              <h2 className="mt-3 font-display text-4xl leading-[1.02] font-normal tracking-[-0.015em] text-[#faf8f6] sm:text-5xl lg:text-[3.5rem]">
                {open ? "There\u2019s a place for you." : closedLabel}
              </h2>

              <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/75 sm:text-[15px]">
                {open
                  ? "Join us for a day of practical ideas and meaningful conversations."
                  : stateNote || "Check back with the organizer for upcoming events."}
              </p>

              <p className="mt-4 text-sm font-medium text-white/65">
                {formatEventDate(event.event_date)}
                {city ? ` · ${city}` : ""}
              </p>
            </div>

            {/* Crisp vertical hairline divider */}
            <span aria-hidden="true" className="hidden h-full min-h-[156px] w-px bg-white/15 lg:block" />

            {/* Right column: live seats + progress + CTA */}
            <div className="min-w-0">
              {capacity > 0 && (
                <>
                  <p className="flex items-baseline gap-2.5">
                    <span className="font-display text-5xl leading-none font-normal tabular-nums text-[#faf8f6] sm:text-[3.5rem]">
                      {seatsLeft}
                    </span>
                    <span className="text-sm font-medium text-white/80 sm:text-base">
                      {seatsLeft === 1 ? "seat available" : "seats available"}
                    </span>
                  </p>

                  <p className="mt-2 text-xs text-white/65 tabular-nums sm:text-sm">
                    {registered} of {capacity} {capacity === 1 ? "place" : "places"} reserved
                  </p>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full transition-[width] duration-700"
                      style={{
                        width: registered > 0 ? `${Math.max(pct, 3)}%` : "0%",
                        backgroundColor: accent,
                      }}
                    />
                  </div>
                </>
              )}

              <div className="mt-6 flex flex-col items-start gap-2.5">
                {open ? (
                  <Link
                    href={href}
                    style={{ backgroundColor: accent, color: onAccent }}
                    className="group/cta inline-flex h-11 items-center justify-center gap-2 rounded-lg px-6 text-sm font-semibold shadow-sm transition-[filter] hover:brightness-110"
                  >
                    <span>Register for free</span>
                    <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
                  </Link>
                ) : (
                  <div className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white/10 px-6 text-sm font-medium text-white/75">
                    {live === "sold_out" ? (
                      <Ticket className="size-4" />
                    ) : (
                      <Lock className="size-4" />
                    )}
                    <span>{closedLabel.replace(/\.$/, "")}</span>
                  </div>
                )}

                <span className="text-xs text-white/55">Free entry · No account needed</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Phone: register bar pinned to the bottom of the screen */}
      {open && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground/10 bg-card/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{event.name}</p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span className="tabular-nums">{seatsLeft}</span> seats left · Free
              </p>
            </div>
            <Link
              href={href}
              style={{ backgroundColor: accent, color: onAccent }}
              className="inline-flex h-10 shrink-0 items-center rounded-full px-5 text-sm font-semibold shadow-md"
            >
              Register
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
