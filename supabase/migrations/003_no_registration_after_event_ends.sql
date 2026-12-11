-- =====================================================================
-- Gather migration 003: no registrations once an event has ended.
-- Event date/times are stored as Indian time (IST). The app already hides the
-- form after the end time; this trigger enforces the same rule in the database,
-- so even a direct API call can't register for a finished event.
-- Safe to run more than once.
-- =====================================================================

create or replace function public.guard_event_not_ended()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_ends_at timestamptz;
begin
  -- date + end time, read as Asia/Kolkata wall-clock time
  select (e.event_date + e.end_time) at time zone 'Asia/Kolkata'
    into v_ends_at
    from public.events e
   where e.id = new.event_id;

  if v_ends_at is not null and now() >= v_ends_at then
    raise exception 'This event has already ended.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists registrations_event_not_ended on public.registrations;
create trigger registrations_event_not_ended
  before insert on public.registrations
  for each row execute function public.guard_event_not_ended();
