"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { RegistrationForm } from "@/components/public/registration-form";
import { getHeadingFontClass } from "@/components/page-builder/page-preview";
import { formatEventDate, formatEventTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

const POLL_MS = 10000; // refresh seat counts every 10 seconds

// Visitors can't read the registrations table (RLS), so the live numbers come
// from event_seat_counts(): a public function that returns only counts.
export function useLiveSeats(eventId, initialCounts) {
  const [counts, setCounts] = useState(initialCounts); // { [ticketId]: registered }
  const [updatedAt, setUpdatedAt] = useState(null);
  const [pulse, setPulse] = useState(false);
  const lastTotal = useRef(Object.values(initialCounts).reduce((a, b) => a + b, 0));

  const refresh = useCallback(async () => {
    const { data, error } = await createClient().rpc("event_seat_counts", { p_event_id: eventId });
    if (error || !data) return;
    const next = Object.fromEntries(data.map((row) => [row.ticket_category_id, Number(row.registered) || 0]));
    const total = Object.values(next).reduce((a, b) => a + b, 0);
    if (total !== lastTotal.current) {
      // Briefly highlight the number when someone else registers.
      lastTotal.current = total;
      setPulse(true);
      setTimeout(() => setPulse(false), 1200);
    }
    setCounts(next);
    setUpdatedAt(Date.now());
  }, [eventId]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return { counts, updatedAt, pulse, refresh };
}

// "Starts in 3d 4h" (computed in the browser after load, so server and client HTML match).
export function useCountdown(date, time) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!date) return;
    const start = new Date(`${date}T${(time || "00:00").slice(0, 5)}:00+05:30`).getTime();
    const tick = () => {
      const diff = start - Date.now();
      if (diff <= 0) return setLabel(diff > -6 * 3600 * 1000 ? "Happening now" : "");
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setLabel(d > 0 ? `Starts in ${d}d ${h}h` : h > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${m}m`);
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [date, time]);
  return label;
}

export function RegistrationArea({ event, tickets, initialCounts, maxCapacity, fields, state: serverState, stateNote, theme }) {
  const accent = theme.accent || "#d83b18";
  const headingFont = getHeadingFontClass(theme.font || "geist", theme.template || "editorial");
  const { counts, pulse, refresh } = useLiveSeats(event.id, initialCounts);
  const countdown = useCountdown(event.event_date, event.start_time);

  // Live seat maths (same rules as the database: per ticket AND the event-wide cap).
  const totalRegistered = Object.values(counts).reduce((a, b) => a + b, 0);
  const capLeft = maxCapacity != null ? Math.max(0, maxCapacity - totalRegistered) : Infinity;
  const liveTickets = tickets.map((t) => ({
    ...t,
    left: Math.max(0, Math.min(t.quantity - (counts[t.id] ?? 0), capLeft)),
  }));
  const ticketSeats = tickets.reduce((sum, t) => sum + t.quantity, 0);
  const capacity = maxCapacity != null ? Math.min(maxCapacity, ticketSeats) : ticketSeats;
  const seatsLeft = Math.max(0, Math.min(capLeft, liveTickets.reduce((sum, t) => sum + t.left, 0)));
  const filledPct = capacity ? Math.min(100, Math.round((totalRegistered / capacity) * 100)) : 0;
  const almostFull = seatsLeft > 0 && seatsLeft <= Math.max(5, capacity * 0.15);

  // If the last seats go while someone is on the page, switch to "sold out".
  const state = serverState === "open" && seatsLeft <= 0 ? "sold_out" : serverState;
  const note = state === "sold_out" && serverState === "open" ? "Every seat has just been taken." : stateNote;

  const [ticketId, setTicketId] = useState(() => liveTickets.find((t) => t.left > 0)?.id ?? "");
  const selectedTicket = liveTickets.find((t) => t.id === ticketId);
  const showSeats = capacity > 0 && state !== "closed" && state !== "not_open";

  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-2">
      {/* Left: event + order summary (Stripe-checkout style) */}
      <aside style={{ backgroundColor: theme.background }} className="border-b border-foreground/[0.08] lg:border-r lg:border-b-0">
        <div className="mx-auto flex max-w-[480px] flex-col px-5 py-6 sm:px-8 lg:sticky lg:top-0 lg:mr-0 lg:min-h-svh lg:px-14 lg:py-12">
          <Link
            href={`/event/${event.slug}`}
            className="group inline-flex w-fit items-center gap-2.5 text-sm font-medium text-foreground/70 transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
            {event.logo_url && (
              <span className="relative size-6 shrink-0 overflow-hidden rounded-md border bg-card">
                <Image src={event.logo_url} alt="" fill unoptimized className="object-cover" />
              </span>
            )}
            <span className="truncate">{event.organizer_name || event.name}</span>
          </Link>

          <div className="mt-8 lg:mt-14">
            <p className="text-sm text-muted-foreground">Register for</p>
            <h1 className={`mt-1 text-3xl leading-[1.1] tracking-tight break-words sm:text-4xl ${headingFont}`}>{event.name}</h1>
            <p className="mt-4 text-sm text-foreground/75">
              {formatEventDate(event.event_date)} · {formatEventTime(event.start_time)} – {formatEventTime(event.end_time)} IST
            </p>
            <p className="mt-0.5 text-sm text-foreground/75">
              {event.mode === "online" ? "Online · link shared after you register" : event.venue}
            </p>
            {countdown && <p style={{ color: accent }} className="mt-2 text-sm font-medium">{countdown}</p>}
          </div>

          {event.banner_url && (
            <div className="relative mt-8 hidden aspect-[16/9] overflow-hidden rounded-lg bg-muted lg:block">
              <Image src={event.banner_url} alt="" fill unoptimized className="object-cover" />
            </div>
          )}

          {/* Order summary (only while registration is open) */}
          {state === "open" && (
            <dl className="mt-8 hidden space-y-3 text-sm lg:block">
              <div className="flex justify-between gap-4">
                <dt>
                  {selectedTicket?.name ?? "Ticket"} <span className="text-muted-foreground">× 1</span>
                </dt>
                <dd>Free</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-foreground/10 pt-3 font-semibold">
                <dt>Total due</dt>
                <dd className="tabular-nums">₹0.00</dd>
              </div>
            </dl>
          )}

          {/* Live seats: one quiet line + hairline bar */}
          {showSeats && (
            <div className="mt-6 lg:mt-8">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="inline-flex items-center gap-2">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                  </span>
                  <span>
                    <span
                      style={pulse ? { color: accent } : undefined}
                      className="font-semibold tabular-nums transition-colors duration-500"
                    >
                      {seatsLeft}
                    </span>{" "}
                    <span className="text-foreground/70">of {capacity} seats left</span>
                  </span>
                </span>
                <span className={`text-xs ${almostFull ? "font-medium text-amber-700" : "text-muted-foreground"}`}>
                  {almostFull ? "Filling fast" : `${totalRegistered} registered`}
                </span>
              </div>
              <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-foreground/[0.08]">
                <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${filledPct}%`, backgroundColor: accent }} />
              </div>
            </div>
          )}
          {state === "open" && note && <p className="mt-4 text-xs text-muted-foreground">{note}</p>}

          <p className="mt-auto hidden pt-12 text-xs text-muted-foreground lg:block">
            Powered by <span className="font-semibold text-foreground/70">Gather</span>
          </p>
        </div>
      </aside>

      {/* Right: the form */}
      <section id="register-form" className="bg-card">
        <div className="mx-auto max-w-[480px] px-5 py-10 sm:px-8 lg:ml-0 lg:px-14 lg:pt-[7.25rem] lg:pb-16">
          <RegistrationForm
            event={event}
            tickets={liveTickets}
            fields={fields}
            state={state}
            stateNote={note}
            accent={accent}
            onRegistered={refresh}
            onTicketChange={setTicketId}
          />
        </div>
      </section>
    </div>
  );
}
