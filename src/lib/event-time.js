// Event dates and times are stored as Indian wall-clock values, e.g.
// event_date "2026-12-11", start_time "02:40:00", end_time "04:00:00" (IST).
// These helpers turn them into real moments, so every page agrees on whether
// an event is still upcoming, happening right now, or already over.

// "2026-12-11" + "16:00" (IST) -> milliseconds since 1970 (a real point in time)
export function istMoment(date, time) {
  return new Date(`${date}T${String(time || "00:00").slice(0, 5)}:00+05:30`).getTime();
}

// Today's date in India as "YYYY-MM-DD" (not UTC: before 5:30 AM IST, UTC is still yesterday).
export function todayIst(now = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

// Current time in India as "HH:MM".
export function nowTimeIst(now = Date.now()) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
}

// "upcoming" before it starts, "live" while it runs, "ended" once the end time has passed.
// (End time is always after start time on the same day; the event form enforces that.)
export function eventPhase(event, now = Date.now()) {
  if (!event?.event_date) return "upcoming";
  if (now >= istMoment(event.event_date, event.end_time || "23:59")) return "ended";
  if (now >= istMoment(event.event_date, event.start_time || "00:00")) return "live";
  return "upcoming";
}
