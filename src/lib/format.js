// "2027-03-14" -> "14 Mar 2027" (built from the parts so the timezone can't shift the day)
export function formatEventDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return "—";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
}

// "18:30:00" or "18:30" -> "6:30 PM"
export function formatEventTime(value) {
  const match = /^(\d{2}):(\d{2})/.exec(value ?? "");
  if (!match) return "—";
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
}
