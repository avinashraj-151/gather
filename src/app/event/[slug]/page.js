import { notFound } from "next/navigation";
import { PagePreview } from "@/components/page-builder/page-preview";
import { EventCta } from "@/components/public/event-cta";
import { DraftBanner } from "@/components/public/draft-banner";
import { EventFooter } from "@/components/public/event-footer";
import { formatEventDate } from "@/lib/format";
import { loadEvent, loadPublicEvent } from "@/lib/public-event";

// Public event page: /event/<slug>. No login needed. Registration has its own
// page (/event/<slug>/register); every Register button here links to it.

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { event } = await loadEvent(slug);
  if (!event) return { title: "Event not found · Gather" };
  const description = (event.description || `${event.name} on ${formatEventDate(event.event_date)}`).slice(0, 160);
  return {
    title: `${event.name} · Gather`,
    description,
    openGraph: { title: event.name, description, images: event.banner_url ? [event.banner_url] : [] },
  };
}

export default async function PublicEventPage({ params }) {
  const { slug } = await params;
  const data = await loadPublicEvent(slug);
  if (!data) notFound();

  return (
    <main style={{ backgroundColor: data.theme.background }} className="min-h-svh">
      {data.isDraft && <DraftBanner eventId={data.event.id} />}
      <PagePreview event={data.event} config={data.config} publicMode />

      <EventCta
        event={data.publicEvent}
        tickets={data.tickets}
        initialCounts={data.initialCounts}
        state={data.state}
        stateNote={data.stateNote}
        theme={data.theme}
      />

      <EventFooter
        event={data.publicEvent}
        config={data.config}
        theme={data.theme}
      />
    </main>
  );
}
