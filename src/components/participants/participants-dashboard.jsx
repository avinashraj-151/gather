"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import {
  ArrowDownUp,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Inbox,
  Loader2,
  Mail,
  Phone,
  Search,
  Ticket,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";
import { PageHeader } from "@/components/dashboard/page-header";
import { getRegistrationFileUrl } from "@/lib/actions/participants";
import { answerText, formatRegisteredAt, istDay, matchesDateRange, matchesSearch, presetRange } from "@/lib/participants";

const PAGE_SIZE = 20;
const TICKET_COLORS = ["#d83b18", "#221c1b", "#c9822b", "#1f5e43", "#2b4cd8", "#8a4fd8", "#0e7490", "#be185d"];

// Today's date in IST, read in the browser only (the server renders a placeholder),
// so server and browser HTML always match.
const noop = () => () => {};
function useToday() {
  return useSyncExternalStore(noop, () => istDay(new Date().toISOString()), () => null);
}

function initials(name = "") {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="flex size-7 items-center justify-center rounded-lg bg-muted">
          <Icon className="size-3.5" />
        </span>
        {label}
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

// Registrations per day for the last 14 days (bonus: charts).
function DailyChart({ registrations, today }) {
  const days = useMemo(() => {
    if (!today) return [];
    const counts = {};
    registrations.forEach((r) => {
      const d = istDay(r.created_at);
      counts[d] = (counts[d] ?? 0) + 1;
    });
    const [y, m, d] = today.split("-").map(Number);
    return Array.from({ length: 14 }, (_, i) => {
      const date = new Date(Date.UTC(y, m - 1, d - 13 + i));
      const key = date.toISOString().slice(0, 10);
      return {
        key,
        count: counts[key] ?? 0,
        label: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(date),
      };
    });
  }, [registrations, today]);
  const max = Math.max(1, ...days.map((d) => d.count));

  return (
    <div className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Registrations, last 14 days</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{days.reduce((s, d) => s + d.count, 0)} total</span>
      </div>
      <div className="mt-5 flex h-36 items-end gap-1.5" role="img" aria-label="Registrations per day for the last 14 days">
        {days.map((d) => (
          <div key={d.key} className="group relative flex h-full flex-1 flex-col justify-end">
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded-md bg-foreground px-1.5 py-0.5 text-[10px] whitespace-nowrap text-background group-hover:block">
              {d.label}: {d.count}
            </span>
            <div
              className={`w-full rounded-md transition-all ${d.count ? "bg-primary group-hover:bg-primary-hover" : "bg-muted"}`}
              style={{ height: `${d.count ? Math.max(8, (d.count / max) * 100) : 4}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
        <span>{days[0]?.label}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function TicketBreakdown({ tickets, registrations }) {
  const counts = {};
  registrations.forEach((r) => (counts[r.ticket_category_id] = (counts[r.ticket_category_id] ?? 0) + 1));
  return (
    <div className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
      <h2 className="text-sm font-semibold">By ticket</h2>
      <ul className="mt-4 space-y-3.5">
        {tickets.map((t, i) => {
          const n = counts[t.id] ?? 0;
          const pct = t.quantity ? Math.min(100, (n / t.quantity) * 100) : 0;
          return (
            <li key={t.id}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="size-2 rounded-full" style={{ backgroundColor: TICKET_COLORS[i % TICKET_COLORS.length] }} />
                  {t.name}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {n} / {t.quantity}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: TICKET_COLORS[i % TICKET_COLORS.length] }} />
              </div>
            </li>
          );
        })}
        {!tickets.length && <li className="text-xs text-muted-foreground">No ticket categories yet.</li>}
      </ul>
    </div>
  );
}

function FileAnswer({ path }) {
  const [loading, setLoading] = useState(false);
  return (
    <button
      type="button"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        const res = await getRegistrationFileUrl(path);
        setLoading(false);
        if (res.error) toast.error(res.error);
        else window.open(res.url, "_blank", "noopener,noreferrer");
      }}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-muted"
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />}
      {answerText({ type: "file" }, path)}
    </button>
  );
}

function ParticipantDrawer({ reg, onClose, ticketName, eventName, fields }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog.Root open={Boolean(reg)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-card shadow-2xl data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right">
          {reg && (
            <>
              <div className="flex items-start gap-3 border-b px-6 py-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {initials(reg.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="truncate text-lg font-semibold">{reg.full_name}</Dialog.Title>
                  <Dialog.Description className="truncate text-sm text-muted-foreground">{reg.email}</Dialog.Description>
                </div>
                <Dialog.Close className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted" aria-label="Close">
                  <X className="size-4" />
                </Dialog.Close>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-muted/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Registration ID</p>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(reg.reg_code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="mt-0.5 inline-flex cursor-pointer items-center gap-1.5 font-mono text-sm font-semibold"
                    >
                      {reg.reg_code}
                      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5 text-muted-foreground" />}
                    </button>
                  </div>
                  <div className="rounded-xl bg-muted/60 p-3">
                    <p className="text-[11px] text-muted-foreground">Ticket</p>
                    <p className="mt-0.5 truncate text-sm font-semibold">{ticketName}</p>
                  </div>
                </div>

                <dl className="space-y-3 text-sm">
                  <div className="flex items-center gap-3">
                    <Mail className="size-4 shrink-0 text-muted-foreground" />
                    <a href={`mailto:${reg.email}`} className="truncate text-primary hover:underline">{reg.email}</a>
                  </div>
                  {reg.phone && (
                    <div className="flex items-center gap-3">
                      <Phone className="size-4 shrink-0 text-muted-foreground" />
                      <a href={`tel:${reg.phone}`} className="hover:underline">{reg.phone}</a>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                    {formatRegisteredAt(reg.created_at)} IST
                  </div>
                  <div className="flex items-center gap-3">
                    <Ticket className="size-4 shrink-0 text-muted-foreground" />
                    {eventName}
                  </div>
                </dl>

                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Answers</h3>
                  {fields.length ? (
                    <dl className="mt-3 divide-y rounded-xl border">
                      {fields.map((f) => {
                        const value = reg.answers?.[f.id];
                        return (
                          <div key={f.id} className="px-4 py-3">
                            <dt className="text-xs text-muted-foreground">{f.label}</dt>
                            <dd className="mt-1 text-sm break-words">
                              {f.type === "file" && value ? (
                                <FileAnswer path={value} />
                              ) : answerText(f, value) ? (
                                answerText(f, value)
                              ) : (
                                <span className="text-muted-foreground/60">Not answered</span>
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">This event has no custom questions.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ParticipantsDashboard({ events, selected, registrations, tickets, fields }) {
  const router = useRouter();
  const today = useToday();
  const [query, setQuery] = useState("");
  const [ticketFilter, setTicketFilter] = useState("");
  const [datePreset, setDatePreset] = useState(""); // "" | "today" | "7d" | "30d" | "custom"
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState(null);

  const event = events.find((e) => e.id === selected) ?? null;
  const ticketById = useMemo(() => Object.fromEntries(tickets.map((t) => [t.id, t])), [tickets]);
  const eventById = useMemo(() => Object.fromEntries(events.map((e) => [e.id, e])), [events]);
  const fieldsByEvent = useMemo(() => {
    const map = {};
    fields.forEach((f) => (map[f.event_id] ??= []).push(f));
    return map;
  }, [fields]);

  // Registration-date range from the preset (or the two custom date boxes).
  const { from, to } = datePreset === "custom" ? { from: customFrom, to: customTo } : presetRange(datePreset, today);

  const filtered = useMemo(() => {
    const list = registrations.filter(
      (r) =>
        matchesSearch(r, query) &&
        (!ticketFilter || r.ticket_category_id === ticketFilter) &&
        matchesDateRange(r, from, to)
    );
    if (sort === "oldest") list.reverse();
    if (sort === "name") list.sort((a, b) => a.full_name.localeCompare(b.full_name));
    return list;
  }, [registrations, query, ticketFilter, from, to, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);

  // Stats
  const todayCount = today ? registrations.filter((r) => istDay(r.created_at) === today).length : 0;
  const capacity = event
    ? Math.min(event.max_capacity ?? Infinity, tickets.reduce((s, t) => s + t.quantity, 0))
    : tickets.reduce((s, t) => s + t.quantity, 0);
  const fillPct = capacity ? Math.round((registrations.length / capacity) * 100) : 0;
  const ticketCounts = {};
  registrations.forEach((r) => (ticketCounts[r.ticket_category_id] = (ticketCounts[r.ticket_category_id] ?? 0) + 1));
  const topTicketId = Object.entries(ticketCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

  const exportHref = `/dashboard/participants/export?${new URLSearchParams({
    ...(selected ? { event: selected } : {}),
    ...(query.trim() ? { q: query.trim() } : {}),
    ...(ticketFilter ? { ticket: ticketFilter } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  })}`;

  const openReg = registrations.find((r) => r.id === openId) ?? null;
  const resetPage = () => setPage(0);

  return (
    <div>
      <PageHeader
        title="Participants"
        description={event ? `Everyone registered for ${event.name}.` : "Everyone who registered for your events."}
      >
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label="Event"
            value={selected ?? ""}
            onChange={(e) => {
              setTicketFilter("");
              resetPage();
              router.push(e.target.value ? `/dashboard/participants?event=${e.target.value}` : "/dashboard/participants");
            }}
            className="h-10 min-w-52 rounded-full"
          >
            <option value="">All events</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </NativeSelect>
          <a
            href={exportHref}
            aria-disabled={!filtered.length}
            className={`inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover ${
              filtered.length ? "" : "pointer-events-none opacity-50"
            }`}
          >
            <Download className="size-4" /> Export CSV
          </a>
        </div>
      </PageHeader>

      {/* Stats */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total registrations" value={registrations.length} hint={event ? `${Math.max(0, capacity - registrations.length)} seats left` : `Across ${events.length} ${events.length === 1 ? "event" : "events"}`} />
        <StatCard icon={TrendingUp} label="Registered today" value={today ? todayCount : "–"} hint="In IST" />
        <StatCard icon={Ticket} label="Capacity filled" value={capacity ? `${fillPct}%` : "–"} hint={capacity ? `${registrations.length} of ${capacity} seats` : "No tickets yet"} />
        <StatCard icon={CalendarDays} label="Most popular ticket" value={<span className="block truncate text-2xl">{ticketById[topTicketId]?.name ?? "–"}</span>} hint={topTicketId ? `${ticketCounts[topTicketId]} ${ticketCounts[topTicketId] === 1 ? "registration" : "registrations"}` : "No registrations yet"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <DailyChart registrations={registrations} today={today} />
        <TicketBreakdown tickets={event ? tickets : []} registrations={registrations} />
      </div>

      {/* Table */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-foreground/[0.08] bg-card shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3.5 sm:px-5">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                resetPage();
              }}
              placeholder="Search name, email, phone or registration ID"
              aria-label="Search participants"
              className="h-10 w-full rounded-xl border border-input bg-background/50 pr-3 pl-9 text-sm outline-none focus:border-foreground/40 focus:ring-3 focus:ring-foreground/10"
            />
          </div>
          {event && tickets.length > 0 && (
            <NativeSelect
              aria-label="Filter by ticket"
              value={ticketFilter}
              onChange={(e) => {
                setTicketFilter(e.target.value);
                resetPage();
              }}
              className="h-10 w-44 rounded-xl"
            >
              <option value="">All tickets</option>
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </NativeSelect>
          )}
          <NativeSelect
            aria-label="Filter by registration date"
            value={datePreset}
            onChange={(e) => {
              setDatePreset(e.target.value);
              resetPage();
            }}
            className="h-10 w-40 rounded-xl"
          >
            <option value="">Any date</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom range…</option>
          </NativeSelect>
          {datePreset === "custom" && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="date"
                aria-label="Registered from"
                value={customFrom}
                max={customTo || undefined}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  resetPage();
                }}
                className="h-10 rounded-xl border border-input bg-background/50 px-3 text-sm text-foreground outline-none focus:border-foreground/40"
              />
              to
              <input
                type="date"
                aria-label="Registered until"
                value={customTo}
                min={customFrom || undefined}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  resetPage();
                }}
                className="h-10 rounded-xl border border-input bg-background/50 px-3 text-sm text-foreground outline-none focus:border-foreground/40"
              />
            </div>
          )}
          <div className="relative">
            <ArrowDownUp className="pointer-events-none absolute top-1/2 left-3 z-10 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <NativeSelect aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className="h-10 w-40 rounded-xl pl-8">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
            </NativeSelect>
          </div>
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {filtered.length} of {registrations.length}
          </span>
        </div>

        {!registrations.length ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Inbox className="size-5" />
            </span>
            <p className="mt-4 font-medium">No registrations yet</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Share your event link. New registrations show up here the moment they come in.
            </p>
            {event && (
              <Link href={`/event/${event.slug}`} target="_blank" className="mt-5 rounded-full border px-4 py-2 text-sm font-medium hover:bg-muted">
                Open public page
              </Link>
            )}
          </div>
        ) : !filtered.length ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <Search className="size-6 text-muted-foreground" />
            <p className="mt-3 font-medium">No matches</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a different name, email or ticket.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTicketFilter("");
              }}
              className="mt-4 cursor-pointer text-sm font-medium text-primary hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                    <th className="px-5 py-3 font-medium">Attendee</th>
                    <th className="px-3 py-3 font-medium">Registration ID</th>
                    <th className="px-3 py-3 font-medium">Ticket</th>
                    {!event && <th className="px-3 py-3 font-medium">Event</th>}
                    <th className="px-3 py-3 font-medium">Phone</th>
                    <th className="px-5 py-3 text-right font-medium">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visible.map((r) => (
                    <tr
                      key={r.id}
                      tabIndex={0}
                      onClick={() => setOpenId(r.id)}
                      onKeyDown={(e) => e.key === "Enter" && setOpenId(r.id)}
                      className="cursor-pointer transition-colors outline-none hover:bg-muted/40 focus-visible:bg-muted/60"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {initials(r.full_name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium">{r.full_name}</p>
                            <p className="truncate text-xs text-muted-foreground">{r.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs">{r.reg_code}</td>
                      <td className="px-3 py-3">
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                          {ticketById[r.ticket_category_id]?.name ?? "Ticket"}
                        </span>
                      </td>
                      {!event && <td className="max-w-48 truncate px-3 py-3 text-muted-foreground">{eventById[r.event_id]?.name}</td>}
                      <td className="px-3 py-3 text-muted-foreground">{r.phone || "–"}</td>
                      <td className="px-5 py-3 text-right text-xs whitespace-nowrap text-muted-foreground">
                        {formatRegisteredAt(r.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pageCount > 1 && (
              <div className="flex items-center justify-between border-t px-5 py-3 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {currentPage * PAGE_SIZE + 1}–{Math.min(filtered.length, (currentPage + 1) * PAGE_SIZE)} of {filtered.length}
                </span>
                <div className="flex gap-1">
                  <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} aria-label="Previous page" className="flex size-8 cursor-pointer items-center justify-center rounded-lg border hover:bg-muted disabled:pointer-events-none disabled:opacity-40">
                    <ChevronLeft className="size-4" />
                  </button>
                  <button type="button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)} aria-label="Next page" className="flex size-8 cursor-pointer items-center justify-center rounded-lg border hover:bg-muted disabled:pointer-events-none disabled:opacity-40">
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <ParticipantDrawer
        reg={openReg}
        onClose={() => setOpenId(null)}
        ticketName={ticketById[openReg?.ticket_category_id]?.name ?? "Ticket"}
        eventName={eventById[openReg?.event_id]?.name ?? ""}
        fields={fieldsByEvent[openReg?.event_id] ?? []}
      />
    </div>
  );
}
