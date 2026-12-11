const STATUS_BADGE = {
  published: { label: "Published", className: "bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-600/15" },
  draft: { label: "Draft", className: "bg-amber-500/12 text-amber-800 ring-1 ring-amber-600/15" },
  closed: { label: "Closed", className: "bg-muted text-muted-foreground ring-1 ring-foreground/[0.06]" },
  cancelled: { label: "Cancelled", className: "bg-destructive/10 text-destructive ring-1 ring-destructive/15" },
  ended: { label: "Ended", className: "bg-muted text-muted-foreground ring-1 ring-foreground/[0.06]" },
};

// `ended`: the event's end time has passed. A published or closed event then shows "Ended".
export function StatusBadge({ status, ended = false }) {
  const key = ended && (status === "published" || status === "closed") ? "ended" : status;
  const badge = STATUS_BADGE[key] ?? STATUS_BADGE.draft;
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>{badge.label}</span>;
}
