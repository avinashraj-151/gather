import { notFound } from "next/navigation";
import { DraftBanner } from "@/components/public/draft-banner";
import { EventFooter } from "@/components/public/event-footer";
import { RegistrationArea } from "@/components/public/registration-area";
import { loadEvent, loadPublicEvent } from "@/lib/public-event";

// Focused registration page: /event/<slug>/register (like a checkout page).

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { event } = await loadEvent(slug);
  return { title: event ? `Register · ${event.name} · Gather` : "Event not found · Gather" };
}

export default async function RegisterPage({ params }) {
  const { slug } = await params;
  const data = await loadPublicEvent(slug);
  if (!data) notFound();
  const { publicEvent: event, theme } = data;

  return (
    <main id="register" style={{ backgroundColor: theme.background }} className="min-h-svh">
      {data.isDraft && <DraftBanner eventId={event.id} />}
      <RegistrationArea
        event={event}
        tickets={data.tickets}
        initialCounts={data.initialCounts}
        maxCapacity={event.max_capacity}
        fields={data.fields}
        state={data.state}
        stateNote={data.stateNote}
        theme={theme}
      />
      <EventFooter event={event} theme={theme} compact />
    </main>
  );
}
