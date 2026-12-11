import { requireOrg } from "@/lib/auth";
import { loadParticipants } from "@/lib/participants-data";
import { buildCsv, matchesDateRange, matchesSearch } from "@/lib/participants";

// GET /dashboard/participants/export?event=<id>&q=<search>&ticket=<id>&from=<YYYY-MM-DD>&to=<YYYY-MM-DD>
// Downloads the participants the organizer is looking at as a CSV file.
export async function GET(request) {
  const { supabase, user } = await requireOrg();
  const params = new URL(request.url).searchParams;
  const { events, selected, registrations, tickets, fields } = await loadParticipants(
    supabase,
    user.id,
    params.get("event")
  );

  const q = params.get("q") ?? "";
  const ticket = params.get("ticket") ?? "";
  // Only accept real "YYYY-MM-DD" values for the date range.
  const asDay = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value : "");
  const from = asDay(params.get("from"));
  const to = asDay(params.get("to"));
  const rows = registrations.filter(
    (r) => matchesSearch(r, q) && (!ticket || r.ticket_category_id === ticket) && matchesDateRange(r, from, to)
  );

  const csv = buildCsv({
    registrations: rows,
    // Custom questions get their own columns when one event is selected.
    fields: selected ? fields : [],
    ticketNameById: Object.fromEntries(tickets.map((t) => [t.id, t.name])),
    eventNameById: Object.fromEntries(events.map((e) => [e.id, e.name])),
    includeEvent: !selected,
  });

  const event = events.find((e) => e.id === selected);
  const day = new Date().toISOString().slice(0, 10);
  const name = `${event ? event.slug : "all-events"}-participants-${day}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
