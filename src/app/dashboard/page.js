import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Globe,
  History,
  MapPin,
  Megaphone,
  PencilLine,
  Plus,
  Ticket,
  Upload,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/page-header";
import { eventPhase } from "@/lib/event-time";
import { requireOrg } from "@/lib/auth";

const BANNER_BG = "#241c1a"; // matches the left edge of public/dashboard-empty-banner.jpg

const STATUS_BADGE = {
  published: {
    label: "Published",
    className: "bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-600/15",
  },
  draft: {
    label: "Draft",
    className: "bg-amber-500/12 text-amber-800 ring-1 ring-amber-600/15",
  },
  closed: {
    label: "Closed",
    className: "bg-muted text-muted-foreground ring-1 ring-foreground/[0.06]",
  },
};

const AVATAR_TONES = [
  "bg-surface-dark text-surface-dark-foreground",
  "bg-primary/15 text-primary",
  "bg-[#e9dfd5] text-foreground",
  "bg-primary text-primary-foreground",
];

const ONBOARDING_STEPS = [
  {
    num: "01",
    icon: CalendarDays,
    title: "Create your event",
    body: "Set the details for your gathering.",
  },
  {
    num: "02",
    icon: PencilLine,
    title: "Design your page",
    body: "Make it yours with a few clicks.",
  },
  {
    num: "03",
    icon: Upload,
    title: "Publish and share",
    body: "Go live and invite your people.",
  },
];

function formatEventDate(dateStr) {
  if (!dateStr) return "—";
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatRelativeTime(isoString, nowMs) {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(
    new Date(isoString)
  );
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function StatCard({ icon: Icon, label, value, helper }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.04)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-foreground/80">{label}</p>
        <Icon className="size-5 shrink-0 text-primary/85" strokeWidth={1.75} />
      </div>
      <p className="mt-2.5 text-4xl font-bold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-muted-foreground">{helper}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const { supabase, org } = await requireOrg();

  const { data: rawEvents } = await supabase
    .from("events")
    .select(
      "id, slug, name, event_date, start_time, end_time, mode, venue, banner_url, status, is_taken_down, registrations(count)"
    )
    .eq("org_id", org.id)
    .order("event_date", { ascending: true });

  const events = (rawEvents ?? []).map((event) => ({
    ...event,
    regCount: event.registrations?.[0]?.count ?? 0,
  }));

  const eventIds = events.map((e) => e.id);
  let recentRegistrations = [];
  if (eventIds.length > 0) {
    const { data: rawRegs } = await supabase
      .from("registrations")
      .select("id, full_name, email, created_at, events(id, name), ticket_categories(name)")
      .in("event_id", eventIds)
      .order("created_at", { ascending: false })
      .limit(5);
    recentRegistrations = rawRegs ?? [];
  }

  const nowMs = new Date().getTime();

  // An event moves to "Past" as soon as its end time (IST) has passed, not at midnight.
  const upcomingEvents = events.filter((e) => eventPhase(e, nowMs) !== "ended");
  const pastEvents = events
    .filter((e) => eventPhase(e, nowMs) === "ended")
    .sort((a, b) => (a.event_date < b.event_date ? 1 : -1));

  const totalEvents = events.length;
  const activeEvents = upcomingEvents.filter(
    (e) => e.status === "published" && !e.is_taken_down
  ).length;
  const totalRegistrations = events.reduce((sum, e) => sum + e.regCount, 0);
  const isEmpty = totalEvents === 0;

  return (
    <div className="space-y-5">
      {/* Header row — same layout whether empty or populated */}
      <PageHeader
        title="Overview"
        description={
          isEmpty ? "A little planning. A great gathering." : "Your events, all in one place."
        }
      >
        <Button
          asChild
          variant={isEmpty ? "outline" : "default"}
          size="lg"
          className={
            isEmpty
              ? "h-10 rounded-xl border-primary/40 bg-card px-4 text-sm font-medium text-primary hover:border-primary/60 hover:bg-primary/5 hover:text-primary"
              : "h-10 rounded-full px-5 text-sm font-medium shadow-xs"
          }
        >
          <Link href="/dashboard/events/new">
            <Plus data-icon="inline-start" /> Create event
          </Link>
        </Button>
      </PageHeader>

      {/* 3 KPI cards — identical card layout in both empty and populated states */}
      <section aria-label="Summary metrics" className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={CalendarDays}
          label="Total events"
          value={totalEvents}
          helper={totalEvents === 0 ? "Your events start here." : "Created by your team."}
        />
        <StatCard
          icon={Megaphone}
          label="Active events"
          value={activeEvents}
          helper="Published and upcoming."
        />
        <StatCard
          icon={Ticket}
          label="Total registrations"
          value={totalRegistrations}
          helper={
            totalRegistrations === 0 ? "Ready for your first guest." : "Confirmed across all events."
          }
        />
      </section>

      {/* First-gathering onboarding banner (shown only before the first event exists) */}
      {isEmpty && (
        <section
          className="relative overflow-hidden rounded-2xl text-surface-dark-foreground shadow-[0_18px_42px_-20px_rgba(34,28,27,0.45)] ring-1 ring-inset ring-white/10"
          style={{ backgroundColor: BANNER_BG }}
        >
          <div className="pointer-events-none absolute inset-0 hidden md:block">
            <Image
              src="/dashboard-empty-banner.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 1100px, 100vw"
              className="object-cover object-right"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to right, ${BANNER_BG} 0%, ${BANNER_BG}f5 42%, ${BANNER_BG}40 58%, transparent 74%)`,
              }}
            />
          </div>

          <div className="relative z-10 max-w-lg px-7 py-8 sm:px-10 sm:py-10">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">
              Your first gathering
            </p>
            <h2 className="mt-3 font-display text-4xl leading-[1.03] tracking-tight sm:text-[2.75rem]">
              Make room for
              <br />
              something great.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-surface-dark-foreground/75">
              Create an event page, open registrations, and bring your people together.
            </p>
            <Button
              asChild
              size="lg"
              className="group mt-6 h-11 rounded-full px-6 text-sm font-medium shadow-md transition-colors hover:bg-primary-hover"
            >
              <Link href="/dashboard/events/new">
                Create your first event
                <ArrowRight
                  data-icon="inline-end"
                  className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                />
              </Link>
            </Button>
          </div>

          <div className="relative aspect-[16/9] w-full md:hidden">
            <Image
              src="/dashboard-empty-banner.jpg"
              alt="3D clay desk calendar, vermilion event ticket, and map pin"
              fill
              sizes="100vw"
              className="object-cover object-right"
            />
          </div>
        </section>
      )}

      {/* Main 2-column content grid — same layout whether empty or populated */}
      <div className="grid items-start gap-5 lg:grid-cols-[1.45fr_1fr]">
        {/* Left column: Upcoming events + Past events */}
        <section className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(34,28,27,0.04)]">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-tight">Upcoming events</h2>
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {upcomingEvents.length}
              </span>
            </div>
            <Link
              href="/dashboard/events"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary transition-colors hover:text-primary-hover"
            >
              View all <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-11 text-center">
              <CalendarDays className="size-9 text-muted-foreground/50" strokeWidth={1.5} />
              <p className="mt-3.5 font-semibold text-foreground">No upcoming events yet.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your next event will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {upcomingEvents.slice(0, 4).map((event) => {
                const badge = STATUS_BADGE[event.status] ?? STATUS_BADGE.draft;
                const locationText =
                  event.mode === "online"
                    ? "Online"
                    : event.venue || (event.mode === "hybrid" ? "Hybrid" : "Venue TBD");
                return (
                  <li
                    key={event.id}
                    className="flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center"
                  >
                    <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-xl border bg-surface-dark sm:w-32">
                      {event.banner_url ? (
                        <Image
                          src={event.banner_url}
                          alt={event.name}
                          fill
                          sizes="(min-width: 640px) 128px, 100vw"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-surface-dark via-surface-dark to-primary/70 p-3 text-surface-dark-foreground">
                          <span className="size-2 rounded-full bg-primary" />
                          <p className="line-clamp-2 font-display text-sm leading-tight">
                            {event.name}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold tracking-tight text-foreground">
                        {event.name}
                      </p>
                      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 shrink-0" />
                          {formatEventDate(event.event_date)}
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          {event.mode === "online" ? (
                            <Globe className="size-3.5 shrink-0" />
                          ) : (
                            <MapPin className="size-3.5 shrink-0" />
                          )}
                          <span className="truncate">{locationText}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>

                      <div className="border-l border-border/80 pl-4 leading-tight">
                        <p className="text-base font-semibold text-foreground tabular-nums">
                          {event.regCount}
                        </p>
                        <p className="text-xs text-muted-foreground">registrations</p>
                      </div>

                      <Link
                        href="/dashboard/events"
                        className="inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap text-primary transition-colors hover:text-primary-hover"
                      >
                        Manage <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Past events — compact inline footer when empty, expands into a clean table when populated */}
          {pastEvents.length === 0 ? (
            <div className="flex items-center gap-3.5 border-t px-6 py-4 text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <History className="size-4 text-muted-foreground" />
                Past events
              </span>
              <span aria-hidden="true" className="h-4 w-px bg-border" />
              <span className="text-muted-foreground">No past events yet.</span>
            </div>
          ) : (
            <div className="border-t">
              <div className="flex items-center gap-2 border-b px-6 py-3.5">
                <History className="size-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold tracking-tight text-foreground">Past events</h3>
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                  {pastEvents.length}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                      <th className="px-6 py-2.5 font-medium">Event</th>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Registrations</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-6 py-2.5 text-right font-medium">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pastEvents.slice(0, 5).map((event) => (
                      <tr key={event.id} className="transition-colors hover:bg-muted/35">
                        <td className="px-6 py-3.5 font-medium text-foreground">{event.name}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatEventDate(event.event_date)}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-foreground tabular-nums">
                          {event.regCount}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                            Completed
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <Link
                            href="/dashboard/participants"
                            className="inline-flex items-center gap-1 text-sm font-medium text-primary transition-colors hover:text-primary-hover"
                          >
                            View participants <ArrowRight className="size-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Right column: Recent registrations */}
        <section className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(34,28,27,0.04)]">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-foreground/75" />
              <h2 className="text-base font-semibold tracking-tight">Recent registrations</h2>
            </div>
            {recentRegistrations.length > 0 && (
              <Link
                href="/dashboard/participants"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary-hover"
              >
                All <ArrowRight className="size-3" />
              </Link>
            )}
          </div>

          {recentRegistrations.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
              <div className="flex items-end -space-x-2" aria-hidden="true">
                <span className="flex size-9 items-center justify-center rounded-full bg-[#e6dfd8] ring-2 ring-card">
                  <span className="size-3.5 rounded-full bg-[#c9beb4]" />
                </span>
                <span className="z-10 flex size-11 items-center justify-center rounded-full bg-[#ddd4cc] ring-2 ring-card">
                  <span className="size-4 rounded-full bg-[#b5a79b]" />
                </span>
                <span className="flex size-9 items-center justify-center rounded-full bg-[#e6dfd8] ring-2 ring-card">
                  <span className="size-3.5 rounded-full bg-[#c9beb4]" />
                </span>
              </div>

              <p className="mt-4 font-semibold text-foreground">Waiting for your first hello.</p>
              <p className="mt-1 max-w-[260px] text-sm leading-relaxed text-muted-foreground">
                Once your event is published, new registrations will appear here.
              </p>

              <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-medium text-primary">
                <span className="size-1.5 rounded-full bg-primary" />
                Live updates when guests register.
              </span>
            </div>
          ) : (
            <ul className="divide-y">
              {recentRegistrations.map((reg, index) => (
                <li
                  key={reg.id}
                  className="flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-muted/35"
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold tracking-tight ${
                      AVATAR_TONES[index % AVATAR_TONES.length]
                    }`}
                  >
                    {getInitials(reg.full_name)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {reg.full_name}
                      </p>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatRelativeTime(reg.created_at, nowMs)}
                      </span>
                    </div>
                    <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      <p className="flex items-center gap-1.5 truncate">
                        <CalendarDays className="size-3.5 shrink-0" />
                        <span className="truncate">{reg.events?.name ?? "Event"}</span>
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <Ticket className="size-3.5 shrink-0" />
                        <span className="truncate">
                          {reg.ticket_categories?.name ?? "General"}
                        </span>
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom 3-step onboarding bar (shown only before the first event exists) */}
      {isEmpty && (
        <section
          aria-label="Getting started steps"
          className="grid items-center gap-5 pt-2 lg:grid-cols-[200px_1fr]"
        >
          <div>
            <p className="text-sm font-semibold tracking-tight text-foreground">
              Get started with Gather
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              A simple path to your first event.
            </p>
          </div>

          <ol className="grid gap-4 sm:grid-cols-3">
            {ONBOARDING_STEPS.map(({ num, icon: Icon, title, body }, index) => (
              <li key={num} className="relative flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-semibold text-primary">
                  {num}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{title}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
                </div>
                {index < ONBOARDING_STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="mt-3.5 hidden h-px w-6 shrink-0 bg-border xl:block"
                  />
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
