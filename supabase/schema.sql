-- =====================================================================
-- Gather: database schema
-- Run this whole file once in Supabase -> SQL Editor -> New query.
--
-- Security model (the brief says access control must be on the server):
--   * Every table has Row Level Security (RLS) turned on.
--   * An organization's id IS its auth user id, so "my rows" means
--     org_id = auth.uid(). Postgres checks this on every query, whatever
--     the frontend sends.
--   * Visitors (anon) can only READ published events. They can never
--     insert into registrations directly; they must call
--     register_for_event(), which checks dates, seats and required fields
--     while holding a row lock.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type public.event_status as enum ('draft', 'published', 'closed', 'cancelled');
create type public.event_mode   as enum ('offline', 'online');
create type public.field_type   as enum (
  'short_text', 'long_text', 'email', 'phone', 'number',
  'dropdown', 'radio', 'checkbox', 'date'
);

-- ---------- Tables ---------------------------------------------------

-- One row per organization. id = auth.users.id (created by a trigger on signup).
create table public.organizations (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 4 and 120),
  email       text not null,
  phone       text not null,
  logo_url    text,
  description text,
  is_active   boolean not null default true,      -- admin can deactivate
  created_at  timestamptz not null default now()
);

-- Platform admins (bonus module). Add a row by hand for the admin user.
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.events (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations (id) on delete cascade,
  slug           text not null unique
                 check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),  -- e.g. techfest-2027
  name           text not null check (char_length(name) between 3 and 150),
  description    text,
  category       text,
  event_date     date not null,
  start_time     time not null,
  end_time       time not null,
  mode           public.event_mode not null default 'offline',
  venue          text,
  online_link    text,
  organizer_name text,
  contact_email  text,
  contact_phone  text,
  banner_url     text,
  logo_url       text,
  status         public.event_status not null default 'draft',
  max_capacity   integer check (max_capacity > 0),          -- null = no event-wide cap
  reg_start      timestamptz,
  reg_end        timestamptz,
  -- Landing page builder output: { template, theme: {primary, font}, sections: [...] }
  -- Stored as JSON because sections are flexible and always loaded with the event.
  page_config    jsonb not null default '{}'::jsonb,
  is_taken_down  boolean not null default false,             -- admin moderation
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (reg_start is null or reg_end is null or reg_end > reg_start)
);
create index events_org_id_idx on public.events (org_id);

create table public.ticket_categories (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  description text,
  quantity    integer not null check (quantity > 0),
  position    integer not null default 0
);
create index ticket_categories_event_id_idx on public.ticket_categories (event_id);

create table public.form_fields (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 100),
  type        public.field_type not null,
  required    boolean not null default false,
  options     jsonb not null default '[]'::jsonb,   -- ["CSE","ECE"] for dropdown/radio/checkbox
  placeholder text,
  position    integer not null default 0
);
create index form_fields_event_id_idx on public.form_fields (event_id);

create table public.registrations (
  id                 uuid primary key default gen_random_uuid(),
  reg_code           text not null unique,            -- shown to the participant, e.g. GTH-7F3A9C21
  event_id           uuid not null references public.events (id) on delete cascade,
  ticket_category_id uuid not null references public.ticket_categories (id) on delete restrict,
  -- name/email/phone are real columns (not only inside answers) so search and CSV are easy
  full_name          text not null,
  email              text not null,
  phone              text,
  answers            jsonb not null default '{}'::jsonb,  -- { "<form_field_id>": value }
  created_at         timestamptz not null default now(),
  unique (event_id, email)                             -- assumption: one registration per email per event
);
create index registrations_event_created_idx on public.registrations (event_id, created_at desc);
create index registrations_ticket_idx on public.registrations (ticket_category_id);

-- ---------- Helper functions -----------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

-- True when the logged-in user is an ACTIVE organization.
create or replace function public.is_active_org()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organizations where id = auth.uid() and is_active);
$$;

-- True when the logged-in org owns this event.
create or replace function public.owns_event(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = p_event_id and org_id = auth.uid());
$$;

-- True when anyone (including visitors) may see this event.
create or replace function public.is_public_event(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    join public.organizations o on o.id = e.org_id
    where e.id = p_event_id
      and e.status in ('published', 'closed')
      and not e.is_taken_down
      and o.is_active
  );
$$;

-- Keep events.updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

-- Only an admin may flip the moderation columns (is_active, is_taken_down).
-- RLS decides WHICH rows you can update; these triggers guard WHICH columns.
create or replace function public.guard_org_is_active()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_active is distinct from old.is_active and not public.is_admin() then
    raise exception 'Only a platform admin can activate or deactivate an organization';
  end if;
  return new;
end $$;
create trigger organizations_guard before update on public.organizations
  for each row execute function public.guard_org_is_active();

create or replace function public.guard_event_taken_down()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_taken_down is distinct from old.is_taken_down and not public.is_admin() then
    raise exception 'Only a platform admin can take down an event';
  end if;
  return new;
end $$;
create trigger events_guard before update on public.events
  for each row execute function public.guard_event_taken_down();

-- Create the organizations row when someone signs up.
-- The signup form passes name/phone/description in options.data (user metadata).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.organizations (id, name, email, phone, description)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', 'Untitled organization'),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    new.raw_user_meta_data ->> 'description'
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ---------------------------------------
alter table public.organizations     enable row level security;
alter table public.platform_admins   enable row level security;
alter table public.events            enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.form_fields       enable row level security;
alter table public.registrations     enable row level security;
-- platform_admins has no policies: nobody can read or edit it through the API.

-- organizations
create policy "org reads own row" on public.organizations
  for select using (id = auth.uid() or public.is_admin());
create policy "org updates own row" on public.organizations
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "admin updates any org" on public.organizations
  for update using (public.is_admin());

-- events
create policy "public reads published events" on public.events
  for select using (public.is_public_event(id));
create policy "org reads own events" on public.events
  for select using (org_id = auth.uid() or public.is_admin());
create policy "org creates own events" on public.events
  for insert with check (org_id = auth.uid() and public.is_active_org());
create policy "org updates own events" on public.events
  for update using (org_id = auth.uid() and public.is_active_org())
  with check (org_id = auth.uid());
create policy "org deletes own events" on public.events
  for delete using (org_id = auth.uid());
create policy "admin moderates events" on public.events
  for update using (public.is_admin());

-- ticket_categories
create policy "public reads tickets of public events" on public.ticket_categories
  for select using (public.is_public_event(event_id));
create policy "org manages own tickets" on public.ticket_categories
  for all using (public.owns_event(event_id))
  with check (public.owns_event(event_id) and public.is_active_org());

-- form_fields
create policy "public reads fields of public events" on public.form_fields
  for select using (public.is_public_event(event_id));
create policy "org manages own fields" on public.form_fields
  for all using (public.owns_event(event_id))
  with check (public.owns_event(event_id) and public.is_active_org());

-- registrations: orgs can only READ their own. No insert policy at all,
-- so the only way in is register_for_event() below.
create policy "org reads own registrations" on public.registrations
  for select using (public.owns_event(event_id) or public.is_admin());

-- ---------- Public seat counts ---------------------------------------
-- Visitors can't read registrations, so the public page asks this instead.
create or replace function public.event_seat_counts(p_event_id uuid)
returns table (ticket_category_id uuid, quantity integer, registered bigint)
language sql stable security definer set search_path = '' as $$
  select t.id, t.quantity, count(r.id)
  from public.ticket_categories t
  left join public.registrations r on r.ticket_category_id = t.id
  where t.event_id = p_event_id
    and (public.is_public_event(p_event_id) or public.owns_event(p_event_id))
  group by t.id, t.quantity;
$$;

-- ---------- Registration (the only way to insert a registration) ----
create or replace function public.register_for_event(
  p_slug               text,
  p_ticket_category_id uuid,
  p_full_name          text,
  p_email              text,
  p_phone              text,
  p_answers            jsonb
)
returns text   -- the new reg_code
language plpgsql security definer set search_path = '' as $$
declare
  v_event    public.events%rowtype;
  v_ticket   public.ticket_categories%rowtype;
  v_field    public.form_fields%rowtype;
  v_value    jsonb;
  v_code     text;
  v_event_count  integer;
  v_ticket_count integer;
begin
  -- 1. Lock the event row. Two people trying to take the last seat at the
  --    same moment now run one after the other instead of both succeeding.
  select e.* into v_event
  from public.events e
  join public.organizations o on o.id = e.org_id
  where e.slug = p_slug and e.status = 'published'
    and not e.is_taken_down and o.is_active
  for update of e;

  if not found then
    raise exception 'Registrations are not open for this event' using errcode = 'P0001';
  end if;

  -- 2. Registration window
  if v_event.reg_start is not null and now() < v_event.reg_start then
    raise exception 'Registrations have not started yet' using errcode = 'P0001';
  end if;
  if v_event.reg_end is not null and now() > v_event.reg_end then
    raise exception 'Registrations have closed' using errcode = 'P0001';
  end if;

  -- 3. Ticket must belong to this event
  select * into v_ticket from public.ticket_categories
  where id = p_ticket_category_id and event_id = v_event.id;
  if not found then
    raise exception 'Invalid ticket category' using errcode = 'P0001';
  end if;

  -- 4. Seats: per ticket category and for the whole event
  select count(*) into v_ticket_count from public.registrations
  where ticket_category_id = v_ticket.id;
  if v_ticket_count >= v_ticket.quantity then
    raise exception '% is sold out', v_ticket.name using errcode = 'P0001';
  end if;

  select count(*) into v_event_count from public.registrations
  where event_id = v_event.id;
  if v_event.max_capacity is not null and v_event_count >= v_event.max_capacity then
    raise exception 'This event is full' using errcode = 'P0001';
  end if;

  -- 5. Basic field checks (the Next.js API route does full Zod validation first;
  --    this is the last line of defence if someone calls the RPC directly)
  if coalesce(trim(p_full_name), '') = '' then
    raise exception 'Full name is required' using errcode = 'P0001';
  end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address' using errcode = 'P0001';
  end if;

  for v_field in select * from public.form_fields where event_id = v_event.id and required loop
    v_value := p_answers -> v_field.id::text;
    if v_value is null or v_value = 'null'::jsonb
       or v_value = '""'::jsonb or v_value = '[]'::jsonb then
      raise exception '% is required', v_field.label using errcode = 'P0001';
    end if;
  end loop;

  -- 6. Insert with a short, readable code
  v_code := 'GTH-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));

  insert into public.registrations
    (reg_code, event_id, ticket_category_id, full_name, email, phone, answers)
  values
    (v_code, v_event.id, v_ticket.id, trim(p_full_name), lower(trim(p_email)),
     nullif(trim(p_phone), ''), coalesce(p_answers, '{}'::jsonb));

  return v_code;
exception
  when unique_violation then
    raise exception 'This email is already registered for this event' using errcode = 'P0001';
end $$;

-- Only expose the functions the app actually calls.
revoke execute on function public.register_for_event(text, uuid, text, text, text, jsonb) from public;
grant  execute on function public.register_for_event(text, uuid, text, text, text, jsonb) to anon, authenticated;
grant  execute on function public.event_seat_counts(uuid) to anon, authenticated;

-- ---------- Storage (logos, banners, page images) --------------------
-- Public bucket: anyone can VIEW images; only the owner can upload/replace.
-- Files go in a folder named after the user id: <auth.uid()>/banner-123.png
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy "owner uploads media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner updates media" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner deletes media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
