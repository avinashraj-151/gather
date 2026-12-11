-- =====================================================================
-- 002: custom validation rules + file upload fields
-- Run once in the Supabase SQL editor (after schema.sql and grants.sql).
-- Safe to run twice.
-- =====================================================================

-- 1. New field type: file upload ---------------------------------------
alter type public.field_type add value if not exists 'file';

-- 2. Per-field validation rules ----------------------------------------
-- Examples:
--   short/long text: {"minLength": 10, "maxLength": 200}
--   number:          {"min": 16, "max": 60}
--   file:            {"fileTypes": ["image", "pdf"], "maxSizeMb": 5}
alter table public.form_fields
  add column if not exists rules jsonb not null default '{}'::jsonb;

-- 3. Private bucket for attendee uploads -------------------------------
-- Private: files are NOT public. Only the organization that owns the event
-- can read them. 10 MB hard cap and allowed types are enforced by Storage itself.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'registration-files', 'registration-files', false, 10485760,
  array[
    'image/png', 'image/jpeg', 'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files live under "<event_id>/<random>-<name>".
-- Upload allowed (also for visitors who aren't logged in) only into the folder
-- of a published event that actually has a file field.
create or replace function public.event_accepts_uploads(p_folder text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.events e
    join public.organizations o on o.id = e.org_id
    where e.id::text = p_folder
      and e.status = 'published' and not e.is_taken_down and o.is_active
      and exists (select 1 from public.form_fields f where f.event_id = e.id and f.type::text = 'file')
  );
$$;

-- Read allowed only for the organization that owns the event (or a platform admin).
create or replace function public.owns_event_folder(p_folder text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.id::text = p_folder and e.org_id = auth.uid())
      or public.is_admin();
$$;

grant execute on function public.event_accepts_uploads(text) to anon, authenticated;
grant execute on function public.owns_event_folder(text) to authenticated;

drop policy if exists "visitors upload registration files" on storage.objects;
create policy "visitors upload registration files" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'registration-files'
    and public.event_accepts_uploads((storage.foldername(name))[1])
  );

drop policy if exists "organizers read registration files" on storage.objects;
create policy "organizers read registration files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'registration-files'
    and public.owns_event_folder((storage.foldername(name))[1])
  );

-- 4. register_for_event: also enforce the rules on the server ----------
-- Same as before, plus step 5b. The browser checks the same rules first
-- (src/lib/form-builder.js → validateAnswer); this is the last line of defence.
create or replace function public.register_for_event(
  p_slug               text,
  p_ticket_category_id uuid,
  p_full_name          text,
  p_email              text,
  p_phone              text,
  p_answers            jsonb
)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_event    public.events%rowtype;
  v_ticket   public.ticket_categories%rowtype;
  v_field    public.form_fields%rowtype;
  v_value    jsonb;
  v_text     text;
  v_num      numeric;
  v_code     text;
  v_event_count  integer;
  v_ticket_count integer;
begin
  select e.* into v_event
  from public.events e
  join public.organizations o on o.id = e.org_id
  where e.slug = p_slug and e.status = 'published'
    and not e.is_taken_down and o.is_active
  for update of e;

  if not found then
    raise exception 'Registrations are not open for this event' using errcode = 'P0001';
  end if;

  if v_event.reg_start is not null and now() < v_event.reg_start then
    raise exception 'Registrations have not started yet' using errcode = 'P0001';
  end if;
  if v_event.reg_end is not null and now() > v_event.reg_end then
    raise exception 'Registrations have closed' using errcode = 'P0001';
  end if;

  select * into v_ticket from public.ticket_categories
  where id = p_ticket_category_id and event_id = v_event.id;
  if not found then
    raise exception 'Invalid ticket category' using errcode = 'P0001';
  end if;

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

  if coalesce(trim(p_full_name), '') = '' then
    raise exception 'Full name is required' using errcode = 'P0001';
  end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address' using errcode = 'P0001';
  end if;

  for v_field in select * from public.form_fields where event_id = v_event.id loop
    v_value := p_answers -> v_field.id::text;

    -- 5a. Required
    if v_value is null or v_value = 'null'::jsonb
       or v_value = '""'::jsonb or v_value = '[]'::jsonb then
      if v_field.required then
        raise exception '% is required', v_field.label using errcode = 'P0001';
      end if;
      continue;
    end if;

    -- 5b. Custom rules
    if v_field.type::text in ('short_text', 'long_text') and jsonb_typeof(v_value) = 'string' then
      v_text := trim(v_value #>> '{}');
      if (v_field.rules ? 'minLength') and char_length(v_text) < (v_field.rules ->> 'minLength')::int then
        raise exception '% needs at least % characters', v_field.label, v_field.rules ->> 'minLength' using errcode = 'P0001';
      end if;
      if (v_field.rules ? 'maxLength') and char_length(v_text) > (v_field.rules ->> 'maxLength')::int then
        raise exception '% can be at most % characters', v_field.label, v_field.rules ->> 'maxLength' using errcode = 'P0001';
      end if;

    elsif v_field.type::text = 'number' then
      begin
        v_num := (v_value #>> '{}')::numeric;
      exception when others then
        raise exception '% must be a number', v_field.label using errcode = 'P0001';
      end;
      if (v_field.rules ? 'min') and v_num < (v_field.rules ->> 'min')::numeric then
        raise exception '% must be at least %', v_field.label, v_field.rules ->> 'min' using errcode = 'P0001';
      end if;
      if (v_field.rules ? 'max') and v_num > (v_field.rules ->> 'max')::numeric then
        raise exception '% must be at most %', v_field.label, v_field.rules ->> 'max' using errcode = 'P0001';
      end if;

    elsif v_field.type::text = 'file' then
      -- The answer is the storage path. It must point inside this event's folder,
      -- so nobody can attach another event's file to their registration.
      if jsonb_typeof(v_value) <> 'string'
         or (v_value #>> '{}') not like v_event.id::text || '/%' then
        raise exception 'Invalid file for %', v_field.label using errcode = 'P0001';
      end if;
    end if;
  end loop;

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

revoke execute on function public.register_for_event(text, uuid, text, text, text, jsonb) from public;
grant  execute on function public.register_for_event(text, uuid, text, text, text, jsonb) to anon, authenticated;
