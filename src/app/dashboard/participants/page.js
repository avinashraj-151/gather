import { ParticipantsDashboard } from "@/components/participants/participants-dashboard";
import { requireOrg } from "@/lib/auth";
import { loadParticipants } from "@/lib/participants-data";

export const metadata = { title: "Participants · Gather" };

// Module 9: everyone who registered, with live stats, search, filters, details and CSV export.
// ?event=<id> narrows it to one event (the event page links here that way).
export default async function ParticipantsPage({ searchParams }) {
  const { event } = await searchParams;
  const { supabase, user } = await requireOrg();
  const data = await loadParticipants(supabase, user.id, event);

  return <ParticipantsDashboard {...data} />;
}
