import { notFound } from "next/navigation";
import { PageBuilder } from "@/components/page-builder/page-builder";
import { requireOrg } from "@/lib/auth";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();
  const { data } = await supabase.from("events").select("name").eq("id", id).maybeSingle();
  return { title: `Design ${data?.name ?? "event"} · Gather` };
}

export default async function EventPageBuilderRoute({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();

  const { data: event } = await supabase
    .from("events")
    .select(
      "id, slug, name, description, category, event_date, start_time, end_time, mode, venue, online_link, organizer_name, contact_email, contact_phone, banner_url, logo_url, status, page_config"
    )
    .eq("id", id)
    .maybeSingle();

  if (!event) notFound();

  return <PageBuilder event={event} />;
}
