"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Mail,
  Share2,
  Globe,
  Info,
  Loader2,
  Monitor,
  Smartphone,
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkEventSlug, setEventStatus, updateEventSlug } from "@/lib/actions/publish";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const emptySubscribe = () => () => {};

function useClientOrigin() {
  const host = useSyncExternalStore(
    emptySubscribe,
    () => window.location.host,
    () => "gather.app"
  );
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://gather.app"
  );
  return { host, origin };
}

function sanitizeSlugInput(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-");
}

// Simple brand marks as inline SVG (lucide has no brand icons).
const WhatsAppIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4a.5.5 0 0 0 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.6a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
  </svg>
);
const XIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.9L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
  </svg>
);
const LinkedInIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M20.4 20.4h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6h.1a3.8 3.8 0 0 1 3.4-1.9c3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2Zm1.8 13H3.5V9h3.6v11.4Z" />
  </svg>
);

// QR code + one-click sharing for the public link.
function ShareBlock({ url, eventName, slug, disabled }) {
  const text = `Join me at ${eventName}! Register free:`;
  const links = [
    { label: "WhatsApp", icon: WhatsAppIcon, href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { label: "X", icon: XIcon, href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
    { label: "LinkedIn", icon: LinkedInIcon, href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}` },
    { label: "Email", icon: Mail, href: `mailto:?subject=${encodeURIComponent(eventName)}&body=${encodeURIComponent(`${text}\n${url}`)}` },
  ];

  const downloadQr = () => {
    const canvas = document.getElementById("event-qr");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${slug}-qr.png`;
    a.click();
  };

  // Phone share sheet where supported; otherwise copy the link.
  const nativeShare = async () => {
    if (!navigator.share) {
      await navigator.clipboard?.writeText(url);
      toast.success("Link copied");
      return;
    }
    try {
      await navigator.share({ title: eventName, text, url });
    } catch {
      /* closed the share sheet */
    }
  };

  return (
    <div className={`mt-4 flex flex-col gap-4 border-t border-border/70 pt-4 sm:flex-row sm:items-center ${disabled ? "opacity-50" : ""}`}>
      <div className="flex items-center gap-3">
        <div className="rounded-xl border bg-white p-2">
          <QRCodeCanvas id="event-qr" value={url} size={84} level="M" marginSize={0} />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-foreground">QR code</p>
          <p className="max-w-[150px] text-[11px] leading-snug text-muted-foreground">For posters, slides and notice boards.</p>
          <button
            type="button"
            onClick={downloadQr}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            <Download className="size-3" /> Download PNG
          </button>
        </div>
      </div>

      <div className="sm:ml-auto">
        <p className="mb-2 text-xs font-semibold text-foreground sm:text-right">Share</p>
        <div className="flex flex-wrap gap-1.5">
          {links.map(({ label, icon: Icon, href }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Share on ${label}`}
              title={label}
              className="flex size-9 items-center justify-center rounded-xl border border-foreground/10 bg-card text-foreground/80 transition-colors hover:border-foreground/25 hover:bg-muted hover:text-foreground"
            >
              <Icon className="size-4" />
            </a>
          ))}
          {(
            <button
              type="button"
              onClick={nativeShare}
              aria-label="More sharing options"
              title="More"
              className="flex size-9 cursor-pointer items-center justify-center rounded-xl border border-foreground/10 bg-card text-foreground/80 transition-colors hover:bg-muted"
            >
              <Share2 className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// The real public page inside a scaled-down iframe. The preview can't drift from
// the actual page, and drafts load too because the owner is logged in.
function LivePagePreview({ path, viewport, version }) {
  const boxRef = useRef(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const pageWidth = viewport === "mobile" ? 390 : 1280;
  const pageHeight = viewport === "mobile" ? 780 : 860;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shownWidth = viewport === "mobile" ? Math.min(boxWidth, 300) : boxWidth;
  const scale = shownWidth ? shownWidth / pageWidth : 0;

  return (
    <div ref={boxRef} className="w-full">
      <div
        className="mx-auto overflow-hidden rounded-xl border border-foreground/[0.08] bg-card shadow-[0_14px_34px_-18px_rgba(34,28,27,0.22)]"
        style={{ width: shownWidth || "100%", height: scale ? pageHeight * scale : 360 }}
      >
        {scale > 0 && (
          <iframe
            key={`${path}-${version}-${viewport}`}
            src={path}
            title="Public page preview"
            style={{ width: pageWidth, height: pageHeight, transform: `scale(${scale})`, transformOrigin: "0 0" }}
            className="block border-0"
          />
        )}
      </div>
    </div>
  );
}

export function PublishStudio({
  event,
  ticketCategories = [],
  formFieldCount = 0,
}) {
  const router = useRouter();
  const { host, origin } = useClientOrigin();

  const [status, setStatus] = useState(event.status ?? "draft");
  const [savedSlug, setSavedSlug] = useState(event.slug);
  const [slugInput, setSlugInput] = useState(event.slug);
  const [slugCheck, setSlugCheck] = useState({ state: "current", message: "Available" });
  const [savingSlug, setSavingSlug] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [copied, setCopied] = useState(false);
  const [viewport, setViewport] = useState("desktop");

  const checkTimerRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (checkTimerRef.current) clearTimeout(checkTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Readiness checklist computed from real DB data
  const checks = useMemo(() => {
    const hasDetails = Boolean(
      event.name?.trim() &&
        event.event_date &&
        event.start_time &&
        event.end_time &&
        (event.mode === "online" ? event.online_link?.trim() : event.venue?.trim())
    );
    const hasLanding =
      Array.isArray(event.page_config?.sections) && event.page_config.sections.length > 0;
    const hasTickets = ticketCategories.length > 0;

    return [
      {
        key: "details",
        label: "Event details complete",
        done: hasDetails,
        href: `/dashboard/events/${event.id}`,
      },
      {
        key: "landing",
        label: "Landing page ready",
        done: hasLanding,
        href: `/dashboard/events/${event.id}/builder`,
      },
      {
        key: "form",
        label:
          formFieldCount > 0
            ? `Registration form configured (${formFieldCount} custom ${formFieldCount === 1 ? "field" : "fields"})`
            : "Registration form configured",
        done: true, // Core Full name + Email fields are always active
        href: `/dashboard/events/${event.id}/form`,
      },
      {
        key: "tickets",
        label: hasTickets
          ? `Tickets and capacity set (${ticketCategories.length} ${ticketCategories.length === 1 ? "category" : "categories"})`
          : "Tickets and capacity set",
        done: hasTickets,
        href: `/dashboard/events/${event.id}/tickets`,
      },
    ];
  }, [event, formFieldCount, ticketCategories.length]);

  const completedChecks = checks.filter((c) => c.done).length;
  const canPublish = checks.find((c) => c.key === "tickets")?.done && !event.is_taken_down;

  const isVisible = status === "published" || status === "closed";
  const isRegOpen = status === "published";
  const publicPath = `/event/${savedSlug}`;
  const displayUrl = `${host}${publicPath}`;
  const fullUrl = `${origin}${publicPath}`;

  // Debounced live slug availability check
  const handleSlugChange = (raw) => {
    const cleaned = sanitizeSlugInput(raw);
    setSlugInput(cleaned);
    if (checkTimerRef.current) clearTimeout(checkTimerRef.current);

    const trimmed = cleaned.replace(/^-+|-+$/g, "");
    if (trimmed === savedSlug) {
      setSlugCheck({ state: "current", message: "Available" });
      return;
    }
    if (trimmed.length < 3) {
      setSlugCheck({ state: "invalid", message: "At least 3 characters" });
      return;
    }
    if (!SLUG_REGEX.test(trimmed)) {
      setSlugCheck({ state: "invalid", message: "Letters, numbers & hyphens only" });
      return;
    }

    setSlugCheck({ state: "checking", message: "Checking…" });
    checkTimerRef.current = setTimeout(async () => {
      const res = await checkEventSlug(event.id, trimmed);
      setSlugCheck(
        res.available
          ? { state: "available", message: "Available" }
          : { state: "taken", message: res.reason || "Already taken" }
      );
    }, 350);
  };

  const handleSaveSlug = async () => {
    const trimmed = slugInput.replace(/^-+|-+$/g, "");
    if (trimmed === savedSlug) return;
    if (!SLUG_REGEX.test(trimmed) || trimmed.length < 3) {
      toast.error("Enter a valid URL slug (at least 3 lowercase letters, numbers, or hyphens).");
      return;
    }
    setSavingSlug(true);
    const res = await updateEventSlug(event.id, trimmed);
    setSavingSlug(false);

    if (res?.error) {
      setSlugCheck({ state: "taken", message: res.error });
      toast.error(res.error);
      return;
    }

    setSavedSlug(res.slug);
    setSlugInput(res.slug);
    setSlugCheck({ state: "current", message: "Available" });
    toast.success("Public event link updated");
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast.success("Event link copied to clipboard");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy automatically — copy the URL directly from the box.");
    }
  };

  const handleStatusChange = async (nextStatus) => {
    if (nextStatus === "published" && !canPublish) {
      toast.error("Set up at least one ticket category before publishing.");
      return;
    }
    setUpdatingStatus(nextStatus);
    const res = await setEventStatus(event.id, nextStatus);
    setUpdatingStatus(null);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    setStatus(res.status);
    if (res.status === "published") {
      toast.success(
        status === "closed" ? "Registrations reopened" : "Your event is live and ready to share!"
      );
    } else if (res.status === "closed") {
      toast.success("Registrations closed — your event page stays visible.");
    } else {
      toast.success("Event unpublished and returned to draft.");
    }
  };

  const handleOpenPublicPage = (e) => {
    if (!isVisible) {
      e.preventDefault();
      toast.info("Publish your event first to open the public page.");
    }
  };

  const slugModified = slugInput.replace(/^-+|-+$/g, "") !== savedSlug;
  const canSaveSlug = slugModified && slugCheck.state === "available" && !savingSlug;

  return (
    <div className="flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-background lg:h-svh">
      {/* Top Bar — identical shell layout across Create, Design, Form, Tickets, and Publish */}
      <header className="z-20 shrink-0 border-b bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto_1fr]">
          <Button
            asChild
            variant="outline"
            className="group h-9 justify-self-start rounded-full border-foreground/10 bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            <Link href={`/dashboard/events/${event.id}/tickets`}>
              <ArrowLeft
                data-icon="inline-start"
                className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
              />
              Back to tickets
            </Link>
          </Button>

          <div className="col-span-2 order-last text-center sm:col-span-1 sm:order-none">
            <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
              Publish event
            </h1>
          </div>

          <Button
            asChild
            variant="outline"
            className="h-9 justify-self-end rounded-full border-foreground/10 bg-card px-4 text-sm font-medium shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            <Link href={`/dashboard/events/${event.id}`}>Event overview</Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-[1200px]">
          {/* Page heading & live state badge */}
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
              {isVisible ? "Your event is ready to share." : "Ready to publish your event."}
            </h2>
            {isVisible ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                <Check className="size-3.5" /> Published
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-600/15">
                Draft
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Preview your page, then share one link with your community.
          </p>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
            {/* LEFT COLUMN: Public link + checklist + Event controls */}
            <div className="space-y-5">
              {/* Public event link card */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <h3 className="flex items-center gap-2 font-heading text-base font-bold tracking-tight text-foreground">
                  <Globe className="size-4 text-foreground/80" />
                  Public event link
                </h3>

                {/* Copyable URL row */}
                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="flex h-10 min-w-0 flex-1 items-center rounded-xl border border-input bg-background/50 px-3.5 text-sm font-medium text-foreground">
                    <span className="truncate">{displayUrl}</span>
                  </div>
                  <Button
                    type="button"
                    onClick={handleCopyLink}
                    className="h-10 shrink-0 rounded-xl px-4 text-sm font-medium shadow-xs"
                  >
                    {copied ? (
                      <>
                        <Check data-icon="inline-start" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy data-icon="inline-start" /> Copy link
                      </>
                    )}
                  </Button>
                </div>

                <div className="mt-2.5">
                  <a
                    href={publicPath}
                    target="_blank"
                    rel="noreferrer"
                    onClick={handleOpenPublicPage}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      isVisible
                        ? "text-primary hover:underline"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Open page
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>

                <ShareBlock url={fullUrl} eventName={event.name} slug={savedSlug} disabled={!isVisible} />
                {!isVisible && (
                  <p className="mt-2 text-[11px] text-muted-foreground">Publish the event first. The link shows a &ldquo;not available&rdquo; page until then.</p>
                )}

                {/* URL Slug Editor */}
                <div className="mt-4 border-t border-border/70 pt-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label
                      htmlFor="event-url-slug"
                      className="w-20 shrink-0 text-xs font-medium text-muted-foreground"
                    >
                      URL slug
                    </label>
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <input
                        id="event-url-slug"
                        type="text"
                        value={slugInput}
                        maxLength={80}
                        onChange={(e) => handleSlugChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && canSaveSlug) {
                            e.preventDefault();
                            handleSaveSlug();
                          }
                        }}
                        className="h-9 min-w-0 flex-1 rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />

                      {canSaveSlug ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={handleSaveSlug}
                          className="h-9 shrink-0 rounded-xl border-primary/35 px-3 text-xs font-medium text-primary hover:bg-primary/[0.05]"
                        >
                          Save
                        </Button>
                      ) : savingSlug ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                          <Loader2 className="size-3.5 animate-spin" /> Saving
                        </span>
                      ) : (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${
                            slugCheck.state === "available" || slugCheck.state === "current"
                              ? "text-emerald-700"
                              : slugCheck.state === "checking"
                                ? "text-muted-foreground"
                                : "text-destructive"
                          }`}
                        >
                          {(slugCheck.state === "available" || slugCheck.state === "current") && (
                            <Check className="size-3.5" />
                          )}
                          {slugCheck.state === "checking" && (
                            <Loader2 className="size-3.5 animate-spin" />
                          )}
                          {(slugCheck.state === "taken" || slugCheck.state === "invalid") && (
                            <AlertCircle className="size-3.5" />
                          )}
                          <span>{slugCheck.message}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Anyone with this link can view your page and register without an account.
                  </p>
                </div>

                {/* Readiness Checklist */}
                <ul className="mt-4 space-y-2 border-t border-border/70 pt-4">
                  {checks.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="flex items-center gap-2.5">
                        {item.done ? (
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                        ) : (
                          <AlertCircle className="size-4 shrink-0 text-amber-600" />
                        )}
                        <span
                          className={
                            item.done ? "text-foreground/90" : "font-medium text-foreground"
                          }
                        >
                          {item.label}
                        </span>
                      </span>
                      {!item.done && (
                        <Link
                          href={item.href}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Complete
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </section>

              {/* Event controls card */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <h3 className="font-heading text-base font-bold tracking-tight text-foreground">
                  Event controls
                </h3>

                {/* Page visibility row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Page visibility
                      </span>
                      {isVisible ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <Check className="size-3" /> Published
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          Draft
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {isVisible
                        ? "Your page is publicly visible."
                        : "Only your organization can see this page."}
                    </p>
                  </div>

                  {isVisible ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={updatingStatus !== null}
                      onClick={() => handleStatusChange("draft")}
                      className="h-9 rounded-xl border-foreground/15 bg-card px-4 text-xs font-medium hover:bg-muted/60"
                    >
                      {updatingStatus === "draft" && (
                        <Loader2 className="animate-spin" data-icon="inline-start" />
                      )}
                      Unpublish
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={updatingStatus !== null || !canPublish}
                      onClick={() => handleStatusChange("published")}
                      className="h-9 rounded-xl px-4 text-xs font-medium shadow-xs"
                    >
                      {updatingStatus === "published" && (
                        <Loader2 className="animate-spin" data-icon="inline-start" />
                      )}
                      Publish
                    </Button>
                  )}
                </div>

                {/* Registration status row */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Registration status
                      </span>
                      {isRegOpen ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <Check className="size-3" /> Open
                        </span>
                      ) : status === "closed" ? (
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          Closed
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          Not open
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {isRegOpen
                        ? "Visitors can choose a free ticket and submit the form."
                        : status === "closed"
                          ? "Your page stays visible, but new registrations are paused."
                          : "Publish your event first to start accepting registrations."}
                    </p>
                  </div>

                  {isRegOpen ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={updatingStatus !== null}
                      onClick={() => handleStatusChange("closed")}
                      className="h-9 rounded-xl border-foreground/15 bg-card px-4 text-xs font-medium hover:bg-muted/60"
                    >
                      {updatingStatus === "closed" && (
                        <Loader2 className="animate-spin" data-icon="inline-start" />
                      )}
                      Close registrations
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={updatingStatus !== null || !isVisible}
                      onClick={() => handleStatusChange("published")}
                      className="h-9 rounded-xl border-foreground/15 bg-card px-4 text-xs font-medium hover:bg-muted/60"
                    >
                      {updatingStatus === "published" && (
                        <Loader2 className="animate-spin" data-icon="inline-start" />
                      )}
                      Reopen registrations
                    </Button>
                  )}
                </div>

                {/* Clarification bar */}
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-muted/65 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0 text-foreground/60" />
                  <span>
                    Closing registrations keeps your event page visible. No ambiguity between
                    publication and accepting registrations.
                  </span>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Public page preview */}
            <aside className="lg:sticky lg:top-0">
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-heading text-base font-bold tracking-tight text-foreground">
                    Public page preview
                  </h3>

                  <div
                    role="group"
                    aria-label="Preview viewport"
                    className="inline-flex items-center rounded-xl border border-foreground/[0.08] bg-background/70 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setViewport("desktop")}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                        viewport === "desktop"
                          ? "bg-primary/12 text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Monitor className="size-3.5" /> Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewport("mobile")}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                        viewport === "mobile"
                          ? "bg-primary/12 text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Smartphone className="size-3.5" /> Mobile
                    </button>
                  </div>
                </div>

                {/* Live preview: the real public page, scaled down, so it always matches what visitors see */}
                <div className="mt-4 rounded-2xl border border-foreground/[0.08] bg-background/55 p-3">
                  <LivePagePreview path={`/event/${savedSlug}`} viewport={viewport} version={status} />
                </div>

                <div className="mt-3.5">
                  <a
                    href={publicPath}
                    target="_blank"
                    rel="noreferrer"
                    onClick={handleOpenPublicPage}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      isVisible
                        ? "text-primary hover:underline"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ExternalLink className="size-3.5" />
                    View full page
                  </a>
                </div>
              </section>
            </aside>
          </div>
        </div>
      </div>

      {/* Bottom Bar — identical shell layout across Create, Design, Form, Tickets, and Publish */}
      <footer className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-4 border-t bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div
          className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground"
          aria-live="polite"
        >
          <span
            className={`size-2 rounded-full ${
              isRegOpen
                ? "bg-emerald-600"
                : status === "closed"
                  ? "bg-muted-foreground/60"
                  : "bg-amber-500"
            }`}
          />
          <span>
            {isRegOpen
              ? `Published · Accepting registrations · /event/${savedSlug}`
              : status === "closed"
                ? `Published · Registrations closed · /event/${savedSlug}`
                : `Draft · ${completedChecks} of ${checks.length} checks ready`}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!isVisible ? (
            <Button
              type="button"
              size="lg"
              disabled={updatingStatus !== null || !canPublish}
              onClick={() => handleStatusChange("published")}
              className="group h-10 rounded-full px-6 text-sm font-medium shadow-xs"
            >
              {updatingStatus === "published" ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" /> Publishing…
                </>
              ) : (
                <>
                  Publish event
                  <ArrowRight
                    data-icon="inline-end"
                    className="transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  />
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              onClick={() => router.push(`/dashboard/events/${event.id}`)}
              className="group h-10 rounded-full px-6 text-sm font-medium shadow-xs"
            >
              Go to event dashboard
              <ArrowRight
                data-icon="inline-end"
                className="transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
