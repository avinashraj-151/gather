export const EVENT_TIMEZONE = "Asia/Kolkata";
export const EVENT_TIMEZONE_LABEL = "Asia/Kolkata (IST)";
const IST_OFFSET = "+05:30";

export function newTicketId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function createTicketCategory(overrides = {}) {
  return {
    id: newTicketId(),
    name: "",
    description: "",
    quantity: 50,
    registered: 0,
    ...overrides,
  };
}

const STARTER_CATEGORIES = [
  { name: "General", description: "Open to everyone", quantity: 100 },
  { name: "Student Pass", description: "For students", quantity: 50 },
  { name: "VIP", description: "Invited guests", quantity: 10 },
];

// Convert an ISO timestamptz string into { date: "YYYY-MM-DD", time: "HH:MM" } in IST.
// Deterministic on both server and client so SSR hydration always matches.
export function splitIsoToIstParts(iso) {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "", time: "" };

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${hour}:${map.minute}`,
  };
}

// Combine { date: "YYYY-MM-DD", time: "HH:MM" } in IST into an ISO timestamptz string.
export function combineIstPartsToIso(date, time, fallbackTime = "09:00") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return null;
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/.test(time || "") ? time : fallbackTime;
  const iso = `${date}T${hhmm}:00${IST_OFFSET}`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

// Format a registration window date + time like "01 Jan, 09:00 AM"
export function formatWindowStamp(date, time, fallbackTime = "09:00") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "";
  const [year, month, day] = date.split("-").map(Number);
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));

  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/.test(time || "") ? time : fallbackTime;
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = String(h % 12 || 12).padStart(2, "0");
  const period = h < 12 ? "AM" : "PM";
  return `${datePart}, ${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function buildInitialTicketState(event, dbCategories = [], seatCounts = []) {
  const registeredById = new Map(
    (seatCounts ?? []).map((row) => [row.ticket_category_id, Number(row.registered) || 0])
  );

  const hasSavedCategories = Array.isArray(dbCategories) && dbCategories.length > 0;
  const categories = hasSavedCategories
    ? [...dbCategories]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((c) => ({
          id: c.id,
          name: c.name ?? "",
          description: c.description ?? "",
          quantity: Math.max(1, Number(c.quantity) || 1),
          registered: registeredById.get(c.id) ?? 0,
        }))
    : STARTER_CATEGORIES.map((preset) => createTicketCategory(preset));

  const totalSeats = categories.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
  const maxCapacity =
    event?.max_capacity != null
      ? String(event.max_capacity)
      : hasSavedCategories
        ? ""
        : String(totalSeats);

  const startParts = splitIsoToIstParts(event?.reg_start);
  const endParts = splitIsoToIstParts(event?.reg_end);

  return {
    categories,
    maxCapacity,
    opensDate: startParts.date,
    opensTime: startParts.time || "09:00",
    closesDate: endParts.date,
    closesTime: endParts.time || "18:00",
    seededFromDefaults: !hasSavedCategories,
  };
}
