import { z } from "zod";
import { nowTimeIst, todayIst } from "@/lib/event-time";
import { LOGO_TYPES } from "@/lib/validations/auth";

// Shared by the wizard (instant feedback) and the createEvent server action (the real check).

export const EVENT_CATEGORIES = [
  "Technology",
  "Business",
  "Education",
  "Hackathon",
  "Workshop",
  "Music",
  "Sports",
  "Arts & Culture",
  "Community",
  "Other",
];

export const DESCRIPTION_MAX = 300;

const phoneRegex = /^\+?[0-9]{10,15}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const basicsShape = {
  name: z
    .string()
    .trim()
    .min(3, { message: "Event name must be at least 3 characters" })
    .max(150, { message: "Event name is too long (150 characters max)" }),
  category: z.enum(EVENT_CATEGORIES, { message: "Choose a category" }),
  description: z
    .string()
    .trim()
    .min(10, { message: "Add a short description (at least 10 characters)" })
    .max(DESCRIPTION_MAX, { message: `Keep the description under ${DESCRIPTION_MAX} characters` }),
  event_date: z.string().regex(dateRegex, { message: "Pick the event date" }),
  start_time: z.string().regex(timeRegex, { message: "Pick a start time" }),
  end_time: z.string().regex(timeRegex, { message: "Pick an end time" }),
  mode: z.enum(["offline", "online"], { message: "Choose online or offline" }),
  venue: z.string().trim().max(200, { message: "Venue is too long" }).default(""),
  online_link: z.string().trim().max(500, { message: "Link is too long" }).default(""),
};

const contactShape = {
  organizer_name: z
    .string()
    .trim()
    .min(2, { message: "Enter the organizer name" })
    .max(120, { message: "Organizer name is too long" }),
  contact_email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid contact email" })),
  contact_phone: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .refine((value) => phoneRegex.test(value), {
      message: "Enter a valid phone number (10 to 15 digits)",
    }),
};

// A new event can't start in the past. Dates and times are Indian time (IST),
// whatever time zone the browser is in.
function notInPast(data, ctx) {
  const today = todayIst();
  if (dateRegex.test(data.event_date) && data.event_date < today) {
    ctx.addIssue({ code: "custom", path: ["event_date"], message: "The event date can't be in the past" });
  }
  if (data.event_date === today && timeRegex.test(data.start_time) && data.start_time.slice(0, 5) <= nowTimeIst()) {
    ctx.addIssue({ code: "custom", path: ["start_time"], message: "This start time has already passed today" });
  }
}

// Rules that involve more than one field.
function crossChecks(data, ctx) {
  if (timeRegex.test(data.start_time) && timeRegex.test(data.end_time) && data.end_time <= data.start_time) {
    ctx.addIssue({ code: "custom", path: ["end_time"], message: "End time must be after the start time" });
  }
  if (data.mode === "offline" && data.venue.length < 3) {
    ctx.addIssue({ code: "custom", path: ["venue"], message: "Enter the venue or location" });
  }
  if (data.mode === "online" && !isHttpUrl(data.online_link)) {
    ctx.addIssue({ code: "custom", path: ["online_link"], message: "Enter the meeting link (starting with https://)" });
  }
}

const eventShape = z.object({ ...basicsShape, ...contactShape });

// Creating: everything, including "not in the past".
export const eventSchema = eventShape.superRefine(crossChecks).superRefine(notInPast);

// Editing: same rules, but an event that already happened can still be corrected
// (e.g. fixing a typo in the venue of last week's event).
export const eventUpdateSchema = eventShape.superRefine(crossChecks);

// Order the form shows fields in (used to toast and focus the first problem).
export const FIELD_ORDER = [
  "name", "category", "description", "banner", "logo", "event_date", "start_time", "end_time",
  "mode", "venue", "online_link", "organizer_name", "contact_email", "contact_phone",
];

// ---- Images (banner + logo) ----
export const BANNER_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const EVENT_LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

/** Returns an error message, or null when the file is fine. Both images are required. SVG is not allowed (can hold scripts). */
export function validateEventImage(file, kind) {
  const label = kind === "banner" ? "Banner" : "Logo";
  if (!file || typeof file === "string" || file.size === 0) return `Upload an event ${label.toLowerCase()}`;
  const max = kind === "banner" ? BANNER_MAX_BYTES : EVENT_LOGO_MAX_BYTES;
  if (!LOGO_TYPES.includes(file.type)) return `${label} must be a PNG, JPG or WebP image`;
  if (file.size > max) return `${label} must be ${max / 1024 / 1024} MB or smaller`;
  return null;
}
