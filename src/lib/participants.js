// Shared by the Participants page (browser) and the CSV export route (server).

// "2026-12-11T09:30:00Z" -> "11 Dec 2026, 3:00 PM" in IST
export function formatRegisteredAt(iso) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

// "YYYY-MM-DD" of a timestamp in IST (used to group registrations by day).
export function istDay(iso) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(iso));
}

// An answer as plain text: arrays become "A, B", file answers become their file name.
export function answerText(field, value) {
  if (value === undefined || value === null || value === "") return "";
  if (Array.isArray(value)) return value.join(", ");
  if (field?.type === "file") return String(value).split("/").pop().replace(/^[0-9a-f-]{36}-/, "");
  return String(value);
}

// Registration-date filter. `from` and `to` are "YYYY-MM-DD" days in IST; either can be empty.
export function matchesDateRange(reg, from, to) {
  const day = istDay(reg.created_at);
  return (!from || day >= from) && (!to || day <= to);
}

// Date presets for the filter: "today", "7d" or "30d" -> { from, to } ending today (IST).
export function presetRange(preset, today) {
  const back = { today: 0, "7d": 6, "30d": 29 }[preset];
  if (back === undefined || !today) return { from: "", to: "" };
  const start = new Date(`${today}T12:00:00+05:30`);
  start.setUTCDate(start.getUTCDate() - back);
  return { from: istDay(start), to: today };
}

// Same search the page uses: name, email, phone or registration ID.
export function matchesSearch(reg, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [reg.full_name, reg.email, reg.phone, reg.reg_code].some((v) => String(v ?? "").toLowerCase().includes(q));
}

// One CSV cell. Quotes are doubled, and cells that start with = + - @ get a leading
// apostrophe so Excel/Sheets show them as text instead of running them as formulas
// (CSV injection: an attendee could type "=HYPERLINK(...)" as their name).
function cell(value) {
  let text = String(value ?? "");
  // (Plain phone numbers like "+91 98765 43210" are safe and stay as they are.)
  if (/^[=+\-@\t\r]/.test(text) && !/^\+?[\d\s-]+$/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildCsv({ registrations, fields, ticketNameById, eventNameById, includeEvent }) {
  const header = [
    "Registration ID",
    "Full name",
    "Email",
    "Phone",
    "Ticket",
    ...(includeEvent ? ["Event"] : []),
    "Registered at (IST)",
    ...fields.map((f) => f.label),
  ];
  const rows = registrations.map((r) => [
    r.reg_code,
    r.full_name,
    r.email,
    r.phone ?? "",
    ticketNameById[r.ticket_category_id] ?? "",
    ...(includeEvent ? [eventNameById[r.event_id] ?? ""] : []),
    formatRegisteredAt(r.created_at),
    ...fields.map((f) => answerText(f, r.answers?.[f.id])),
  ]);
  // The BOM makes Excel open the file as UTF-8 (names with accents, ₹, etc.).
  return "﻿" + [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
