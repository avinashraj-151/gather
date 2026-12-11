import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Layers,
  Mail,
  MapPin,
  Phone,
  Ticket,
  Users,
} from "lucide-react";
import {
  EventHeaderActions,
  RegistrationControlsCard,
  ShareEventCard,
} from "@/components/events/event-overview-controls";
import { StatusBadge } from "@/components/events/status-badge";
import { eventPhase } from "@/lib/event-time";
import { requireOrg } from "@/lib/auth";
import { formatEventDate, formatEventTime } from "@/lib/format";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();
  const { data } = await supabase.from("events").select("name").eq("id", id).maybeSingle();
  return { title: `${data?.name ?? "Event"} · Gather` };
}

function shortLocation(event) {
  if (event.mode === "online") return "Online";
  const venue = event.venue?.trim();
  if (!venue) return null;
  const parts = venue.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : venue;
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3.5 rounded-2xl border border-foreground/[0.08] bg-card px-5 py-4 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-0.5 font-heading text-2xl font-bold tracking-tight tabular-nums text-foreground">
          {value}
        </p>
      </div>
    </div>
  );
}

function MetaCell({ icon: Icon, label, children, className = "" }) {
  return (
    <div className={`flex items-start gap-3 py-3.5 ${className}`}>
      <div className="flex w-28 shrink-0 items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-muted-foreground/80" />
        <span>{label}</span>
      </div>
      <div className="min-w-0 flex-1 text-sm font-medium break-words text-foreground">
        {children}
      </div>
    </div>
  );
}

export default async function EventPage({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();

  // A malformed id or another organization's event both come back empty (RLS), so both are a 404.
  const [
    { data: event },
    { count: formFieldCount },
    { data: ticketCategories },
    { data: seatCounts },
    { data: recentRegistrations },
  ] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("form_fields").select("id", { count: "exact", head: true }).eq("event_id", id),
    supabase
      .from("ticket_categories")
      .select("id, name, quantity, position")
      .eq("event_id", id)
      .order("position", { ascending: true }),
    supabase.rpc("event_seat_counts", { p_event_id: id }),
    supabase
      .from("registrations")
      .select("id, reg_code, full_name, email, ticket_category_id, created_at")
      .eq("event_id", id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (!event) notFound();

  const categories = ticketCategories ?? [];
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const totalCategorySeats = categories.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
  const totalRegistered = (seatCounts ?? []).reduce(
    (sum, row) => sum + (Number(row.registered) || 0),
    0
  );
  const effectiveCapacity =
    event.max_capacity != null
      ? Math.min(Number(event.max_capacity), totalCategorySeats)
      : totalCategorySeats;
  const seatsRemaining = Math.max(0, effectiveCapacity - totalRegistered);

  const hasLanding =
    Array.isArray(event.page_config?.sections) && event.page_config.sections.length > 0;
  const hasForm = (formFieldCount ?? 0) > 0;
  const hasTickets = categories.length > 0;
  const isPublishedOrClosed = event.status === "published" || event.status === "closed";

  const manageSteps = [
    {
      key: "builder",
      title: "Landing page",
      description: hasLanding
        ? isPublishedOrClosed
          ? "Your event page is set up and live."
          : "Your event landing page is designed."
        : "Design the public page people will see.",
      action: hasLanding ? "Edit design" : "Design page",
      href: `/dashboard/events/${event.id}/builder`,
      done: hasLanding,
    },
    {
      key: "form",
      title: "Registration form",
      description: hasForm
        ? `${formFieldCount} custom ${formFieldCount === 1 ? "field" : "fields"} configured.`
        : "Collect the right information from attendees.",
      action: hasForm ? "Edit fields" : "Configure",
      href: `/dashboard/events/${event.id}/form`,
      done: hasForm,
    },
    {
      key: "tickets",
      title: "Tickets & capacity",
      description: hasTickets
        ? `${categories.length} ticket ${categories.length === 1 ? "category" : "categories"} · ${effectiveCapacity} ${effectiveCapacity === 1 ? "seat" : "seats"} in total.`
        : "Set up ticket types and seat limits.",
      action: hasTickets ? "Manage tickets" : "Set up",
      href: `/dashboard/events/${event.id}/tickets`,
      done: hasTickets,
    },
    {
      key: "publish",
      title: "Publishing",
      description:
        event.status === "published"
          ? "Your event is published and publicly accessible."
          : event.status === "closed"
            ? "Page is visible, registrations are paused."
            : "Go live at a shareable event link.",
      action: isPublishedOrClosed ? "Manage visibility" : "Publish",
      href: `/dashboard/events/${event.id}/publish`,
      done: isPublishedOrClosed,
    },
  ];

  const completedSteps = manageSteps.filter((s) => s.done).length;
  const allComplete = completedSteps === manageSteps.length;
  const locationSummary = shortLocation(event);
  const ended = eventPhase(event) === "ended";

  return (
    <div>
      {/* Back navigation */}
      <Link
        href="/dashboard/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-opacity hover:opacity-80"
      >
        <ArrowLeft className="size-4" /> Back to all events
      </Link>

      {/* Top Header */}
      <div className="mt-3.5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {event.name}
            </h1>
            <StatusBadge status={event.status} ended={ended} />
            {event.status === "published" && !ended && (
              <>
                <span aria-hidden="true" className="text-muted-foreground/50">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-foreground ring-1 ring-foreground/[0.08]">
                  <span className="size-1.5 rounded-full bg-emerald-600" />
                  Registration open
                </span>
              </>
            )}
            {(event.status === "closed" || (ended && event.status === "published")) && (
              <>
                <span aria-hidden="true" className="text-muted-foreground/50">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground ring-1 ring-foreground/[0.08]">
                  <span className="size-1.5 rounded-full bg-muted-foreground/60" />
                  {ended ? "Event ended" : "Registration closed"}
                </span>
              </>
            )}
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {event.category} · {formatEventDate(event.event_date)}
            {locationSummary ? ` · ${locationSummary}` : ""}
          </p>
        </div>

        <EventHeaderActions
          eventId={event.id}
          eventName={event.name}
          slug={event.slug}
          status={event.status}
        />
      </div>

      {/* 3-Card KPI Summary */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Users} label="Registrations" value={totalRegistered} />
        <StatCard icon={Ticket} label="Seats remaining" value={seatsRemaining} />
        <StatCard icon={Layers} label="Ticket categories" value={categories.length} />
      </div>

      {/* Main 2-Column Management Workspace */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(340px,1fr)]">
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          {/* Unified Event details card */}
          <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
            <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
              Event details
            </h2>

            {/* Contained cover banner + crisp logo */}
            <div className="relative mt-4 aspect-[16/6.2] overflow-hidden rounded-xl bg-surface-dark">
              {event.banner_url ? (
                <Image
                  src={event.banner_url}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 720px, 100vw"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full items-end bg-gradient-to-br from-surface-dark via-surface-dark to-primary/70 p-5 text-surface-dark-foreground">
                  <p className="font-display text-3xl leading-tight">{event.name}</p>
                </div>
              )}
              {event.logo_url && (
                <div className="absolute bottom-3 left-3 size-14 overflow-hidden rounded-xl border-2 border-card bg-card shadow-sm">
                  <Image
                    src={event.logo_url}
                    alt="Event logo"
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
              )}
            </div>

            {/* About copy */}
            <div className="mt-5">
              <h3 className="font-heading text-sm font-bold tracking-tight text-foreground">
                About this event
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                {event.description || "No description yet."}
              </p>
            </div>

            {/* Structured 2-column metadata table */}
            <div className="mt-5 grid border-t border-border/70 sm:grid-cols-2">
              <MetaCell
                icon={CalendarDays}
                label="Date"
                className="border-b border-border/70 sm:pr-5"
              >
                {formatEventDate(event.event_date)}
              </MetaCell>
              <MetaCell
                icon={Clock}
                label="Time"
                className="border-b border-border/70 sm:border-l sm:pl-5"
              >
                {formatEventTime(event.start_time)} – {formatEventTime(event.end_time)} IST
              </MetaCell>

              <MetaCell
                icon={event.mode === "online" ? Globe : MapPin}
                label={event.mode === "online" ? "Online link" : "Venue"}
                className="border-b border-border/70 sm:pr-5"
              >
                {event.mode === "online" ? event.online_link : event.venue}
              </MetaCell>
              <MetaCell
                icon={Users}
                label="Organizer"
                className="border-b border-border/70 sm:border-l sm:pl-5"
              >
                {event.organizer_name}
              </MetaCell>

              <MetaCell
                icon={Mail}
                label="Contact email"
                className="border-b border-border/70 sm:border-b-0 sm:pr-5"
              >
                {event.contact_email}
              </MetaCell>
              <MetaCell
                icon={Phone}
                label="Contact phone"
                className="sm:border-l sm:border-border/70 sm:pl-5"
              >
                {event.contact_phone || "—"}
              </MetaCell>
            </div>
          </section>

          {/* Recent registrations card */}
          <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                Recent registrations
              </h2>
              <Link
                href={`/dashboard/participants?event=${event.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-opacity hover:opacity-80"
              >
                View participants <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {!recentRegistrations || recentRegistrations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-muted/80 text-muted-foreground">
                  <Users className="size-5" />
                </span>
                <p className="mt-3.5 font-heading text-sm font-bold tracking-tight text-foreground">
                  Ready for your first attendee.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Share your event link to start collecting registrations.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-border/70">
                {recentRegistrations.map((reg) => {
                  const ticketName = categoryNameById.get(reg.ticket_category_id) ?? "Ticket";
                  return (
                    <li
                      key={reg.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {reg.full_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{reg.email}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                          {ticketName}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {reg.reg_code}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <aside className="space-y-6">
          {/* Manage your event card */}
          <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                Manage your event
              </h2>
              {allComplete ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                  All setup steps complete
                </span>
              ) : (
                <span className="text-xs font-medium text-muted-foreground">
                  {completedSteps} of {manageSteps.length} complete
                </span>
              )}
            </div>

            <ol className="mt-4 divide-y divide-border/70">
              {manageSteps.map((step, index) => (
                <li key={step.key}>
                  <Link
                    href={step.href}
                    className="group -mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-muted/45"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                          step.done
                            ? "bg-emerald-600 text-white"
                            : "bg-primary/12 text-primary"
                        }`}
                      >
                        {step.done ? <Check className="size-3.5 stroke-[2.5]" /> : index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{step.title}</p>
                        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                          {step.description}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary transition-transform group-hover:translate-x-0.5">
                      {step.action}
                      <ArrowRight className="size-3.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          {/* Share your event card */}
          <ShareEventCard slug={event.slug} status={event.status} />

          {/* Registration controls card */}
          <RegistrationControlsCard
            eventId={event.id}
            initialStatus={event.status}
            canPublish={hasTickets}
          />
        </aside>
      </div>
    </div>
  );
}
