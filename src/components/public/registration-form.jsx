"use client";

import { useState, useTransition } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CalendarDays,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  FileText,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Printer,
  Ticket,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { registerForEvent } from "@/lib/actions/register";
import { FILE_KINDS, describeRules, validateAnswer } from "@/lib/form-builder";
import { formatEventDate, formatEventTime } from "@/lib/format";
import { isLightColor } from "@/lib/page-builder";
import { createClient } from "@/lib/supabase/client";

// "Add to Google Calendar" link (event times are in IST).
function googleCalendarUrl(event) {
  const day = (event.event_date ?? "").replaceAll("-", "");
  const t = (value) => (value ?? "00:00").slice(0, 5).replace(":", "") + "00";
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.name,
    dates: `${day}T${t(event.start_time)}/${day}T${t(event.end_time)}`,
    ctz: "Asia/Kolkata",
    details: `Your registration for ${event.name}`,
    location: event.mode === "online" ? "Online" : event.venue || "",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const formatBytes = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function FieldInput({ field, value, onChange, invalid, accent }) {
  const common = { id: `f-${field.id}`, "aria-invalid": invalid || undefined };
  const options = Array.isArray(field.options) ? field.options : [];

  switch (field.type) {
    case "long_text":
      return (
        <Textarea {...common} rows={4} value={value ?? ""} placeholder={field.placeholder || ""} onChange={(e) => onChange(e.target.value)} />
      );
    case "dropdown":
      return (
        <NativeSelect {...common} className="h-10" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">{field.placeholder || "Select an option"}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </NativeSelect>
      );
    case "radio":
    case "checkbox": {
      const multi = field.type === "checkbox";
      const picked = multi ? (Array.isArray(value) ? value : []) : value;
      return (
        <div role={multi ? "group" : "radiogroup"} aria-labelledby={`l-${field.id}`} className="grid gap-2 sm:grid-cols-2">
          {options.map((opt) => {
            const on = multi ? picked.includes(opt) : picked === opt;
            return (
              <label
                key={opt}
                style={on ? { borderColor: accent, backgroundColor: `${accent}0d` } : undefined}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                  invalid && !on ? "border-destructive/50" : "border-input hover:border-foreground/25"
                }`}
              >
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={`f-${field.id}`}
                  checked={on}
                  onChange={() =>
                    onChange(multi ? (on ? picked.filter((p) => p !== opt) : [...picked, opt]) : opt)
                  }
                  style={{ accentColor: accent }}
                  className="size-4 shrink-0"
                />
                {opt}
              </label>
            );
          })}
        </div>
      );
    }
    case "file": {
      const accept = FILE_KINDS.filter((k) => (field.rules?.fileTypes ?? []).includes(k.id))
        .flatMap((k) => k.mime)
        .join(",");
      return value ? (
        <div className="flex items-center gap-3 rounded-lg border border-input bg-card px-3.5 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            <FileText className="size-4" />
          </span>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{value.name}</p>
            <p className="text-xs text-muted-foreground">{formatBytes(value.size)}</p>
          </div>
          <button type="button" onClick={() => onChange(null)} aria-label="Remove file" className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label
          className={`flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-3.5 py-3.5 transition-colors hover:border-foreground/30 ${
            invalid ? "border-destructive/60 bg-destructive/5" : "border-input bg-card"
          }`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) onChange(file);
          }}
        >
          <input {...common} type="file" accept={accept} className="sr-only" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
            <Upload className="size-4" />
          </span>
          <span className="text-sm">
            <span className="font-medium">Drag a file here, or browse</span>
            <span className="block text-xs text-muted-foreground">{describeRules(field)}</span>
          </span>
        </label>
      );
    }
    default: {
      const type = { email: "email", phone: "tel", number: "number", date: "date" }[field.type] ?? "text";
      return (
        <Input
          {...common}
          type={type}
          inputMode={field.type === "number" ? "decimal" : undefined}
          className="h-10"
          value={value ?? ""}
          placeholder={field.placeholder || ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }
  }
}

function Confirmation({ result, event, accent, onAgain }) {
  const [copied, setCopied] = useState(false);
  const when = `${formatEventDate(event.event_date)} · ${formatEventTime(event.start_time)} – ${formatEventTime(event.end_time)}`;

  return (
    <div className="print:shadow-none">
      <div className="flex flex-col items-center text-center">
        <span style={{ backgroundColor: accent }} className="flex size-12 items-center justify-center rounded-full text-white">
          <Check className="size-6" strokeWidth={3} />
        </span>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight">You&apos;re in, {result.fullName.split(" ")[0]}!</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {result.emailSent
            ? `We've emailed your confirmation to ${result.email}.`
            : `Save your registration ID below. ${result.email} is on the guest list.`}
        </p>
      </div>

      {/* Ticket */}
      <div className="mx-auto mt-7 max-w-md overflow-hidden rounded-xl border bg-card">
        <div style={{ backgroundColor: accent }} className="px-6 py-4 text-white">
          <p className="text-[11px] font-semibold tracking-[0.18em] uppercase opacity-80">{result.ticketName}</p>
          <p className="mt-0.5 truncate text-lg font-semibold">{event.name}</p>
        </div>
        <div className="relative grid grid-cols-[1fr_auto] items-center gap-5 px-6 py-5">
          <div className="min-w-0 space-y-2.5 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Registration ID</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(result.code);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="group inline-flex cursor-pointer items-center gap-1.5 font-mono text-lg font-bold tracking-wide"
                title="Copy"
              >
                {result.code}
                {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100" />}
              </button>
            </div>
            <p className="flex items-start gap-2 text-muted-foreground">
              <CalendarDays className="mt-0.5 size-4 shrink-0" /> {when}
            </p>
            <p className="flex items-start gap-2 text-muted-foreground">
              {event.mode === "online" ? <Globe className="mt-0.5 size-4 shrink-0" /> : <MapPin className="mt-0.5 size-4 shrink-0" />}
              {event.mode === "online" ? (
                result.onlineLink ? (
                  <a href={result.onlineLink} target="_blank" rel="noopener noreferrer" style={{ color: accent }} className="break-all font-medium underline-offset-2 hover:underline">
                    Join link
                  </a>
                ) : (
                  "Online"
                )
              ) : (
                event.venue
              )}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-2">
            <QRCodeSVG value={`GATHER:${result.code}`} size={96} level="M" />
          </div>
          {/* perforation */}
          <span className="absolute inset-x-6 top-0 border-t-2 border-dashed border-foreground/10" />
        </div>
        <p className="border-t bg-muted/40 px-6 py-2.5 text-center text-xs text-muted-foreground">Show this QR code or ID at check-in</p>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2 print:hidden">
        <a
          href={googleCalendarUrl(event)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"
        >
          <CalendarPlus className="size-4" /> Add to calendar
        </a>
        <button type="button" onClick={() => window.print()} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted">
          <Printer className="size-4" /> Print ticket
        </button>
        <button type="button" onClick={onAgain} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
          Register someone else
        </button>
      </div>
    </div>
  );
}

export function RegistrationForm({ event, tickets, fields, state, stateNote, accent: rawAccent, onRegistered, onTicketChange }) {
  const accent = rawAccent || "#d83b18";
  const onAccent = isLightColor(accent) ? "#221c1b" : "#ffffff";
  const firstAvailable = tickets.find((t) => t.left > 0)?.id ?? "";

  const [ticketId, setTicketId] = useState(firstAvailable);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState({});
  const [invalid, setInvalid] = useState({});
  const [result, setResult] = useState(null);
  const [isPending, startTransition] = useTransition();
  const [stage, setStage] = useState(""); // "Uploading…" while files upload

  const pickTicket = (id) => {
    setTicketId(id);
    onTicketChange?.(id);
    setInvalid((p) => ({ ...p, ticket: false }));
  };

  const setAnswer = (id, value) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setInvalid((prev) => ({ ...prev, [id]: false }));
  };

  if (result) {
    return (
      <Confirmation
        result={result}
        event={event}
        accent={accent}
        onAgain={() => {
          setResult(null);
          setFullName("");
          setEmail("");
          setAnswers({});
          pickTicket(firstAvailable);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    );
  }

  // Registration isn't possible right now: show why, nicely.
  if (state !== "open") {
    const Icon = state === "not_open" ? Clock : state === "sold_out" ? Ticket : Lock;
    const title = state === "not_open" ? "Registration opens soon" : state === "sold_out" ? "This event is sold out" : "Registration is closed";
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">{title}</h2>
        {stateNote && <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{stateNote}</p>}
      </div>
    );
  }

  async function uploadFiles() {
    const supabase = createClient();
    const uploaded = {};
    for (const field of fields.filter((f) => f.type === "file")) {
      const file = answers[field.id];
      if (!(file instanceof File)) continue;
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
      const path = `${event.id}/${crypto.randomUUID()}-${safeName}`;
      const { error } = await supabase.storage.from("registration-files").upload(path, file, { contentType: file.type });
      if (error) throw new Error(`Couldn't upload "${file.name}". Try a smaller file or another format.`);
      uploaded[field.id] = path;
    }
    return uploaded;
  }

  function submit(e) {
    e.preventDefault();
    if (isPending) return;

    // Check everything first, in form order; mark every problem red and toast the first.
    const problems = [];
    // Same order as the page: email, name, ticket, then the organiser's questions.
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) problems.push(["email", "Enter a valid email address"]);
    if (fullName.trim().length < 2) problems.push(["fullName", "Enter your full name"]);
    if (!ticketId) problems.push(["ticket", "Choose a ticket"]);
    for (const field of fields) {
      const message = validateAnswer(field, answers[field.id]);
      if (message) problems.push([field.id, message]);
    }
    if (problems.length) {
      setInvalid(Object.fromEntries(problems.map(([id]) => [id, true])));
      toast.error(problems[0][1]);
      document.getElementById(problems[0][0] === "ticket" ? "tickets" : `f-${problems[0][0]}`)?.focus();
      return;
    }

    startTransition(async () => {
      try {
        let fileAnswers = {};
        if (fields.some((f) => f.type === "file" && answers[f.id])) {
          setStage("Uploading files…");
          fileAnswers = await uploadFiles();
        }
        setStage("Registering…");
        const plain = Object.fromEntries(Object.entries(answers).filter(([, v]) => !(v instanceof File)));
        const response = await registerForEvent({
          slug: event.slug,
          ticketId,
          fullName,
          email,
          answers: { ...plain, ...fileAnswers },
        });
        if (response?.error) {
          if (response.field) {
            setInvalid({ [response.field]: true });
            document.getElementById(`f-${response.field}`)?.focus();
          }
          toast.error(response.error);
          return;
        }
        setResult(response);
        onRegistered?.();
        document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) {
        toast.error(err.message || "Something went wrong. Please try again.");
      } finally {
        setStage("");
      }
    });
  }

  const selectedTicket = tickets.find((t) => t.id === ticketId);
  const labelClass = "text-[13px] font-medium text-foreground/80";
  const optional = <span className="font-normal text-muted-foreground"> (optional)</span>;

  return (
    <form onSubmit={submit} noValidate className="space-y-10">
      {/* Contact */}
      <section>
        <h2 className="text-[15px] font-semibold tracking-tight">Contact information</h2>
        <div className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="f-email" className={labelClass}>Email</Label>
            <Input id="f-email" type="email" autoComplete="email" inputMode="email" value={email} aria-invalid={invalid.email || undefined} className="h-10"
              onChange={(e) => { setEmail(e.target.value); setInvalid((p) => ({ ...p, email: false })); }} placeholder="you@example.com" />
            <p className="text-xs text-muted-foreground">Your confirmation and ticket are sent here.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-fullName" className={labelClass}>Full name</Label>
            <Input id="f-fullName" autoComplete="name" value={fullName} aria-invalid={invalid.fullName || undefined} className="h-10"
              onChange={(e) => { setFullName(e.target.value); setInvalid((p) => ({ ...p, fullName: false })); }} />
          </div>
        </div>
      </section>

      {/* Ticket: one bordered list, rows split by dividers */}
      <fieldset id="tickets" tabIndex={-1} className="outline-none">
        <legend className="text-[15px] font-semibold tracking-tight">Ticket</legend>
        <div
          className={`mt-4 divide-y overflow-hidden rounded-lg border ${invalid.ticket ? "border-destructive/60" : "border-input"}`}
        >
          {tickets.map((t) => {
            const soldOut = t.left <= 0;
            const on = ticketId === t.id;
            const low = !soldOut && t.left <= 5;
            return (
              <label
                key={t.id}
                style={on ? { backgroundColor: `${accent}0a` } : undefined}
                className={`relative flex items-start gap-3 px-4 py-3.5 transition-colors ${
                  soldOut ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-muted/50"
                }`}
              >
                {on && <span style={{ backgroundColor: accent }} className="absolute inset-y-0 left-0 w-0.5" />}
                <input
                  type="radio"
                  name="ticket"
                  value={t.id}
                  checked={on}
                  disabled={soldOut}
                  onChange={() => pickTicket(t.id)}
                  style={{ accentColor: accent }}
                  className="mt-0.5 size-4 shrink-0"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{t.name}</span>
                  {t.description && <span className="mt-0.5 block text-[13px] text-muted-foreground">{t.description}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-medium">Free</span>
                  <span className={`mt-0.5 block text-xs tabular-nums ${low ? "text-amber-700" : "text-muted-foreground"}`}>
                    {soldOut ? "Sold out" : low ? `${t.left} left` : `${t.left} available`}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Organiser's questions */}
      {fields.length > 0 && (
        <section>
          <h2 className="text-[15px] font-semibold tracking-tight">Additional information</h2>
          <div className="mt-4 space-y-5">
            {fields.map((field) => (
              <div key={field.id} className="space-y-1.5">
                <Label id={`l-${field.id}`} htmlFor={`f-${field.id}`} className={labelClass}>
                  {field.label}
                  {!field.required && optional}
                </Label>
                <FieldInput field={field} value={answers[field.id]} onChange={(v) => setAnswer(field.id, v)} invalid={invalid[field.id]} accent={accent} />
                {field.type !== "file" && describeRules(field) && <p className="text-xs text-muted-foreground">{describeRules(field)}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Submit */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-t pt-5 text-sm lg:hidden">
          <span className="text-muted-foreground">{selectedTicket ? `${selectedTicket.name} × 1` : "Total"}</span>
          <span className="font-semibold">Free</span>
        </div>
        <button
          type="submit"
          disabled={isPending}
          style={{ backgroundColor: accent, color: onAccent }}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-[filter,opacity] hover:brightness-110 disabled:opacity-70"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" /> {stage || "Registering…"}
            </>
          ) : (
            "Complete registration"
          )}
        </button>
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          No account needed. By registering you agree to share these details with{" "}
          {event.organizer_name || "the organiser"}.
        </p>
      </div>
    </form>
  );
}
