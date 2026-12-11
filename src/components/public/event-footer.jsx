import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatEventDate } from "@/lib/format";
import { isLightColor, SECTION_CATALOG } from "@/lib/page-builder";

const SECTION_LABELS = Object.fromEntries(
  SECTION_CATALOG.map((item) => [item.type, item.shortLabel])
);

function shortVenue(event) {
  if (event.mode === "online") return "Online";
  const raw = event.venue?.trim();
  if (!raw) return null;
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : raw;
}

export function EventFooter({ event, config, theme, compact = false }) {
  const darkBg = !isLightColor(theme?.background || "#f5f4f3");
  const year = new Date().getFullYear();
  const hostName = event.organizer_name?.trim() || event.name;
  const location = shortVenue(event);

  const navSections = !compact
    ? (config?.sections ?? [])
        .filter((s) => !s.hidden && s.type !== "hero")
        .slice(0, 5)
        .map((s) => ({
          id: s.id,
          label: SECTION_LABELS[s.type] ?? s.label ?? s.type,
        }))
    : [];

  const borderTone = darkBg ? "border-white/10" : "border-foreground/[0.08]";
  const textPrimary = darkBg ? "text-white" : "text-foreground";
  const textMuted = darkBg ? "text-white/60" : "text-muted-foreground";
  const linkHover = darkBg ? "hover:text-white" : "hover:text-foreground";
  const wordmarkTone = darkBg
    ? "from-white/[0.13] via-white/[0.06] to-white/[0.015] group-hover:from-white/[0.2] group-hover:via-white/[0.1]"
    : "from-foreground/[0.12] via-foreground/[0.06] to-foreground/[0.01] group-hover:from-foreground/[0.18] group-hover:via-foreground/[0.09]";

  return (
    <footer
      className={`overflow-hidden ${
        compact ? "mt-8" : "mt-4 pb-16 lg:pb-0"
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {!compact && (
          <div className="flex flex-col justify-between gap-6 py-8 sm:flex-row sm:items-center">
            {/* Event identity */}
            <div className="flex min-w-0 items-center gap-3">
              {event.logo_url && (
                <span
                  className={`relative size-9 shrink-0 overflow-hidden rounded-xl border ${borderTone} bg-card`}
                >
                  <Image
                    src={event.logo_url}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </span>
              )}
              <div className="min-w-0">
                <p
                  className={`truncate font-heading text-sm font-bold tracking-tight ${textPrimary}`}
                >
                  {event.name}
                </p>
                <p className={`mt-0.5 truncate text-xs ${textMuted}`}>
                  Hosted by {hostName}
                  {event.event_date ? ` · ${formatEventDate(event.event_date)}` : ""}
                  {location ? ` · ${location}` : ""}
                </p>
              </div>
            </div>

            {/* Section jump links */}
            {navSections.length > 0 && (
              <nav
                aria-label="Event sections"
                className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium"
              >
                {navSections.map((item) => (
                  <a
                    key={item.id}
                    href={`#section-${item.id}`}
                    className={`transition-colors ${textMuted} ${linkHover}`}
                  >
                    {item.label}
                  </a>
                ))}
                <Link
                  href={`/event/${event.slug}/register`}
                  className={`transition-colors ${textMuted} ${linkHover}`}
                >
                  Register
                </Link>
              </nav>
            )}
          </div>
        )}

        {/* Meta strip above giant wordmark */}
        <div className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
          <span className={`text-xs ${textMuted}`}>
            © {year} {hostName}
          </span>

          <Link
            href="/signup"
            className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${textMuted} ${linkHover}`}
          >
            Host your own event with Gather
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Full-bleed monumental footer wordmark */}
      <Link
        href="/"
        aria-label="Made with Gather"
        className="group block w-full overflow-hidden pt-1 select-none"
      >
        <p
          className={`w-full translate-y-[14%] bg-gradient-to-b bg-clip-text text-center font-heading text-[clamp(2.25rem,9.6vw,9rem)] leading-[0.84] font-extrabold tracking-[-0.045em] whitespace-nowrap text-transparent transition-all duration-300 ${wordmarkTone}`}
        >
          Made with Gather
        </p>
      </Link>
    </footer>
  );
}
