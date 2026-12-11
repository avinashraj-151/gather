"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowDownUp, Building2, Camera, ChevronDown, ChevronUp, Copy, Eye, EyeOff, GripVertical, ImageIcon, Link2, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/date-time-picker";
import { uploadSectionImage } from "@/lib/actions/page-builder";
import { LOGO_TYPES } from "@/lib/validations/auth";

// Small square/round picker for a speaker photo or a sponsor logo.
// Uploads straight away (same storage rules as section images) and returns the URL.
function ThumbUpload({ eventId, imageUrl, onChange, shape = "circle", label }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const round = shape === "circle" ? "rounded-full" : "rounded-xl";

  async function handleFile(file) {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("eventId", eventId);
      const res = await uploadSectionImage(formData);
      if (res?.error) toast.error(res.error);
      else if (res?.url) onChange(res.url);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="relative shrink-0">
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_TYPES.join(",")}
        className="sr-only"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={imageUrl ? `Replace ${label}` : `Upload ${label}`}
        title={imageUrl ? `Replace ${label}` : `Upload ${label}`}
        className={`group/thumb relative flex size-16 cursor-pointer items-center justify-center overflow-hidden border bg-card text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary ${round} ${
          imageUrl ? "" : "border-dashed"
        }`}
      >
        {imageUrl ? (
          <>
            <Image
              src={imageUrl}
              alt=""
              fill
              unoptimized
              className={shape === "circle" ? "object-cover" : "object-contain p-1.5"}
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover/thumb:opacity-100">
              <Camera className="size-4" />
            </span>
          </>
        ) : uploading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <span className="flex flex-col items-center gap-0.5 text-[10px] font-medium">
            {shape === "circle" ? <Camera className="size-4" /> : <Building2 className="size-4" />}
            {shape === "circle" ? "Photo" : "Logo"}
          </span>
        )}
        {uploading && imageUrl && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
            <Loader2 className="size-4 animate-spin" />
          </span>
        )}
      </button>
      {imageUrl && !uploading && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={`Remove ${label}`}
          className="absolute -top-1 -right-1 flex size-5 cursor-pointer items-center justify-center rounded-full border bg-card text-muted-foreground shadow-xs hover:text-destructive"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  );
}

function SectionImageUpload({ eventId, imageUrl, onChange }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function handleFile(file) {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("eventId", eventId);
      const res = await uploadSectionImage(formData);
      if (res?.error) {
        toast.error(res.error);
      } else if (res?.url) {
        onChange(res.url);
        toast.success("Image uploaded");
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium text-foreground">Section image</Label>
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_TYPES.join(",")}
        className="sr-only"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {imageUrl ? (
        <div className="relative aspect-[16/9] overflow-hidden rounded-xl border bg-muted">
          <Image src={imageUrl} alt="Section" fill unoptimized className="object-cover" />
          <div className="absolute top-2 right-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="cursor-pointer rounded-full bg-surface-dark/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur hover:bg-surface-dark"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Remove image"
              className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-surface-dark/80 text-white backdrop-blur hover:bg-destructive"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-foreground/15 bg-background/60 hover:border-foreground/30"
          }`}
        >
          <ImageIcon className="size-5 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Drag and drop an image here, or</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="mt-0.5 h-8 rounded-lg border-foreground/10 bg-card px-3 text-xs font-medium text-primary hover:bg-primary/5 hover:text-primary"
          >
            {uploading ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Upload data-icon="inline-start" />
            )}
            {uploading ? "Uploading…" : "Upload image"}
          </Button>
        </div>
      )}
    </div>
  );
}

// "HH:MM" -> minutes since midnight (null if empty/invalid)
function toMins(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(value ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
const fromMins = (mins) => {
  const clamped = Math.min(Math.max(mins, 0), 23 * 60 + 59);
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
};

// Schedule sessions: start/end time pickers, a full-width title, optional details.
function ScheduleEditor({ items, onChange }) {
  const update = (idx, patch) => onChange(items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  const move = (idx, dir) => {
    const next = [...items];
    [next[idx], next[idx + dir]] = [next[idx + dir], next[idx]];
    onChange(next);
  };
  const isSorted = items.every((item, i) => i === 0 || (toMins(items[i - 1].time) ?? 0) <= (toMins(item.time) ?? 0));
  const sortByTime = () =>
    onChange([...items].sort((a, b) => (toMins(a.time) ?? 9999) - (toMins(b.time) ?? 9999)));

  // A new session starts when the last one ends (or 30 min after it starts) and runs 30 min.
  const addSession = () => {
    const last = items[items.length - 1];
    const start = toMins(last?.endTime) ?? (toMins(last?.time) !== null ? toMins(last.time) + 30 : 10 * 60);
    onChange([...items, { time: fromMins(start), endTime: fromMins(start + 30), title: "", note: "" }]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium">
          Sessions <span className="font-normal text-muted-foreground">({items.length})</span>
        </Label>
        {!isSorted && (
          <button
            type="button"
            onClick={sortByTime}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
          >
            <ArrowDownUp className="size-3.5" /> Sort by time
          </button>
        )}
      </div>

      {items.length === 0 && (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
          No sessions yet. Add the first one below.
        </p>
      )}

      <ol className="space-y-2.5">
        {items.map((item, idx) => {
          const start = toMins(item.time);
          const end = toMins(item.endTime);
          const badEnd = start !== null && end !== null && end <= start;
          return (
            <li key={idx} className="group/session rounded-xl border bg-background/60 p-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-[10px] text-primary">
                    {idx + 1}
                  </span>
                  Session
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label={`Move session ${idx + 1} up`}
                    className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                  >
                    <ChevronUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label={`Move session ${idx + 1} down`}
                    className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                  >
                    <ChevronDown className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove session ${idx + 1}`}
                    onClick={() => onChange(items.filter((_, i) => i !== idx))}
                    className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                <TimePicker
                  value={item.time ?? ""}
                  onChange={(time) => update(idx, { time })}
                  placeholder="Start"
                  className="h-9 px-2.5 text-xs"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <TimePicker
                  value={item.endTime ?? ""}
                  onChange={(endTime) => update(idx, { endTime })}
                  minTime={item.time}
                  placeholder="End"
                  invalid={badEnd}
                  className="h-9 px-2.5 text-xs"
                />
              </div>
              {badEnd && <p className="mt-1 text-[11px] text-destructive">End time should be after the start time.</p>}

              <Input
                value={item.title ?? ""}
                onChange={(e) => update(idx, { title: e.target.value })}
                placeholder="Session title, e.g. Opening keynote"
                aria-label={`Session ${idx + 1} title`}
                className="mt-2 h-9 text-sm font-medium"
              />
              <Textarea
                rows={2}
                value={item.note ?? ""}
                onChange={(e) => update(idx, { note: e.target.value })}
                placeholder="Details or speaker (optional)"
                aria-label={`Session ${idx + 1} details`}
                className="mt-2 min-h-14 text-xs"
              />
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={addSession}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-medium text-primary transition-colors hover:border-primary/50 hover:bg-primary/[0.04]"
      >
        <Plus className="size-3.5" /> Add session
      </button>
    </div>
  );
}

export function SectionInspector({ eventId, section, onChange, onToggleHidden, onDuplicate, onDelete, saveStatus }) {
  if (!section) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
        Select a section from the left or click directly on the preview to edit it.
      </div>
    );
  }

  const data = section.data || {};
  const setField = (key, value) => onChange({ ...data, [key]: value });

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
              Edit section
            </h2>
            <p className="mt-0.5 truncate text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {section.label}
            </p>
          </div>
          {section.locked ? (
            <span className="mt-0.5 shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              Always first
            </span>
          ) : (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={onToggleHidden}
                aria-label={section.hidden ? "Show section on the page" : "Hide section from the page"}
                title={section.hidden ? "Show on page" : "Hide from page"}
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {section.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
              <button
                type="button"
                onClick={onDuplicate}
                aria-label="Duplicate section"
                title="Duplicate"
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Copy className="size-4" />
              </button>
              <button
                type="button"
                onClick={onDelete}
                aria-label="Delete section"
                title="Delete"
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          )}
        </div>
        {section.hidden && (
          <p className="mt-3 flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
            <EyeOff className="size-3.5 shrink-0" /> Hidden. Visitors won&apos;t see this section.
          </p>
        )}
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {section.type === "hero" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="sec-eyebrow" className="text-xs font-medium">
                Eyebrow tag
              </Label>
              <Input
                id="sec-eyebrow"
                value={data.eyebrow ?? ""}
                onChange={(e) => setField("eyebrow", e.target.value)}
                placeholder="CREATIVE COMMUNITY"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sec-heading" className="text-xs font-medium">
                Headline
              </Label>
              <Input
                id="sec-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
                placeholder="Your event headline"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sec-sub" className="text-xs font-medium">
                Subheading
              </Label>
              <Textarea
                id="sec-sub"
                rows={3}
                value={data.subheading ?? ""}
                onChange={(e) => setField("subheading", e.target.value)}
                placeholder="Short summary shown under your headline."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sec-cta" className="text-xs font-medium">
                Button label
              </Label>
              <Input
                id="sec-cta"
                value={data.ctaLabel ?? ""}
                onChange={(e) => setField("ctaLabel", e.target.value)}
                placeholder="Register for free"
              />
            </div>
            <SectionImageUpload
              eventId={eventId}
              imageUrl={data.imageUrl ?? ""}
              onChange={(url) => setField("imageUrl", url)}
            />
          </>
        )}

        {section.type === "about" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="about-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="about-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
                placeholder="Good people. Fresh perspectives."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="about-desc" className="text-xs font-medium">
                Description
              </Label>
              <Textarea
                id="about-desc"
                rows={4}
                value={data.description ?? ""}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Describe what attendees will experience."
              />
            </div>

            {/* Highlights list */}
            <div className="space-y-2">
              <Label className="text-xs font-medium">Highlights</Label>
              <div className="space-y-2">
                {(data.highlights ?? []).map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <GripVertical className="size-4 shrink-0 text-muted-foreground/50" />
                    <Input
                      value={item}
                      onChange={(e) => {
                        const next = [...(data.highlights ?? [])];
                        next[idx] = e.target.value;
                        setField("highlights", next);
                      }}
                      placeholder="Talks: Learn from founders"
                      className="h-9 text-sm"
                    />
                    <button
                      type="button"
                      aria-label="Remove highlight"
                      onClick={() =>
                        setField(
                          "highlights",
                          (data.highlights ?? []).filter((_, i) => i !== idx)
                        )
                      }
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setField("highlights", [...(data.highlights ?? []), ""])}
                className="inline-flex cursor-pointer items-center gap-1 pt-1 text-xs font-medium text-primary transition-colors hover:text-primary-hover"
              >
                <Plus className="size-3.5" /> Add highlight
              </button>
              <p className="text-[11px] leading-snug text-muted-foreground">
                Add a short note after a colon, e.g. <span className="font-medium text-foreground/80">Talks: Learn from founders</span>.
              </p>
            </div>

            <SectionImageUpload
              eventId={eventId}
              imageUrl={data.imageUrl ?? ""}
              onChange={(url) => setField("imageUrl", url)}
            />
          </>
        )}

        {section.type === "schedule" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="sched-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="sched-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
              />
            </div>
            <ScheduleEditor items={data.items ?? []} onChange={(items) => setField("items", items)} />
            <SectionImageUpload
              eventId={eventId}
              imageUrl={data.imageUrl ?? ""}
              onChange={(url) => setField("imageUrl", url)}
            />
          </>
        )}

        {section.type === "speakers" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="spk-eyebrow" className="text-xs font-medium">
                Eyebrow
              </Label>
              <Input
                id="spk-eyebrow"
                value={data.eyebrow ?? ""}
                onChange={(e) => setField("eyebrow", e.target.value)}
                placeholder="The people behind the ideas"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spk-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="spk-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
                placeholder="Fresh perspectives. Real conversations."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spk-subtitle" className="text-xs font-medium">
                Subtitle
              </Label>
              <Textarea
                id="spk-subtitle"
                rows={2}
                value={data.subtitle ?? ""}
                onChange={(e) => setField("subtitle", e.target.value)}
                placeholder="Meet the people bringing experience, curiosity, and good questions to the room."
                className="min-h-14 text-xs"
              />
            </div>
            <div className="space-y-3">
              <Label className="text-xs font-medium">Speakers</Label>
              {(data.items ?? []).map((sp, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border bg-background/60 p-3">
                  <div className="flex items-start gap-3">
                  <ThumbUpload
                    eventId={eventId}
                    imageUrl={sp.imageUrl}
                    shape="square"
                    label="speaker photo"
                    onChange={(url) => {
                      const next = [...(data.items ?? [])];
                      next[idx] = { ...next[idx], imageUrl: url };
                      setField("items", next);
                    }}
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Input
                      value={sp.name ?? ""}
                      onChange={(e) => {
                        const next = [...(data.items ?? [])];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setField("items", next);
                      }}
                      placeholder="Full name"
                      className="h-8 flex-1 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="Remove speaker"
                      onClick={() =>
                        setField(
                          "items",
                          (data.items ?? []).filter((_, i) => i !== idx)
                        )
                      }
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <Input
                    value={sp.role ?? ""}
                    onChange={(e) => {
                      const next = [...(data.items ?? [])];
                      next[idx] = { ...next[idx], role: e.target.value };
                      setField("items", next);
                    }}
                    placeholder="Role / organization"
                    className="h-8 text-xs"
                  />
                  </div>
                  </div>
                  <Textarea
                    rows={2}
                    value={sp.bio ?? ""}
                    onChange={(e) => {
                      const next = [...(data.items ?? [])];
                      next[idx] = { ...next[idx], bio: e.target.value };
                      setField("items", next);
                    }}
                    placeholder="Short bio"
                    className="min-h-14 text-xs"
                  />
                  <div className="relative">
                    <Link2 className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="url"
                      inputMode="url"
                      value={sp.profileUrl ?? ""}
                      onChange={(e) => {
                        const next = [...(data.items ?? [])];
                        next[idx] = { ...next[idx], profileUrl: e.target.value };
                        setField("items", next);
                      }}
                      placeholder="Profile link (optional)"
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setField("items", [
                    ...(data.items ?? []),
                    { name: "", role: "", bio: "", imageUrl: "", profileUrl: "" },
                  ])
                }
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <Plus className="size-3.5" /> Add speaker
              </button>
            </div>
          </>
        )}

        {section.type === "sponsors" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="spon-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="spon-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
              />
            </div>
            <div className="space-y-2.5">
              <Label className="text-xs font-medium">Sponsors</Label>
              {(data.items ?? []).map((sp, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border bg-background/60 p-3">
                  <div className="flex items-start gap-3">
                  <ThumbUpload
                    eventId={eventId}
                    imageUrl={sp.logoUrl}
                    shape="square"
                    label="sponsor logo"
                    onChange={(url) => {
                      const next = [...(data.items ?? [])];
                      next[idx] = { ...next[idx], logoUrl: url };
                      setField("items", next);
                    }}
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Input
                      value={sp.name ?? ""}
                      onChange={(e) => {
                        const next = [...(data.items ?? [])];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setField("items", next);
                      }}
                      placeholder="Sponsor name"
                      className="h-8 flex-1 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="Remove sponsor"
                      onClick={() =>
                        setField(
                          "items",
                          (data.items ?? []).filter((_, i) => i !== idx)
                        )
                      }
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <Input
                    value={sp.tier ?? ""}
                    onChange={(e) => {
                      const next = [...(data.items ?? [])];
                      next[idx] = { ...next[idx], tier: e.target.value };
                      setField("items", next);
                    }}
                    placeholder="Tier (e.g. Lead partner)"
                    className="h-8 text-xs"
                  />
                  </div>
                  </div>
                  <div className="relative">
                    <Link2 className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="url"
                      inputMode="url"
                      value={sp.url ?? ""}
                      onChange={(e) => {
                        const next = [...(data.items ?? [])];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setField("items", next);
                      }}
                      placeholder="Website (https://…)"
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setField("items", [...(data.items ?? []), { name: "", tier: "", logoUrl: "", url: "" }])
                }
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <Plus className="size-3.5" /> Add sponsor
              </button>
            </div>
          </>
        )}

        {section.type === "venue" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="venue-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="venue-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="venue-addr" className="text-xs font-medium">
                Address / link
              </Label>
              <Input
                id="venue-addr"
                value={data.address ?? ""}
                onChange={(e) => setField("address", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="venue-notes" className="text-xs font-medium">
                Visitor notes
              </Label>
              <Textarea
                id="venue-notes"
                rows={3}
                value={data.notes ?? ""}
                onChange={(e) => setField("notes", e.target.value)}
              />
            </div>
            <SectionImageUpload
              eventId={eventId}
              imageUrl={data.imageUrl ?? ""}
              onChange={(url) => setField("imageUrl", url)}
            />
          </>
        )}

        {section.type === "faqs" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="faq-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="faq-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
              />
            </div>
            <div className="space-y-3">
              <Label className="text-xs font-medium">Questions</Label>
              {(data.items ?? []).map((faq, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border bg-background/60 p-3">
                  <div className="flex items-center gap-2">
                    <Input
                      value={faq.question ?? ""}
                      onChange={(e) => {
                        const next = [...(data.items ?? [])];
                        next[idx] = { ...next[idx], question: e.target.value };
                        setField("items", next);
                      }}
                      placeholder="Question"
                      className="h-8 flex-1 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="Remove question"
                      onClick={() =>
                        setField(
                          "items",
                          (data.items ?? []).filter((_, i) => i !== idx)
                        )
                      }
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <Textarea
                    rows={2}
                    value={faq.answer ?? ""}
                    onChange={(e) => {
                      const next = [...(data.items ?? [])];
                      next[idx] = { ...next[idx], answer: e.target.value };
                      setField("items", next);
                    }}
                    placeholder="Answer"
                    className="min-h-14 text-xs"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setField("items", [...(data.items ?? []), { question: "", answer: "" }])
                }
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
              >
                <Plus className="size-3.5" /> Add question
              </button>
            </div>
          </>
        )}

        {section.type === "contact" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="contact-heading" className="text-xs font-medium">
                Heading
              </Label>
              <Input
                id="contact-heading"
                value={data.heading ?? ""}
                onChange={(e) => setField("heading", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-org" className="text-xs font-medium">
                Organizer name
              </Label>
              <Input
                id="contact-org"
                value={data.organizer ?? ""}
                onChange={(e) => setField("organizer", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-email" className="text-xs font-medium">
                Email
              </Label>
              <Input
                id="contact-email"
                type="email"
                value={data.email ?? ""}
                onChange={(e) => setField("email", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-phone" className="text-xs font-medium">
                Phone
              </Label>
              <Input
                id="contact-phone"
                type="tel"
                value={data.phone ?? ""}
                onChange={(e) => setField("phone", e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      {/* Autosave status (saving happens automatically, see page-builder.jsx) */}
      <div className="border-t bg-card px-5 py-3">
        <p className="text-center text-[11px] text-muted-foreground">{saveStatus}</p>
      </div>
    </div>
  );
}
