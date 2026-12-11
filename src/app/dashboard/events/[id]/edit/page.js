import { notFound } from "next/navigation";
import { EventWizard } from "@/components/events/event-wizard";
import { requireOrg } from "@/lib/auth";

export const metadata = { title: "Edit event · Gather" };

// Edit an event's details with the same form used to create it.
export default async function EditEventPage({ params }) {
  const { id } = await params;
  const { supabase, org } = await requireOrg();

  // RLS only returns this organization's own events, so anything else is a 404.
  const { data: event } = await supabase
    .from("events")
    .select(
      "id, name, category, description, event_date, start_time, end_time, mode, venue, online_link, organizer_name, contact_email, contact_phone, banner_url, logo_url"
    )
    .eq("id", id)
    .maybeSingle();
  if (!event) notFound();

  return (
    <EventWizard
      event={event}
      defaults={{
        organizer_name: org.name ?? "",
        contact_email: org.email ?? "",
        contact_phone: org.phone ?? "",
      }}
    />
  );
}
