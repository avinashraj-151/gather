// Server-side loader shared by the Participants page and the CSV export.
// Every query goes through RLS, so an organization only ever gets its own rows.

export async function loadParticipants(supabase, userId, eventId) {
  const { data: events } = await supabase
    .from("events")
    .select("id, name, slug, status, event_date, max_capacity")
    .eq("org_id", userId)
    .order("event_date", { ascending: false });

  const eventIds = (events ?? []).map((e) => e.id);
  const selected = eventId && eventIds.includes(eventId) ? eventId : null;
  const scope = selected ? [selected] : eventIds;
  if (!scope.length) return { events: events ?? [], selected, registrations: [], tickets: [], fields: [] };

  const [{ data: registrations }, { data: tickets }, { data: fields }] = await Promise.all([
    supabase
      .from("registrations")
      .select("id, reg_code, full_name, email, phone, answers, created_at, ticket_category_id, event_id")
      .in("event_id", scope)
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase.from("ticket_categories").select("id, event_id, name, quantity, position").in("event_id", scope).order("position"),
    supabase.from("form_fields").select("*").in("event_id", scope).order("position"),
  ]);

  return {
    events: events ?? [],
    selected,
    registrations: registrations ?? [],
    tickets: tickets ?? [],
    fields: fields ?? [],
  };
}
