"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Monitor,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/auth/form-field";
import { createEvent, updateEvent } from "@/lib/actions/events";
import { formatEventDate, formatEventTime } from "@/lib/format";
import { LOGO_TYPES } from "@/lib/validations/auth";
import {
  DESCRIPTION_MAX,
  EVENT_CATEGORIES,
  FIELD_ORDER,
  eventSchema,
  localToday,
  validateEventImage,
} from "@/lib/validations/event";

function ModeToggle({ value, onChange, invalid }) {
  const options = [
    { value: "offline", label: "In person", icon: MapPin },
    { value: "online", label: "Online", icon: Monitor },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Event mode"
      className={`grid h-10 grid-cols-2 gap-1 rounded-xl bg-muted p-1 ${
        invalid ? "ring-2 ring-destructive/50" : "ring-1 ring-foreground/[0.06]"
      }`}
    >
      {options.map(({ value: optionValue, label, icon: Icon }) => {
        const selected = value === optionValue;
        return (
          <button
            key={optionValue}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(optionValue)}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 ${
              selected
                ? "bg-card text-foreground shadow-[0_1px_3px_rgba(34,28,27,0.12)] ring-1 ring-foreground/[0.06]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-3.5" /> {label}
          </button>
        );
      })}
    </div>
  );
}

// Luma-style live event card: cover banner and logo upload live directly inside the preview,
// so you shape your real event card in place as you type.
function LiveEventCard({
  control,
  banner,
  logo,
  bannerError,
  logoError,
  onSelectBanner,
  onRemoveBanner,
  onSelectLogo,
  onRemoveLogo,
}) {
  const bannerInputRef = useRef(null);
  const logoInputRef = useRef(null);
  const [draggingBanner, setDraggingBanner] = useState(false);
  const [draggingLogo, setDraggingLogo] = useState(false);

  const [name, category, description, date, start, end, mode, venue, organizer] = useWatch({
    control,
    name: [
      "name",
      "category",
      "description",
      "event_date",
      "start_time",
      "end_time",
      "mode",
      "venue",
      "organizer_name",
    ],
  });

  const dateText = date ? formatEventDate(date) : "Date not set";
  const timeText =
    start && end
      ? `${formatEventTime(start)} – ${formatEventTime(end)}`
      : start
        ? formatEventTime(start)
        : "Time not set";
  const locationText =
    mode === "online" ? "Online event" : venue?.trim() || "Venue not set";

  const pickBanner = (files) => {
    const file = files?.[0];
    if (file) onSelectBanner(file);
    if (bannerInputRef.current) bannerInputRef.current.value = "";
  };

  const pickLogo = (files) => {
    const file = files?.[0];
    if (file) onSelectLogo(file);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const openBannerPicker = () => bannerInputRef.current?.click();
  const openLogoPicker = () => logoInputRef.current?.click();

  const onBannerKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      bannerInputRef.current?.click();
    }
  };

  const onLogoKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      logoInputRef.current?.click();
    }
  };

  return (
    <aside className="space-y-3 lg:sticky lg:top-0">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Live card preview
        </span>
        <span className="text-xs text-muted-foreground">Click cover or logo to upload</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-foreground/[0.08] bg-card shadow-[0_18px_44px_-22px_rgba(34,28,27,0.22)]">
        {/* Interactive 16:9 Cover Banner */}
        <input
          ref={bannerInputRef}
          type="file"
          accept={LOGO_TYPES.join(",")}
          className="sr-only"
          aria-label="Upload event cover banner"
          onChange={(e) => pickBanner(e.target.files)}
        />
        <div
          id="banner"
          role="button"
          tabIndex={0}
          aria-label={banner ? "Replace event cover image" : "Upload event cover image"}
          onClick={openBannerPicker}
          onKeyDown={onBannerKeyDown}
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingBanner(true);
          }}
          onDragLeave={() => setDraggingBanner(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingBanner(false);
            pickBanner(e.dataTransfer.files);
          }}
          className={`group relative aspect-[16/9] w-full cursor-pointer overflow-hidden outline-none transition-all focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
            bannerError
              ? "ring-2 ring-inset ring-destructive"
              : draggingBanner
                ? "ring-2 ring-inset ring-primary"
                : ""
          }`}
        >
          {banner ? (
            <>
              <Image
                src={banner.url}
                alt="Event cover preview"
                fill
                unoptimized
                className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15 opacity-80 transition-opacity group-hover:opacity-100" />
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-dark/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition-colors group-hover:bg-surface-dark">
                  <ImagePlus className="size-3.5" /> Replace cover
                </span>
                <button
                  type="button"
                  aria-label="Remove cover image"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveBanner();
                  }}
                  className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-surface-dark/75 text-white backdrop-blur-md transition-colors hover:bg-destructive"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2b2220] via-[#221c1b] to-[#3b231b] px-6 text-center text-surface-dark-foreground">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "radial-gradient(rgba(250,248,246,0.35) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              />
              <span
                className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium backdrop-blur-md transition-all ${
                  bannerError
                    ? "bg-destructive text-white shadow-md"
                    : "bg-white/12 text-white ring-1 ring-white/20 group-hover:bg-white/20"
                }`}
              >
                <ImagePlus className="size-3.5" />
                {draggingBanner ? "Drop cover here" : "Add cover image"}
              </span>
              <p className="relative mt-2.5 text-[11px] text-surface-dark-foreground/60">
                16:9 recommended · JPG, PNG or WebP up to 5 MB
              </p>
            </div>
          )}
        </div>

        {/* Card content */}
        <div className="px-5 pb-5">
          {/* Overlapping square Event Logo picker + Category pill */}
          <div className="relative z-10 -mt-8 flex items-end justify-between gap-3">
            <input
              ref={logoInputRef}
              type="file"
              accept={LOGO_TYPES.join(",")}
              className="sr-only"
              aria-label="Upload event logo"
              onChange={(e) => pickLogo(e.target.files)}
            />
            <div className="relative">
              <div
                id="logo"
                role="button"
                tabIndex={0}
                aria-label={logo ? "Replace event logo" : "Upload event logo"}
                onClick={openLogoPicker}
                onKeyDown={onLogoKeyDown}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingLogo(true);
                }}
                onDragLeave={() => setDraggingLogo(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingLogo(false);
                  pickLogo(e.dataTransfer.files);
                }}
                className={`group/logo relative flex size-16 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl bg-card shadow-md outline-none transition-all focus-visible:ring-2 focus-visible:ring-primary ${
                  logo
                    ? "ring-4 ring-card"
                    : logoError
                      ? "border-2 border-dashed border-destructive bg-destructive/5 text-destructive ring-4 ring-card"
                      : draggingLogo
                        ? "border-2 border-dashed border-primary bg-primary/5 text-primary ring-4 ring-card"
                        : "border-2 border-dashed border-foreground/20 text-muted-foreground ring-4 ring-card hover:border-primary hover:text-primary"
                }`}
              >
                {logo ? (
                  <>
                    <Image
                      src={logo.url}
                      alt="Event logo preview"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover/logo:opacity-100">
                      Replace
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="size-4" />
                    <span className="mt-1 text-[10px] font-medium">Logo</span>
                  </>
                )}
              </div>

              {logo && (
                <button
                  type="button"
                  aria-label="Remove event logo"
                  onClick={onRemoveLogo}
                  className="absolute -top-1.5 -right-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-surface-dark text-white shadow-sm ring-2 ring-card transition-colors hover:bg-destructive"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            {category ? (
              <span className="mb-0.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                {category}
              </span>
            ) : (
              <span className="mb-0.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                Category
              </span>
            )}
          </div>

          {/* Live event headline + summary */}
          <h3 className="mt-4 font-display text-3xl leading-[1.08] tracking-tight break-words text-foreground">
            {name?.trim() || "Untitled event"}
          </h3>
          {description?.trim() && (
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {description.trim()}
            </p>
          )}

          {/* Ticket perforation divider */}
          <div className="my-4 border-t border-dashed border-border" />

          {/* Live metadata rows */}
          <dl className="space-y-2.5 text-sm">
            <div className="flex items-center gap-2.5 text-foreground/85">
              <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
              <span>{dateText}</span>
            </div>
            <div className="flex items-center gap-2.5 text-foreground/85">
              <Clock className="size-4 shrink-0 text-muted-foreground" />
              <span>{timeText}</span>
            </div>
            <div className="flex items-center gap-2.5 text-foreground/85">
              {mode === "online" ? (
                <Globe className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <MapPin className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span className="truncate">{locationText}</span>
            </div>
            {organizer?.trim() && (
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <UserRound className="size-4 shrink-0" />
                <span className="truncate">Hosted by {organizer.trim()}</span>
              </div>
            )}
          </dl>
        </div>
      </div>

      <p className="px-1 text-xs text-muted-foreground">
        Cover: 16:9 up to 5 MB · Logo: square up to 2 MB.
      </p>
    </aside>
  );
}

// `event` is passed when editing an existing event: the form starts filled in,
// the current banner and logo are kept unless replaced, and saving updates it.
export function EventWizard({ defaults, event = null }) {
  const isEdit = Boolean(event);
  const [isPending, startTransition] = useTransition();
  const [pendingIntent, setPendingIntent] = useState(null);
  // { file, url }: file is null for an image that's already uploaded (editing).
  const [banner, setBanner] = useState(event?.banner_url ? { file: null, url: event.banner_url } : null);
  const [logo, setLogo] = useState(event?.logo_url ? { file: null, url: event.logo_url } : null);
  const [bannerError, setBannerError] = useState(null);
  const [logoError, setLogoError] = useState(null);

  const {
    register,
    getValues,
    setValue,
    setError,
    setFocus,
    clearErrors,
    control,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: event?.name ?? "",
      category: event?.category ?? "",
      description: event?.description ?? "",
      event_date: event?.event_date ?? "",
      start_time: event?.start_time?.slice(0, 5) ?? "",
      end_time: event?.end_time?.slice(0, 5) ?? "",
      mode: event?.mode ?? "offline",
      venue: event?.venue ?? "",
      online_link: event?.online_link ?? "",
      organizer_name: event?.organizer_name ?? defaults.organizer_name,
      contact_email: event?.contact_email ?? defaults.contact_email,
      contact_phone: event?.contact_phone ?? defaults.contact_phone,
    },
  });

  const watched = useWatch({ control });
  const description = watched.description ?? "";
  const mode = watched.mode ?? "offline";

  // Count filled required items for the subtle footer progress readout.
  const locationValue = mode === "online" ? watched.online_link : watched.venue;
  const filledCount = [
    watched.name?.trim(),
    watched.category,
    watched.description?.trim(),
    watched.event_date,
    watched.start_time,
    watched.end_time,
    locationValue?.trim(),
    watched.organizer_name?.trim(),
    watched.contact_email?.trim(),
    watched.contact_phone?.trim(),
    banner,
    logo,
  ].filter(Boolean).length;
  const totalRequired = 12;

  // Free local preview URLs when images change and on unmount.
  // (Only local previews of picked files are object URLs; already-uploaded images are not.)
  useEffect(() => () => banner?.file && URL.revokeObjectURL(banner.url), [banner]);
  useEffect(() => () => logo?.file && URL.revokeObjectURL(logo.url), [logo]);

  // register() that also clears a field's red border as soon as the user edits it.
  const reg = (name) => register(name, { onChange: () => clearErrors(name) });

  function selectImage(kind, file) {
    const error = validateEventImage(file, kind);
    (kind === "banner" ? setBannerError : setLogoError)(error);
    if (error) {
      toast.error(error);
      return;
    }
    const value = { file, url: URL.createObjectURL(file) };
    if (kind === "banner") setBanner(value);
    else setLogo(value);
  }

  // Marks every problem red and toasts the first one (in the order the fields appear).
  function showIssues(issues) {
    issues.forEach(({ field, message }) => {
      if (field === "banner") setBannerError(message);
      else if (field === "logo") setLogoError(message);
      else setError(field, { message });
    });
    const first =
      FIELD_ORDER.map((field) => issues.find((issue) => issue.field === field)).find(Boolean) ??
      issues[0];
    toast.error(first.message);
    if (first.field === "banner" || first.field === "logo") {
      document.getElementById(first.field)?.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      setFocus(first.field);
    }
  }

  function collectIssues(values) {
    const result = eventSchema.safeParse(values);
    const issues = [];
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        if (!issues.some((existing) => existing.field === issue.path[0])) {
          issues.push({ field: issue.path[0], message: issue.message });
        }
      });
    }
    if (!isEdit && /^\d{4}-\d{2}-\d{2}$/.test(values.event_date) && values.event_date < localToday()) {
      if (!issues.some((issue) => issue.field === "event_date")) {
        issues.push({ field: "event_date", message: "The event date can't be in the past" });
      }
    }
    if (!banner) issues.push({ field: "banner", message: "Upload an event cover image" });
    if (!logo) issues.push({ field: "logo", message: "Upload an event logo" });
    return issues;
  }

  function save(intent) {
    if (isPending) return;
    clearErrors();
    setBannerError(null);
    setLogoError(null);

    const values = getValues();
    const issues = collectIssues(values);
    if (issues.length) {
      showIssues(issues);
      return;
    }

    const formData = new FormData();
    Object.entries(values).forEach(([key, value]) => formData.append(key, value));
    // When editing, only newly picked images are sent; the server keeps the others.
    if (banner.file) formData.append("banner", banner.file);
    if (logo.file) formData.append("logo", logo.file);
    formData.append("intent", intent);

    setPendingIntent(intent);
    startTransition(async () => {
      const result = isEdit ? await updateEvent(event.id, formData) : await createEvent(formData);
      if (!result) return;
      setPendingIntent(null);

      const fieldErrors = Object.entries(result.fieldErrors ?? {});
      if (fieldErrors.length) {
        showIssues(fieldErrors.map(([field, messages]) => ({ field, message: messages[0] })));
      } else if (result.message) {
        toast.error(result.message);
      }
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save("continue");
      }}
      noValidate
      className="flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-background lg:h-svh"
    >
      {/* Top Bar — identical shell layout across Create, Design, Form, and Tickets */}
      <header className="z-20 shrink-0 border-b bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto_1fr]">
          <Button
            asChild
            variant="outline"
            className="group h-9 justify-self-start rounded-full border-foreground/10 bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            <Link href={isEdit ? `/dashboard/events/${event.id}` : "/dashboard/events"}>
              <ArrowLeft
                data-icon="inline-start"
                className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
              />
              {isEdit ? "Back to event" : "Back to events"}
            </Link>
          </Button>

          <div className="col-span-2 order-last text-center sm:col-span-1 sm:order-none">
            <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
              {isEdit ? "Edit event details" : "Create an event"}
            </h1>
          </div>

          {isEdit ? (
            <span aria-hidden="true" />
          ) : (
            <Button
              type="button"
              variant="outline"
              className="h-9 justify-self-end rounded-full border-foreground/10 bg-card px-4 text-sm font-medium shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
              disabled={isPending}
              onClick={() => save("draft")}
            >
              {pendingIntent === "draft" && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Save draft
            </Button>
          )}
        </div>
      </header>

      {/* Main 2-column layout: calm grouped form on the left, live interactive card on the right */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto grid max-w-[1280px] items-start gap-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.95fr)] [&_input]:scroll-mt-10 [&_input]:scroll-mb-10 [&_select]:scroll-mt-10 [&_select]:scroll-mb-10 [&_textarea]:scroll-mt-10 [&_textarea]:scroll-mb-10">
        <div className="space-y-5">
          {/* Panel 1: Basics */}
          <section className="rounded-2xl border border-foreground/[0.08] bg-card p-6 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
            <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
              Event details
            </h2>

            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr]">
                <FormField id="name" label="Event name" error={errors.name?.message}>
                  {(fieldProps) => (
                    <Input
                      {...fieldProps}
                      {...reg("name")}
                      placeholder="TechFest 2027"
                      maxLength={150}
                      className="h-11 text-[15px] font-medium placeholder:font-normal"
                    />
                  )}
                </FormField>

                <FormField id="category" label="Category" error={errors.category?.message}>
                  {(fieldProps) => (
                    <NativeSelect {...fieldProps} {...reg("category")} className="h-11">
                      <option value="" disabled>
                        Choose category
                      </option>
                      {EVENT_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </FormField>
              </div>

              <FormField id="description" label="Description" error={errors.description?.message}>
                {(fieldProps) => (
                  <div className="relative">
                    <Textarea
                      {...fieldProps}
                      {...reg("description")}
                      rows={3}
                      maxLength={DESCRIPTION_MAX}
                      placeholder="Tell attendees what to expect, who it's for, and what to bring."
                      className="min-h-24 pb-7"
                    />
                    <span className="pointer-events-none absolute right-3 bottom-2 text-xs text-muted-foreground tabular-nums">
                      {description.length}/{DESCRIPTION_MAX}
                    </span>
                  </div>
                )}
              </FormField>
            </div>
          </section>

          {/* Panel 2: Schedule & Location */}
          <section className="rounded-2xl border border-foreground/[0.08] bg-card p-6 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
            <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
              Schedule &amp; location
            </h2>

            <div className="mt-4 space-y-4">
              {/* Grouped schedule strip */}
              <div className="rounded-xl border border-foreground/[0.08] bg-background/60 p-3.5">
                <div className="grid gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="event_date"
                      className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
                    >
                      Date
                    </Label>
                    <Input
                      id="event_date"
                      type="date"
                      aria-invalid={errors.event_date ? true : undefined}
                      {...reg("event_date")}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="start_time"
                      className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
                    >
                      Start time
                    </Label>
                    <Input
                      id="start_time"
                      type="time"
                      aria-invalid={errors.start_time ? true : undefined}
                      {...reg("start_time")}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="end_time"
                      className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
                    >
                      End time
                    </Label>
                    <Input
                      id="end_time"
                      type="time"
                      aria-invalid={errors.end_time ? true : undefined}
                      {...reg("end_time")}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[12.5rem_1fr]">
                <div className="space-y-2">
                  <Label>Format</Label>
                  <ModeToggle
                    value={mode}
                    invalid={Boolean(errors.mode)}
                    onChange={(next) => {
                      setValue("mode", next);
                      clearErrors(["mode", "venue", "online_link"]);
                    }}
                  />
                </div>

                {mode === "offline" ? (
                  <FormField id="venue" label="Venue" error={errors.venue?.message}>
                    {(fieldProps) => (
                      <Input
                        {...fieldProps}
                        {...reg("venue")}
                        placeholder="Main Auditorium, Pune"
                        maxLength={200}
                      />
                    )}
                  </FormField>
                ) : (
                  <FormField id="online_link" label="Meeting link" error={errors.online_link?.message}>
                    {(fieldProps) => (
                      <Input
                        {...fieldProps}
                        {...reg("online_link")}
                        type="url"
                        inputMode="url"
                        placeholder="https://meet.google.com/abc-defg-hij"
                      />
                    )}
                  </FormField>
                )}
              </div>
            </div>
          </section>

          {/* Panel 3: Host & Contact */}
          <section className="rounded-2xl border border-foreground/[0.08] bg-card p-6 shadow-[0_1px_2px_rgba(34,28,27,0.03)]">
            <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
              Host &amp; contact
            </h2>

            <div className="mt-4 space-y-4">
              <FormField
                id="organizer_name"
                label="Organizer name"
                error={errors.organizer_name?.message}
              >
                {(fieldProps) => (
                  <Input {...fieldProps} {...reg("organizer_name")} autoComplete="organization" />
                )}
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="contact_email"
                  label="Contact email"
                  error={errors.contact_email?.message}
                >
                  {(fieldProps) => (
                    <Input
                      {...fieldProps}
                      {...reg("contact_email")}
                      type="email"
                      autoComplete="email"
                    />
                  )}
                </FormField>

                <FormField
                  id="contact_phone"
                  label="Contact phone"
                  error={errors.contact_phone?.message}
                >
                  {(fieldProps) => (
                    <Input
                      {...fieldProps}
                      {...reg("contact_phone")}
                      type="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                    />
                  )}
                </FormField>
              </div>
            </div>
          </section>
        </div>

        {/* Right sticky column: Live interactive event card (banner + logo + preview in one) */}
        <LiveEventCard
          control={control}
          banner={banner}
          logo={logo}
          bannerError={bannerError}
          logoError={logoError}
          onSelectBanner={(file) => selectImage("banner", file)}
          onRemoveBanner={() => {
            setBanner(null);
            setBannerError(null);
          }}
          onSelectLogo={(file) => selectImage("logo", file)}
          onRemoveLogo={() => {
            setLogo(null);
            setLogoError(null);
          }}
        />
        </div>
      </div>

      {/* Bottom Bar — identical shell layout across Create, Design, Form, and Tickets */}
      <footer className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-4 border-t bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="flex items-center gap-3">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-foreground/10">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                filledCount === totalRequired ? "bg-emerald-600" : "bg-primary"
              }`}
              style={{ width: `${Math.round((filledCount / totalRequired) * 100)}%` }}
            />
          </div>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {filledCount === totalRequired
              ? "All details ready"
              : `${filledCount} of ${totalRequired} details filled`}
          </span>
        </div>

        <Button
          type="submit"
          size="lg"
          className="group h-10 rounded-full px-6 text-sm font-medium shadow-xs"
          disabled={isPending}
        >
          {pendingIntent === "continue" ? (
            <>
              <Loader2 className="animate-spin" data-icon="inline-start" /> Saving…
            </>
          ) : (
            <>
              {isEdit ? "Save changes" : <>Save &amp; continue</>}
              <ArrowRight
                data-icon="inline-end"
                className="transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              />
            </>
          )}
        </Button>
      </footer>
    </form>
  );
}
