import { notFound } from "next/navigation";
import { PublishStudio } from "@/components/publish/publish-studio";
import { requireOrg } from "@/lib/auth";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();
  const { data } = await supabase.from("events").select("name").eq("id", id).maybeSingle();
  return { title: `Publish · ${data?.name ?? "Event"} · Gather` };
}

export default async function EventPublishRoute({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();

  const [{ data: event }, { data: categories }, { count: formFieldCount }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, name, slug, description, category, event_date, start_time, end_time, mode, venue, online_link, organizer_name, banner_url, logo_url, status, is_taken_down, page_config"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("ticket_categories")
      .select("id, name, description, quantity, position")
      .eq("event_id", id)
      .order("position", { ascending: true }),
    supabase
      .from("form_fields")
      .select("id", { count: "exact", head: true })
      .eq("event_id", id),
  ]);

  if (!event) notFound();

  return (
    <PublishStudio
      event={event}
      ticketCategories={categories ?? []}
      formFieldCount={formFieldCount ?? 0}
    />
  );
}
