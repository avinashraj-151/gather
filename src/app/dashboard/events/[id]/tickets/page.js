import { notFound } from "next/navigation";
import { TicketsBuilder } from "@/components/tickets/tickets-builder";
import { requireOrg } from "@/lib/auth";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();
  const { data } = await supabase.from("events").select("name").eq("id", id).maybeSingle();
  return { title: `Tickets & capacity · ${data?.name ?? "Event"} · Gather` };
}

export default async function EventTicketsRoute({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();

  const [{ data: event }, { data: categories }, { data: seatCounts }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, name, slug, event_date, start_time, end_time, organizer_name, max_capacity, reg_start, reg_end, page_config"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("ticket_categories")
      .select("id, name, description, quantity, position")
      .eq("event_id", id)
      .order("position", { ascending: true }),
    supabase.rpc("event_seat_counts", { p_event_id: id }),
  ]);

  if (!event) notFound();

  return (
    <TicketsBuilder
      event={event}
      initialCategories={categories ?? []}
      seatCounts={seatCounts ?? []}
      initialNowIso={new Date().toISOString()}
    />
  );
}
