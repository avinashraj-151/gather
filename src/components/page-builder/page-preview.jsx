"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  Globe,
  Layers,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Phone,
  Sparkles,
  Ticket,
  UserRound,
  Users,
} from "lucide-react";
import { BACKGROUND_OPTIONS, SECTION_CATALOG, isLightColor } from "@/lib/page-builder";
import { formatEventDate, formatEventTime } from "@/lib/format";

// Only real web links ("example.com" becomes "https://example.com"); anything else
// (like "javascript:") is dropped so a sponsor link can't run code.
function safeLink(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function initials(name) {
  const parts = String(name || "Speaker").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// "Inspiring talks: Learn from real experiences" -> title + small note under it.
// The three starter highlights get a note automatically.
const DEFAULT_HIGHLIGHT_NOTES = {
  "inspiring talks": "Learn from real experiences",
  "hands-on sessions": "Turn ideas into next steps",
  "new connections": "Meet your next collaborator",
};
function splitHighlight(text) {
  const [title, ...rest] = String(text).split(":");
  const note = rest.join(":").trim() || DEFAULT_HIGHLIGHT_NOTES[title.trim().toLowerCase()] || "";
  return { title: title.trim(), note };
}

function shortVenueCity(address) {
  const raw = String(address || "").trim();
  if (!raw) return "";
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : raw;
}

function sponsorInitials(name) {
  const cleaned = String(name || "P")
    .replace(/&/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!cleaned.length) return "P";
  if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
  return `${cleaned[0][0]}${cleaned[1][0]}`.toUpperCase();
}

function SponsorsStrip({
  items,
  isMobile,
  isDark,
  accent,
  borderSubtle,
  cardSurface,
  textMuted,
  onSelectSection,
}) {
  const isCarousel = items.length > 4;
  const perView = isMobile ? 1 : 4;
  const maxIndex = Math.max(0, items.length - perView);
  const [rawIndex, setRawIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!isCarousel || paused || maxIndex <= 0) return;
    const id = setInterval(() => {
      setRawIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 3000);
    return () => clearInterval(id);
  }, [isCarousel, paused, maxIndex]);

  const index = maxIndex > 0 ? Math.min(rawIndex, maxIndex) : 0;

  const renderSponsor = (sp, idx) => {
    const href = safeLink(sp.url);
    const inner = (
      <>
        {sp.logoUrl ? (
          <div className="relative h-14 w-32 shrink-0 overflow-hidden">
            <Image
              src={sp.logoUrl}
              alt={sp.name || "Partner logo"}
              fill
              unoptimized
              className="object-contain transition-transform duration-300 group-hover/sp:scale-105"
            />
          </div>
        ) : (
          <span
            style={{
              backgroundColor: `${accent}14`,
              color: accent,
            }}
            className={`flex size-14 shrink-0 items-center justify-center rounded-2xl border font-heading text-lg font-bold tracking-tight transition-transform duration-300 group-hover/sp:scale-105 ${borderSubtle}`}
          >
            {sponsorInitials(sp.name)}
          </span>
        )}
        <p className="mt-4 w-full truncate font-heading text-lg font-bold tracking-tight">
          {sp.name || "Partner"}
        </p>
        {sp.tier && (
          <p className={`mt-1 w-full truncate text-xs font-medium ${textMuted}`}>{sp.tier}</p>
        )}
      </>
    );

    const cardClass = `group/sp flex h-full flex-col items-center justify-center rounded-2xl border px-6 py-7 text-center transition-all duration-300 ${borderSubtle} ${cardSurface} ${
      isDark
        ? "hover:border-white/20"
        : "shadow-[0_2px_10px_-4px_rgba(34,28,27,0.07)] hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-18px_rgba(34,28,27,0.16)]"
    }`;

    return href && !onSelectSection ? (
      <a
        key={idx}
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={cardClass}
      >
        {inner}
      </a>
    ) : (
      <div key={idx} className={cardClass}>
        {inner}
      </div>
    );
  };

  if (!isCarousel) {
    const colClass = isMobile
      ? "grid-cols-1"
      : items.length === 1
        ? "mx-auto max-w-xs grid-cols-1"
        : items.length === 2
          ? "mx-auto max-w-2xl grid-cols-2"
          : items.length === 3
            ? "mx-auto max-w-5xl grid-cols-3"
            : "grid-cols-4";

    return <div className={`mt-8 grid gap-5 ${colClass}`}>{items.map(renderSponsor)}</div>;
  }

  return (
    <div
      className="mt-8 overflow-hidden py-2"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="-mx-2.5 flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ transform: `translate3d(-${(index * 100) / perView}%, 0, 0)` }}
      >
        {items.map((sp, idx) => (
          <div
            key={idx}
            style={{ flex: `0 0 ${100 / perView}%` }}
            className="min-w-0 px-2.5"
          >
            {renderSponsor(sp, idx)}
          </div>
        ))}
      </div>
    </div>
  );
}

function FaqAccordion({
  items,
  isDark,
  accent,
  borderSubtle,
  cardSurface,
  textMuted,
  interactive,
}) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="mx-auto mt-8 max-w-3xl space-y-3">
      {items.map((faq, idx) => {
        const isOpen = interactive ? openIndex === idx : idx === 0;
        return (
          <div
            key={idx}
            style={isOpen ? { borderColor: `${accent}45` } : undefined}
            className={`overflow-hidden rounded-2xl border transition-all duration-300 ${
              isOpen
                ? isDark
                  ? "bg-white/[0.08]"
                  : "bg-white shadow-[0_12px_30px_-18px_rgba(34,28,27,0.18)]"
                : `${borderSubtle} ${cardSurface}`
            }`}
          >
            {interactive ? (
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
              >
                <span className="font-heading text-[15px] font-bold tracking-tight sm:text-base">
                  {faq.question || "Question"}
                </span>
                <span
                  style={
                    isOpen
                      ? { backgroundColor: `${accent}16`, color: accent }
                      : undefined
                  }
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${
                    isOpen
                      ? ""
                      : isDark
                        ? "bg-white/[0.06] text-white/60"
                        : "bg-[#221c1b]/[0.05] text-[#6e6563]"
                  }`}
                >
                  <ChevronDown
                    className={`size-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isOpen ? "rotate-180" : "rotate-0"
                    }`}
                  />
                </span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5">
                <span className="font-heading text-[15px] font-bold tracking-tight sm:text-base">
                  {faq.question || "Question"}
                </span>
                <span
                  style={
                    isOpen
                      ? { backgroundColor: `${accent}16`, color: accent }
                      : undefined
                  }
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                    isOpen
                      ? ""
                      : isDark
                        ? "bg-white/[0.06] text-white/60"
                        : "bg-[#221c1b]/[0.05] text-[#6e6563]"
                  }`}
                >
                  <ChevronDown className={`size-4 ${isOpen ? "rotate-180" : ""}`} />
                </span>
              </div>
            )}

            {faq.answer && (
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <p className={`px-5 pb-5 text-sm leading-relaxed sm:px-6 sm:pb-6 ${textMuted}`}>
                    {faq.answer}
                  </p>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const HIGHLIGHT_ICONS = [Megaphone, Layers, Users, Sparkles];
const SCHEDULE_ICONS = [Clock, CheckCircle2, Users, MessageSquare, CalendarDays];

function getSectionShortLabel(type) {
  return SECTION_CATALOG.find((s) => s.type === type)?.shortLabel ?? "Section";
}

export function getHeadingFontClass(fontId, template) {
  if (fontId === "jakarta") return "font-heading font-bold";
  if (fontId === "serif") return "font-display font-normal";
  // "geist" uses editorial serif on the Editorial template, crisp bold sans on Modern/Minimal
  return template === "editorial" ? "font-display font-normal" : "font-heading font-bold";
}

function SelectableBlock({ section, selected, onSelect, accent, dark, children }) {
  const shortLabel = getSectionShortLabel(section.type);

  // Preview mode: no outlines or click-to-edit, just the page as visitors see it.
  if (!onSelect) {
    return (
      <div id={`section-${section.id}`} data-section-id={section.id} className="scroll-mt-24">
        {children}
      </div>
    );
  }

  return (
    <div
      data-section-id={section.id}
      role="button"
      tabIndex={0}
      aria-label={`Edit ${shortLabel} section`}
      onClick={() => onSelect(section.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(section.id);
        }
      }}
      style={selected ? { borderColor: accent } : undefined}
      className={`group/block relative cursor-pointer rounded-xl border transition-all duration-150 outline-none ${selected
        ? "border-[1.5px] shadow-[0_0_0_3px_rgba(216,59,24,0.08)]"
        : dark
          ? "border-transparent hover:border-white/20"
          : "border-transparent hover:border-foreground/15"
        }`}
    >
      {selected && (
        <span
          style={{ backgroundColor: accent }}
          className="pointer-events-none absolute -top-3 left-4 z-10 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-white shadow-xs"
        >
          {shortLabel}
        </span>
      )}
      {children}
    </div>
  );
}

export function PagePreview({
  event,
  config,
  selectedId,
  onSelectSection,
  viewport = "desktop",
  zoom = "fit",
  onResolvedZoom,
  // publicMode: the real public page (/event/<slug>). Full width, no scaling, responsive,
  // and the hero/header buttons link to the registration page.
  publicMode = false,
}) {
  const containerRef = useRef(null);
  const innerRef = useRef(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const [publicWidth, setPublicWidth] = useState(0);
  const isMobile = publicMode ? publicWidth > 0 && publicWidth < 720 : viewport === "mobile";
  const baseWidth = isMobile ? 390 : 860;

  // Public page: pick the mobile or desktop layout from the real screen width.
  useEffect(() => {
    if (!publicMode) return;
    const measure = () => setPublicWidth(window.innerWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [publicMode]);

  // Measure the canvas width (for auto-fit) and the preview's unscaled height
  // (so transform: scale() never leaves empty gray dead space at the bottom).
  useEffect(() => {
    const container = containerRef.current;
    const inner = innerRef.current;
    if (!container || !inner) return;

    const measure = () => {
      setAvailableWidth(container.clientWidth);
      setContentHeight(inner.offsetHeight);
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [isMobile]);

  const effectiveScale =
    zoom === "fit"
      ? availableWidth > 0
        ? Math.min(1, availableWidth / baseWidth)
        : 0.85
      : zoom / 100;

  useEffect(() => {
    if (onResolvedZoom) onResolvedZoom(Math.round(effectiveScale * 100));
  }, [effectiveScale, onResolvedZoom]);

  // The hero button: a link to the registration form on the public page, plain text in the builder.
  const Cta = publicMode ? "a" : "span";
  const registerHref = `/event/${event.slug}/register`;
  const ctaProps = publicMode ? { href: registerHref } : {};

  const accent = config.theme?.accent || "#d83b18";
  const bg = config.theme?.background || "#f5f4f3";
  const fontId = config.theme?.font || "geist";
  const template = config.template || "editorial";

  const bgMeta = BACKGROUND_OPTIONS.find((b) => b.value.toLowerCase() === bg.toLowerCase());
  const isDark = Boolean(bgMeta?.dark);
  // Works for preset swatches and custom colors: dark text on light accents, light text on dark ones.
  const ctaTextColor = isLightColor(accent) ? "#221c1b" : "#faf8f6";

  const headingFont = getHeadingFontClass(fontId, template);
  const textPrimary = isDark ? "text-[#f5f4f3]" : "text-[#221c1b]";
  const textMuted = isDark ? "text-[#b3a8a4]" : "text-[#6e6563]";
  const borderSubtle = isDark ? "border-white/10" : "border-[#221c1b]/10";
  const cardSurface = isDark ? "bg-white/[0.06]" : "bg-white/80";

  // Hidden sections stay in the builder's list but are left off the page.
  const visibleSections = config.sections.filter((s) => !s.hidden);

  const navSections = visibleSections.filter((s) =>
    ["about", "schedule", "speakers", "venue", "faqs"].includes(s.type)
  );

  const dateLabel = event.event_date ? formatEventDate(event.event_date) : "Date TBD";
  const timeLabel = event.start_time ? formatEventTime(event.start_time) : "";
  const locationLabel =
    event.mode === "online" ? "Online event" : event.venue || "Venue TBD";

  const scaledWidth = Math.ceil(baseWidth * effectiveScale);
  const scaledHeight = contentHeight > 0 ? Math.ceil(contentHeight * effectiveScale) : undefined;

  return (
    <div ref={containerRef} className="w-full">
      <div
        style={publicMode ? undefined : { width: scaledWidth, height: scaledHeight }}
        className="mx-auto"
      >
        <div
          ref={innerRef}
          style={
            publicMode
              ? undefined
              : {
                width: baseWidth,
                transform: effectiveScale !== 1 ? `scale(${effectiveScale})` : undefined,
                transformOrigin: "top left",
              }
          }
          className={
            publicMode
              ? "mx-auto max-w-6xl"
              : "transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
          }
        >
          <div
            style={{ backgroundColor: bg }}
            className={`${publicMode ? "overflow-clip" : "overflow-hidden"} transition-colors duration-300 ${publicMode
              ? ""
              : `rounded-2xl border shadow-[0_24px_60px_-24px_rgba(34,28,27,0.22)] ${isDark ? "border-white/10" : "border-foreground/[0.08]"
              }`
              } ${textPrimary}`}
          >
            {/* Event public top navigation */}
            {/* Public page: a floating "glass" pill that stays at the top while scrolling.
              Builder preview: a normal bar, so the canvas looks like the page at the top. */}
            <header
              className={
                publicMode
                  ? `sticky top-3 z-30 mx-3 mt-3 flex items-center justify-between gap-4 rounded-full border py-2 pr-2 pl-5 shadow-[0_10px_30px_-12px_rgba(34,28,27,0.25)] backdrop-blur-xl backdrop-saturate-150 sm:mx-6 ${isDark ? "border-white/10 bg-[#1c1716]/70" : "border-[#221c1b]/[0.08] bg-white/70"
                  }`
                  : `flex items-center justify-between gap-4 border-b px-6 py-4 ${borderSubtle} ${isMobile ? "px-5" : "px-9"}`
              }
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {event.logo_url ? (
                  <div className="relative size-7 shrink-0 overflow-hidden rounded-lg">
                    <Image src={event.logo_url} alt="" fill unoptimized className="object-cover" />
                  </div>
                ) : (
                  <span
                    style={{ backgroundColor: accent }}
                    className="size-2.5 shrink-0 rounded-full"
                  />
                )}
                <span className="truncate text-xs font-bold tracking-[0.12em] uppercase">
                  {event.name}
                </span>
              </div>

              {!isMobile && (
                <nav className={`flex items-center gap-5 text-xs ${textMuted} ${publicMode ? "ml-auto" : ""}`}>
                  {navSections.slice(0, 4).map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() =>
                        onSelectSection
                          ? onSelectSection(sec.id)
                          : document
                            .querySelector(`[data-section-id="${sec.id}"]`)
                            ?.scrollIntoView({ behavior: "smooth", block: "start" })
                      }
                      className="cursor-pointer transition-opacity hover:opacity-100"
                    >
                      {getSectionShortLabel(sec.type)}
                    </button>
                  ))}
                </nav>
              )}
              {/* Public page: a register button that stays visible while scrolling */}
              {publicMode && (
                <a
                  href={registerHref}
                  style={{ backgroundColor: accent, color: ctaTextColor }}
                  className="inline-flex h-9 shrink-0 items-center rounded-full px-4 text-xs font-semibold shadow-sm transition-[filter] hover:brightness-110"
                >
                  Register
                </a>
              )}
            </header>

            {/* Sections list */}
            <div className={`${publicMode && !isMobile ? "space-y-16 px-6 pt-6 pb-8 sm:px-8" : `space-y-4 ${isMobile ? "p-4" : "p-6"}`}`}>
              {visibleSections.map((section) => {
                const isSelected = selectedId === section.id;
                const d = section.data || {};

                if (section.type === "hero") {
                  const heroImg = d.imageUrl || event.banner_url;
                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      {template === "modern" ? (
                        <div className={`relative overflow-hidden rounded-[24px] bg-[#221c1b] text-[#faf8f6] shadow-[0_32px_80px_-32px_rgba(34,28,27,0.5)] ${publicMode && !isMobile ? "flex min-h-[560px] items-end" : ""}`}>
                          {heroImg && (
                            <Image
                              src={heroImg}
                              alt=""
                              fill
                              unoptimized
                              className="object-cover opacity-55"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#221c1b] via-[#221c1b]/55 to-transparent" />
                          <div className={`relative z-10 w-full ${isMobile ? "p-6 pt-20" : publicMode ? "p-12 pt-32" : "p-10 pt-24"}`}>
                            {d.eyebrow && (
                              <p className="text-xs font-semibold tracking-[0.2em] text-white/75 uppercase">
                                {d.eyebrow}
                              </p>
                            )}
                            <h1
                              className={`mt-3 max-w-2xl tracking-tight ${headingFont} ${isMobile
                                ? "text-4xl leading-[1.02]"
                                : publicMode
                                  ? "text-6xl leading-[0.98]"
                                  : "text-5xl leading-[1.02]"
                                }`}
                            >
                              {d.heading || event.name}
                            </h1>
                            {d.subheading && (
                              <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80">
                                {d.subheading}
                              </p>
                            )}
                            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/85">
                              <span className="inline-flex items-center gap-2">
                                <CalendarDays className="size-4" />
                                {dateLabel}
                                {timeLabel ? ` · ${timeLabel}` : ""}
                              </span>
                              <span className="inline-flex items-center gap-2">
                                {event.mode === "online" ? (
                                  <Globe className="size-4" />
                                ) : (
                                  <MapPin className="size-4" />
                                )}
                                {locationLabel}
                              </span>
                            </div>
                            <Cta {...ctaProps}
                              style={{ backgroundColor: accent, color: ctaTextColor }}
                              className="mt-7 inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold shadow-md transition-[filter] hover:brightness-110"
                            >
                              {d.ctaLabel || "Register for free"} <ArrowRight className="size-4" />
                            </Cta>
                            {heroImg && (
                              <div className="relative mt-7 aspect-[16/9] w-full overflow-hidden rounded-xl">
                                <Image
                                  src={heroImg}
                                  alt=""
                                  fill
                                  unoptimized
                                  className="object-cover"
                                />
                              </div>
                            )}
                          </div>
                          <Cta {...ctaProps}
                            style={{ backgroundColor: accent, color: ctaTextColor }}
                            className="mt-7 inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold shadow-md transition-[filter] hover:brightness-110"
                          >
                            {d.ctaLabel || "Register for free"} <ArrowRight className="size-4" />
                          </Cta>
                        </div>
                      ) : template === "minimal" ? (
                        <div className={`text-center ${isMobile ? "px-3 py-8" : publicMode ? "px-8 py-14" : "px-8 py-10"}`}>
                          {d.eyebrow && (
                            <p
                              style={{ color: accent }}
                              className="text-xs font-semibold tracking-[0.22em] uppercase"
                            >
                              {d.eyebrow}
                            </p>
                          )}
                          <h1
                            className={`mx-auto mt-3.5 max-w-2xl tracking-tight ${headingFont} ${isMobile
                                ? "text-4xl leading-[1.02]"
                                : publicMode
                                  ? "text-6xl leading-[0.98]"
                                  : "text-5xl leading-[1.02]"
                              }`}
                          >
                            {d.heading || event.name}
                          </h1>
                          {d.subheading && (
                            <p className={`mx-auto mt-4 max-w-xl text-base leading-relaxed ${textMuted}`}>
                              {d.subheading}
                            </p>
                          )}
                          <div
                            className={`mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm ${textMuted}`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays className="size-4" /> {dateLabel}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              {event.mode === "online" ? (
                                <Globe className="size-4" />
                              ) : (
                                <MapPin className="size-4" />
                              )}
                              {locationLabel}
                            </span>
                          </div>
                          <Cta {...ctaProps}
                            style={{ backgroundColor: accent, color: ctaTextColor }}
                            className="mt-7 inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold shadow-sm transition-[filter] hover:brightness-110"
                          >
                            {d.ctaLabel || "Register for free"} <ArrowRight className="size-4" />
                          </Cta>
                          {heroImg && (
                            <div className="relative mt-9 aspect-[16/9] w-full overflow-hidden rounded-[22px] shadow-[0_28px_70px_-30px_rgba(34,28,27,0.35)]">
                              <Image
                                src={heroImg}
                                alt=""
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Editorial split hero + quick-facts strip */
                        <div
                          className={
                            isMobile
                              ? "px-3 py-4"
                              : publicMode
                                ? "flex min-h-[calc(100svh-6.75rem)] flex-col justify-between pt-8 pb-4 sm:pt-12"
                                : "p-4"
                          }
                        >
                          <div
                            className={`my-auto grid items-center ${isMobile
                                ? "grid-cols-1 gap-8"
                                : publicMode
                                  ? "grid-cols-[0.92fr_1.24fr] gap-12 lg:gap-14"
                                  : "grid-cols-[0.95fr_1.2fr] gap-10"
                              }`}
                          >
                            <div>
                              {d.eyebrow && (
                                <span
                                  style={{ backgroundColor: `${accent}14`, color: accent }}
                                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px] font-bold tracking-[0.18em] uppercase"
                                >
                                  <span
                                    style={{ backgroundColor: accent }}
                                    className="size-1.5 rounded-full"
                                  />
                                  {d.eyebrow}
                                </span>
                              )}
                              {d.heading && d.heading.trim() !== event.name && (
                                <p className="mt-3 text-sm font-semibold">{event.name}</p>
                              )}
                              {/* Editorial look: monumental serif headline; section headings keep the chosen font. */}
                              <h1
                                className={`mt-4 font-display font-normal tracking-[-0.02em] ${isMobile
                                    ? "text-[3.1rem] leading-[0.96]"
                                    : publicMode
                                      ? "text-[4.6rem] leading-[0.94] lg:text-[5.4rem]"
                                      : "text-[4.2rem] leading-[0.94]"
                                  }`}
                              >
                                {d.heading || event.name}
                              </h1>
                              {d.subheading && (
                                <p
                                  className={`mt-5 max-w-lg leading-relaxed ${textMuted} ${publicMode && !isMobile ? "text-base sm:text-[17px]" : "text-[15px]"
                                    }`}
                                >
                                  {d.subheading}
                                </p>
                              )}
                              <ul className="mt-6 space-y-3 text-sm sm:text-[15px]">
                                <li className="flex items-center gap-3">
                                  <span
                                    style={{ backgroundColor: `${accent}14`, color: accent }}
                                    className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                  >
                                    <CalendarDays className="size-4" />
                                  </span>
                                  <span className="font-medium">
                                    {dateLabel}
                                    {timeLabel && ` · ${timeLabel}${event.end_time ? ` – ${formatEventTime(event.end_time)}` : ""} IST`}
                                  </span>
                                </li>
                                <li className="flex items-center gap-3">
                                  <span
                                    style={{ backgroundColor: `${accent}14`, color: accent }}
                                    className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                  >
                                    {event.mode === "online" ? (
                                      <Globe className="size-4" />
                                    ) : (
                                      <MapPin className="size-4" />
                                    )}
                                  </span>
                                  <span className="font-medium">{locationLabel}</span>
                                </li>
                              </ul>
                              <div className="mt-8 flex flex-col items-start gap-2.5">
                                <Cta {...ctaProps}
                                  style={{ backgroundColor: accent, color: ctaTextColor }}
                                  className="group/cta inline-flex h-12 items-center gap-2.5 rounded-full px-7 text-sm font-semibold shadow-[0_12px_28px_-10px_rgba(34,28,27,0.35)] transition-all hover:brightness-110 sm:text-[15px]"
                                >
                                  <span>{d.ctaLabel || "Register for free"}</span>
                                  <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
                                </Cta>
                                <span className={`pl-1 text-xs font-medium ${textMuted}`}>
                                  Free entry · No account needed
                                </span>
                              </div>
                            </div>

                            <div
                              className={`relative w-full overflow-hidden rounded-[24px] bg-[#221c1b] shadow-[0_32px_80px_-28px_rgba(34,28,27,0.42)] ring-1 ${isDark ? "ring-white/10" : "ring-black/[0.06]"
                                } ${isMobile ? "aspect-[4/3]" : publicMode ? "aspect-[16/11] lg:aspect-[15/11]" : "aspect-[16/11]"}`}
                            >
                              {heroImg ? (
                                <Image src={heroImg} alt="" fill unoptimized className="object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2b2220] to-[#4a2b20] p-6 text-center text-xs text-white/60">
                                  Your event cover appears here
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Quick facts bar */}
                          <div className={`grid grid-cols-3 border-y ${borderSubtle} ${publicMode && !isMobile ? "mt-12" : "mt-8"}`}>
                            {[
                              { icon: Ticket, label: "Free admission", sub: "No payment needed" },
                              event.mode === "online"
                                ? { icon: Globe, label: "Online event", sub: "Join from anywhere" }
                                : { icon: Users, label: "In-person event", sub: "Live on-site experience" },
                              {
                                icon: MapPin,
                                label:
                                  event.mode === "online"
                                    ? "Virtual link"
                                    : (event.venue || "Venue TBD").split(",").map((p) => p.trim()).filter(Boolean).pop(),
                                sub: event.mode === "online" ? "Sent after registration" : "Venue confirmed",
                              },
                            ].map(({ icon: Icon, label, sub }, idx) => (
                              <div
                                key={idx}
                                className={`flex items-center justify-center gap-3 ${idx ? `border-l ${borderSubtle}` : ""
                                  } ${isMobile ? "flex-col gap-1.5 px-2 py-4 text-center text-[11px]" : "px-4 py-5 text-left"}`}
                              >
                                <span
                                  style={{ backgroundColor: `${accent}12`, color: accent }}
                                  className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                >
                                  <Icon className="size-4" strokeWidth={1.7} />
                                </span>
                                <div className="min-w-0">
                                  <p className={`truncate font-semibold ${isMobile ? "text-[11px]" : "text-sm"}`}>
                                    {label}
                                  </p>
                                  {!isMobile && (
                                    <p className={`truncate text-xs ${textMuted}`}>{sub}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </SelectableBlock>
                  );
                }

                if (section.type === "about") {
                  const highlights = Array.isArray(d.highlights) ? d.highlights.filter(Boolean) : [];
                  const colClass = isMobile
                    ? "grid-cols-1"
                    : highlights.length === 1
                      ? "mx-auto max-w-md grid-cols-1"
                      : highlights.length === 2
                        ? "mx-auto max-w-2xl grid-cols-2"
                        : "grid-cols-3";

                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div className={isMobile ? "px-4 py-6" : "px-6 py-8"}>
                        {/* Centered header & description */}
                        <div className="mx-auto max-w-2xl text-center">
                          <p
                            style={{ color: accent }}
                            className="text-[11px] font-bold tracking-[0.2em] uppercase"
                          >
                            About the event
                          </p>
                          <h2
                            className={`mt-2.5 tracking-tight ${headingFont} ${isMobile ? "text-2xl" : "text-[2.25rem] leading-[1.08]"
                              }`}
                          >
                            {d.heading || "About the event"}
                          </h2>
                          {d.description && (
                            <p className={`mt-3.5 text-[15px] leading-relaxed ${textMuted}`}>
                              {d.description}
                            </p>
                          )}
                        </div>

                        {/* Columnwise highlights */}
                        {highlights.length > 0 && (
                          <div className={`mt-9 grid gap-5 ${colClass}`}>
                            {highlights.map((item, idx) => {
                              const Icon = HIGHLIGHT_ICONS[idx % HIGHLIGHT_ICONS.length];
                              const { title, note } = splitHighlight(item);
                              return (
                                <div
                                  key={`${item}-${idx}`}
                                  className={`flex flex-col items-start rounded-2xl border p-5 transition-colors sm:p-6 ${borderSubtle} ${cardSurface}`}
                                >
                                  <span
                                    style={{ backgroundColor: `${accent}14`, color: accent }}
                                    className="flex size-10 items-center justify-center rounded-xl"
                                  >
                                    <Icon className="size-5" strokeWidth={1.7} />
                                  </span>
                                  <p className="mt-4 font-heading text-base font-bold tracking-tight">
                                    {title}
                                  </p>
                                  {note && (
                                    <p className={`mt-1.5 text-sm leading-relaxed ${textMuted}`}>
                                      {note}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {d.imageUrl && (
                          <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-2xl">
                            <Image
                              src={d.imageUrl}
                              alt=""
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                        )}
                      </div>
                    </SelectableBlock>
                  );
                }

                if (section.type === "schedule") {
                  const items = Array.isArray(d.items) ? d.items : [];
                  const scheduleImg = d.imageUrl || "";

                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div className={isMobile ? "px-4 py-6" : "px-6 py-8"}>
                        {/* Centered header */}
                        <div className="mx-auto max-w-2xl text-center">
                          <p
                            style={{ color: accent }}
                            className="text-[11px] font-bold tracking-[0.2em] uppercase"
                          >
                            Schedule
                          </p>
                          <h2
                            className={`mt-2.5 tracking-tight ${headingFont} ${
                              isMobile ? "text-2xl" : "text-[2.25rem] leading-[1.08]"
                            }`}
                          >
                            {d.heading || "The schedule, at a glance."}
                          </h2>
                        </div>

                        {/* Open vertical timeline (+ optional builder image) */}
                        <div
                          className={`mt-10 ${
                            scheduleImg && !isMobile
                              ? "grid grid-cols-[1.05fr_1fr] items-center gap-10"
                              : "flex justify-center"
                          }`}
                        >
                          <ol className={`relative ${scheduleImg && !isMobile ? "" : "w-fit max-w-xl"}`}>
                            {items.map((item, idx) => {
                              const start = item.time ? formatEventTime(item.time) : "TBD";
                              const end = item.endTime ? formatEventTime(item.endTime) : "";
                              const isLast = idx === items.length - 1;
                              const Icon =
                                isLast && items.length > 2
                                  ? CalendarDays
                                  : SCHEDULE_ICONS[idx % SCHEDULE_ICONS.length];

                              return (
                                <li
                                  key={idx}
                                  className={`relative flex items-start gap-4 sm:gap-5 ${
                                    isLast ? "" : "pb-8"
                                  }`}
                                >
                                  {/* Continuous vertical rail + hollow circle node */}
                                  <div className="relative flex flex-col items-center self-stretch">
                                    <span
                                      style={{
                                        borderColor: idx === 0 ? accent : undefined,
                                        backgroundColor: bg,
                                      }}
                                      className={`relative z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 ${
                                        idx === 0
                                          ? ""
                                          : isDark
                                            ? "border-white/30"
                                            : "border-[#221c1b]/25"
                                      }`}
                                    />
                                    {!isLast && (
                                      <span
                                        aria-hidden="true"
                                        className={`absolute top-4 -bottom-1.5 w-[1.5px] ${
                                          isDark ? "bg-white/15" : "bg-[#221c1b]/15"
                                        }`}
                                      />
                                    )}
                                  </div>

                                  {/* Crisp outline icon */}
                                  <Icon
                                    style={{ color: accent }}
                                    className="mt-0.5 size-5 shrink-0 opacity-85"
                                    strokeWidth={1.75}
                                  />

                                  {/* Inline time · title + optional description */}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[15px] leading-snug sm:text-[17px]">
                                      <span className="font-heading font-bold tabular-nums">
                                        {start}
                                        {end ? ` – ${end}` : ""}
                                      </span>
                                      <span
                                        aria-hidden="true"
                                        className={`mx-2 font-bold ${textMuted}`}
                                      >
                                        ·
                                      </span>
                                      <span className="font-medium">
                                        {item.title || "Session title"}
                                      </span>
                                    </p>
                                    {item.note && (
                                      <p className={`mt-1 text-sm leading-relaxed ${textMuted}`}>
                                        {item.note}
                                      </p>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ol>

                          {scheduleImg && (
                            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#221c1b] shadow-[0_24px_56px_-28px_rgba(34,28,27,0.4)]">
                              <Image
                                src={scheduleImg}
                                alt="Event schedule"
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </SelectableBlock>
                  );
                }

                if (section.type === "speakers") {
                  const items = Array.isArray(d.items) ? d.items : [];
                  const eyebrow = d.eyebrow || "The people behind the ideas";
                  const heading = d.heading || "Speakers & guests";
                  const subtitle = d.subtitle || "";

                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div className={isMobile ? "p-4" : "p-6"}>
                        <div className="mx-auto max-w-2xl text-center">
                          <p
                            style={{ color: accent }}
                            className="text-[11px] font-bold tracking-[0.2em] uppercase"
                          >
                            {eyebrow}
                          </p>
                          <h2
                            className={`mt-2.5 tracking-tight ${headingFont} ${
                              isMobile ? "text-2xl" : "text-[2.15rem] leading-[1.08]"
                            }`}
                          >
                            {heading}
                          </h2>
                          {subtitle && (
                            <p className={`mx-auto mt-3.5 max-w-lg text-sm leading-relaxed ${textMuted}`}>
                              {subtitle}
                            </p>
                          )}
                        </div>

                        <div
                          className={`mt-8 grid items-stretch gap-6 ${
                            isMobile
                              ? "grid-cols-1"
                              : items.length === 1
                                ? "mx-auto max-w-md grid-cols-1"
                                : items.length >= 3
                                  ? "grid-cols-3"
                                  : "grid-cols-2"
                          }`}
                        >
                          {items.map((sp, idx) => {
                            const portrait = sp.imageUrl || "";
                            const profileHref = safeLink(sp.profileUrl);
                            return (
                              <article
                                key={idx}
                                className={`group/speaker flex min-w-0 flex-col overflow-hidden rounded-2xl border transition-all duration-300 ${borderSubtle} ${cardSurface} ${
                                  isDark
                                    ? "hover:border-white/20"
                                    : "shadow-[0_2px_10px_-4px_rgba(34,28,27,0.07)] hover:shadow-[0_18px_36px_-18px_rgba(34,28,27,0.18)]"
                                }`}
                              >
                                <div
                                  className={`relative aspect-[4/3] w-full overflow-hidden ${
                                    isDark ? "bg-white/[0.06]" : "bg-[#ebe5de]"
                                  }`}
                                >
                                  {portrait ? (
                                    <Image
                                      src={portrait}
                                      alt={sp.name || "Speaker"}
                                      fill
                                      unoptimized
                                      sizes={isMobile ? "100vw" : items.length >= 3 ? "33vw" : "50vw"}
                                      className="object-cover object-[50%_20%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/speaker:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none"
                                    />
                                  ) : (
                                    <div
                                      role="img"
                                      aria-label={`${sp.name || "Speaker"}: photo not provided`}
                                      className={`flex h-full w-full items-center justify-center font-heading text-6xl font-medium tracking-[-0.06em] ${
                                        isDark ? "text-white/45" : "text-[#64554a]/55"
                                      }`}
                                    >
                                      {initials(sp.name)}
                                    </div>
                                  )}
                                </div>

                                <div className="flex flex-1 flex-col p-5 sm:p-6">
                                  {sp.role && (
                                    <p
                                      style={{ color: accent }}
                                      className="mb-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                                    >
                                      {sp.role}
                                    </p>
                                  )}
                                  <h3 className="font-heading text-xl font-semibold leading-tight tracking-tight">
                                    {sp.name || "Speaker name"}
                                  </h3>
                                  {sp.bio && (
                                    <p className={`mt-2.5 text-sm leading-relaxed ${textMuted}`}>
                                      {sp.bio}
                                    </p>
                                  )}

                                  {profileHref && (
                                    <div className="mt-auto pt-5">
                                      {!onSelectSection ? (
                                        <a
                                          href={profileHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="group/spk inline-flex w-fit items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
                                        >
                                          View profile
                                          <ArrowRight
                                            style={{ color: accent }}
                                            className="size-4 transition-transform duration-200 group-hover/spk:translate-x-1"
                                          />
                                        </a>
                                      ) : (
                                        <span className="inline-flex items-center gap-2 text-sm font-medium">
                                          View profile
                                          <ArrowRight style={{ color: accent }} className="size-4" />
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    </SelectableBlock>
                  );
                }

                if (section.type === "sponsors") {
                  const items = Array.isArray(d.items) ? d.items : [];
                  const label = d.heading || "Made possible together";

                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div className={isMobile ? "px-4 py-6" : "px-6 py-8"}>
                        <p
                          style={{ color: accent }}
                          className="text-center text-[11px] font-bold tracking-[0.2em] uppercase"
                        >
                          {label}
                        </p>

                        <SponsorsStrip
                          items={items}
                          isMobile={isMobile}
                          isDark={isDark}
                          accent={accent}
                          borderSubtle={borderSubtle}
                          cardSurface={cardSurface}
                          textMuted={textMuted}
                          onSelectSection={onSelectSection}
                        />
                      </div>
                    </SelectableBlock>
                  );
                }

                if (section.type === "venue") {
                  const isOnline = event.mode === "online";
                  const venueHeading =
                    d.heading ||
                    (isOnline ? "Join from anywhere." : "A good place to come together.");
                  const venueAddress = d.address || locationLabel;
                  const cityLabel = isOnline
                    ? "Link shared after registration"
                    : shortVenueCity(venueAddress);
                  const venuePhoto = d.imageUrl || "/venue-default.jpg";
                  const directionsHref = isOnline
                    ? safeLink(d.address || event.online_link)
                    : venueAddress && venueAddress !== "Venue details coming soon"
                      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueAddress)}`
                      : null;

                  const directionsButton =
                    directionsHref && !onSelectSection ? (
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ borderColor: accent, color: accent }}
                        className="group/dir inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors hover:bg-black/[0.03]"
                      >
                        <span>{isOnline ? "Open event link" : "Get directions"}</span>
                        <ArrowRight className="size-3.5 transition-transform group-hover/dir:translate-x-0.5" />
                      </a>
                    ) : (
                      <span
                        style={{ borderColor: accent, color: accent }}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-xs font-semibold"
                      >
                        <span>{isOnline ? "Open event link" : "Get directions"}</span>
                        <ArrowRight className="size-3.5" />
                      </span>
                    );

                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div
                        className={`grid items-center gap-8 rounded-2xl ${isDark ? "bg-white/[0.04]" : "bg-[#221c1b]/[0.04]"
                          } ${isMobile
                            ? "grid-cols-1 p-5"
                            : venuePhoto
                              ? "grid-cols-[1.05fr_1fr] p-8"
                              : "grid-cols-[1.2fr_auto] p-8"
                          }`}
                      >
                        <div className="min-w-0">
                          <p
                            style={{ color: accent }}
                            className="text-[11px] font-bold tracking-[0.2em] uppercase"
                          >
                            {isOnline ? "Online event" : "Location"}
                          </p>
                          <h2
                            className={`mt-2.5 tracking-tight ${headingFont} ${isMobile ? "text-2xl" : "text-[2.15rem] leading-[1.08]"
                              }`}
                          >
                            {venueHeading}
                          </h2>

                          <p className="mt-4 font-heading text-base font-bold tracking-tight sm:text-lg">
                            {venueAddress}
                          </p>
                          {d.notes && (
                            <p className={`mt-1.5 text-sm leading-relaxed ${textMuted}`}>{d.notes}</p>
                          )}

                          <div
                            className={`mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium ${textMuted}`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays className="size-3.5 shrink-0" />
                              <span>{isOnline ? "Online event" : "In-person event"}</span>
                            </span>
                            {cityLabel && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className={`h-3.5 w-px ${isDark ? "bg-white/15" : "bg-[#221c1b]/15"}`}
                                />
                                <span className="inline-flex items-center gap-1.5">
                                  {isOnline ? (
                                    <Globe className="size-3.5 shrink-0" />
                                  ) : (
                                    <MapPin className="size-3.5 shrink-0" />
                                  )}
                                  <span>{cityLabel}</span>
                                </span>
                              </>
                            )}
                          </div>

                          {venuePhoto && <div className="mt-6">{directionsButton}</div>}
                        </div>

                        {venuePhoto ? (
                          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#221c1b] shadow-[0_18px_40px_-24px_rgba(34,28,27,0.45)]">
                            <Image
                              src={venuePhoto}
                              alt={venueAddress || "Event venue"}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className={isMobile ? "" : "justify-self-end"}>
                            {directionsButton}
                          </div>
                        )}
                      </div>
                    </SelectableBlock>
                  );
                }

                if (section.type === "faqs") {
                  const items = Array.isArray(d.items) ? d.items : [];
                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div className={isMobile ? "px-4 py-6" : "px-6 py-8"}>
                        <div className="mx-auto max-w-2xl text-center">
                          <p
                            style={{ color: accent }}
                            className="text-[11px] font-bold tracking-[0.2em] uppercase"
                          >
                            FAQs
                          </p>
                          <h2
                            className={`mt-2.5 tracking-tight ${headingFont} ${
                              isMobile ? "text-2xl" : "text-[2.25rem] leading-[1.08]"
                            }`}
                          >
                            {d.heading || "Questions, answered."}
                          </h2>
                        </div>

                        <FaqAccordion
                          items={items}
                          isDark={isDark}
                          accent={accent}
                          borderSubtle={borderSubtle}
                          cardSurface={cardSurface}
                          textMuted={textMuted}
                          interactive={!onSelectSection}
                        />
                      </div>
                    </SelectableBlock>
                  );
                }

                if (section.type === "contact") {
                  const contactCards = [
                    d.organizer && {
                      key: "organizer",
                      label: "Organized by",
                      value: d.organizer,
                      hint: "Event host",
                      icon: UserRound,
                      href: null,
                    },
                    d.email && {
                      key: "email",
                      label: "Email",
                      value: d.email,
                      hint: "Send an email",
                      icon: Mail,
                      href: `mailto:${d.email.trim()}`,
                    },
                    d.phone && {
                      key: "phone",
                      label: "Phone",
                      value: d.phone,
                      hint: "Call organizer",
                      icon: Phone,
                      href: `tel:${d.phone.replace(/\s+/g, "")}`,
                    },
                  ].filter(Boolean);

                  const colClass = isMobile
                    ? "grid-cols-1"
                    : contactCards.length === 1
                      ? "mx-auto max-w-sm grid-cols-1"
                      : contactCards.length === 2
                        ? "mx-auto max-w-2xl grid-cols-2"
                        : "grid-cols-3";

                  return (
                    <SelectableBlock
                      key={section.id}
                      section={section}
                      selected={isSelected}
                      onSelect={onSelectSection}
                      accent={accent}
                      dark={isDark}
                    >
                      <div className={isMobile ? "px-4 py-6" : "px-6 py-8"}>
                        {/* Centered header */}
                        <div className="mx-auto max-w-2xl text-center">
                          <p
                            style={{ color: accent }}
                            className="text-[11px] font-bold tracking-[0.2em] uppercase"
                          >
                            Contact
                          </p>
                          <h2
                            className={`mt-2.5 tracking-tight ${headingFont} ${
                              isMobile ? "text-2xl" : "text-[2.25rem] leading-[1.08]"
                            }`}
                          >
                            {d.heading || "Have a question? Get in touch."}
                          </h2>
                          <p className={`mt-3 text-sm leading-relaxed ${textMuted}`}>
                            Reach out directly to the organizing team for questions or support.
                          </p>
                        </div>

                        {/* Contact cards */}
                        {contactCards.length > 0 && (
                          <div className={`mt-8 grid gap-5 ${colClass}`}>
                            {contactCards.map((item) => {
                              const Icon = item.icon;
                              const interactive = Boolean(item.href && !onSelectSection);
                              const cardClass = `group/ct flex flex-col items-start rounded-2xl border p-5 sm:p-6 transition-all duration-300 ${borderSubtle} ${cardSurface} ${
                                isDark
                                  ? interactive
                                    ? "hover:border-white/20"
                                    : ""
                                  : `shadow-[0_2px_10px_-4px_rgba(34,28,27,0.07)] ${
                                      interactive
                                        ? "hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-18px_rgba(34,28,27,0.16)]"
                                        : ""
                                    }`
                              }`;

                              const inner = (
                                <>
                                  <span
                                    style={{ backgroundColor: `${accent}14`, color: accent }}
                                    className="flex size-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover/ct:scale-105"
                                  >
                                    <Icon className="size-5" strokeWidth={1.75} />
                                  </span>
                                  <p
                                    className={`mt-4 text-[11px] font-semibold tracking-[0.14em] uppercase ${textMuted}`}
                                  >
                                    {item.label}
                                  </p>
                                  <p className="mt-1 w-full truncate font-heading text-base font-bold tracking-tight">
                                    {item.value}
                                  </p>
                                  <span
                                    style={interactive ? { color: accent } : undefined}
                                    className={`mt-3 inline-flex items-center gap-1.5 text-xs font-medium ${
                                      interactive ? "" : textMuted
                                    }`}
                                  >
                                    <span>{item.hint}</span>
                                    {interactive && (
                                      <ArrowRight className="size-3.5 transition-transform group-hover/ct:translate-x-0.5" />
                                    )}
                                  </span>
                                </>
                              );

                              return interactive ? (
                                <a key={item.key} href={item.href} className={cardClass}>
                                  {inner}
                                </a>
                              ) : (
                                <div key={item.key} className={cardClass}>
                                  {inner}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </SelectableBlock>
                  );
                }

                return null;
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
