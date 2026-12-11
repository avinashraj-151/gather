import { eventPhase } from "@/lib/event-time";
import { createClient } from "@/lib/supabase/server";
import { buildDefaultPageConfig } from "@/lib/page-builder";
import { formatWindowStamp, splitIsoToIstParts } from "@/lib/ticket-builder";

// Shared by the public event page (/event/<slug>) and the registration page
// (/event/<slug>/register). RLS only returns events that are published (or closed)
// and not taken down, so drafts never reach visitors.

export async function loadEvent(slug) {
  const supabase = await createClient();
  const { data: event } = await supabase.from("events").select("*").eq("slug", slug).maybeSingle();
  return { supabase, event };
}


function stamp(iso) {
  const { date, time } = splitIsoToIstParts(iso);
  return formatWindowStamp(date, time);
}

// Which state the registration box is in, and a short explanation for visitors.
// (A server-only helper: the page is rendered on each request, so "now" is the request time.)
function registrationState(event, ticketList, seatsLeft) {
  const now = Date.now();
  if (event.status === "draft") {
    return { state: "closed", stateNote: "This event is still a draft. Publish it to start taking registrations." };
  }
  if (event.status === "cancelled") {
    return { state: "closed", stateNote: "This event has been cancelled." };
  }
  if (eventPhase(event, now) === "ended") {
    return { state: "closed", stateNote: "This event has ended. Thanks to everyone who joined!" };
  }
  if (event.status === "closed") {
    return { state: "closed", stateNote: "The organizer has closed registrations for this event." };
  }
  if (event.reg_start && now < new Date(event.reg_start).getTime()) {
    return { state: "not_open", stateNote: `Registration opens ${stamp(event.reg_start)} IST. Check back then!` };
  }
  if (event.reg_end && now > new Date(event.reg_end).getTime()) {
    return { state: "closed", stateNote: `Registration closed on ${stamp(event.reg_end)} IST.` };
  }
  if (!ticketList.length) {
    return { state: "closed", stateNote: "Tickets for this event aren't available yet." };
  }
  if (seatsLeft <= 0) {
    return { state: "sold_out", stateNote: "Every seat has been taken. Follow the organizer for future events." };
  }
  return { state: "open", stateNote: event.reg_end ? `Registration closes ${stamp(event.reg_end)} IST.` : "" };
}


// Everything both public pages need, in one place.
export async function loadPublicEvent(slug) {
  const { supabase, event } = await loadEvent(slug);
  if (!event) return null;

  const [{ data: tickets }, { data: fields }, { data: counts }] = await Promise.all([
    supabase.from("ticket_categories").select("id, name, description, quantity, position").eq("event_id", event.id).order("position"),
    supabase.from("form_fields").select("*").eq("event_id", event.id).order("position"),
    supabase.rpc("event_seat_counts", { p_event_id: event.id }),
  ]);

  // Seats left per ticket, also limited by the event-wide cap.
  const registeredById = new Map((counts ?? []).map((row) => [row.ticket_category_id, Number(row.registered) || 0]));
  const totalRegistered = [...registeredById.values()].reduce((a, b) => a + b, 0);
  const capLeft = event.max_capacity != null ? Math.max(0, event.max_capacity - totalRegistered) : Infinity;
  const ticketList = (tickets ?? []).map((t) => ({
    id: t.id,
    left: Math.max(0, Math.min(t.quantity - (registeredById.get(t.id) ?? 0), capLeft)),
  }));
  const seatsLeft = Math.min(capLeft, ticketList.reduce((sum, t) => sum + t.left, 0));
  const { state, stateNote } = registrationState(event, ticketList, seatsLeft);

  const config = buildDefaultPageConfig(event);
  const theme = {
    accent: config.theme?.accent || "#d83b18",
    background: config.theme?.background || "#f5f4f3",
    font: config.theme?.font,
    template: config.template,
  };

  return {
    event,
    config,
    theme,
    state,
    stateNote,
    // Visitors never get a draft (RLS). Only the owner, logged in, can open it here.
    isDraft: event.status === "draft",
    fields: fields ?? [],
    tickets: (tickets ?? []).map((t) => ({ id: t.id, name: t.name, description: t.description, quantity: t.quantity })),
    initialCounts: Object.fromEntries(registeredById),
    // Only what the browser needs (no contact details etc.).
    publicEvent: {
      id: event.id,
      slug: event.slug,
      name: event.name,
      organizer_name: event.organizer_name,
      event_date: event.event_date,
      start_time: event.start_time,
      end_time: event.end_time,
      mode: event.mode,
      venue: event.venue,
      banner_url: event.banner_url,
      logo_url: event.logo_url,
      max_capacity: event.max_capacity,
    },
  };
}
