import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Globe, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/dashboard/page-header";
import { StatusBadge } from "@/components/events/status-badge";
import { eventPhase } from "@/lib/event-time";
import { requireOrg } from "@/lib/auth";
import { formatEventDate, formatEventTime } from "@/lib/format";

export const metadata = { title: "Events · Gather" };

// Module 9 adds search, filters and event actions on top of this list.
export default async function EventsPage() {
  const { supabase } = await requireOrg();

  // RLS only returns this organization's events.
  const { data: events } = await supabase
    .from("events")
    .select("id, name, event_date, start_time, end_time, mode, venue, banner_url, status, registrations(count)")
    .order("event_date", { ascending: false });

  return (
    <div>
      <PageHeader title="Events" description="Every event your organization has created.">
        <Button asChild size="lg" className="rounded-full px-5">
          <Link href="/dashboard/events/new">
            <Plus data-icon="inline-start" /> New event
          </Link>
        </Button>
      </PageHeader>

      {!events?.length ? (
        <EmptyState icon={CalendarDays} title="No events yet" description="Create your first event to get started.">
          <Button asChild className="mt-5 rounded-full px-5">
            <Link href="/dashboard/events/new">
              <Plus data-icon="inline-start" /> Create an event
            </Link>
          </Button>
        </EmptyState>
      ) : (
        <ul className="mt-8 divide-y overflow-hidden rounded-3xl border bg-card">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/dashboard/events/${event.id}`}
                className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-xl border bg-surface-dark sm:w-32">
                  {event.banner_url ? (
                    <Image src={event.banner_url} alt="" fill sizes="(min-width: 640px) 128px, 100vw" className="object-cover" />
                  ) : (
                    <div className="flex h-full flex-col justify-between bg-gradient-to-br from-surface-dark via-surface-dark to-primary/70 p-3 text-surface-dark-foreground">
                      <span className="size-2 rounded-full bg-primary" />
                      <p className="line-clamp-2 font-display text-sm leading-tight">{event.name}</p>
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold tracking-tight">{event.name}</p>
                  <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="size-3.5 shrink-0" />
                      {formatEventDate(event.event_date)} · {formatEventTime(event.start_time)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      {event.mode === "online" ? <Globe className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
                      <span className="truncate">{event.mode === "online" ? "Online" : event.venue || "Venue TBD"}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-5 sm:justify-end">
                  <StatusBadge status={event.status} ended={eventPhase(event) === "ended"} />
                  <div className="border-l pl-5 leading-tight">
                    <p className="text-base font-semibold tabular-nums">{event.registrations?.[0]?.count ?? 0}</p>
                    <p className="text-xs text-muted-foreground">registrations</p>
                  </div>
                  <ArrowRight className="size-4 text-primary" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
