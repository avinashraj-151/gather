-- =====================================================================
-- Gather: table privileges for the API roles
-- Newer Supabase projects don't grant table access to `anon` / `authenticated`
-- automatically. Without these, every query fails with
-- "permission denied for table ...". RLS policies (schema.sql) still decide
-- WHICH rows each role can see; these grants only allow the role to use the table.
-- Safe to run more than once.
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- Logged-in organizations
grant select, update                 on public.organizations     to authenticated;
grant select, insert, update, delete on public.events            to authenticated;
grant select, insert, update, delete on public.ticket_categories to authenticated;
grant select, insert, update, delete on public.form_fields       to authenticated;
grant select                         on public.registrations     to authenticated; -- inserts only via register_for_event()

-- Visitors (not logged in): read published event pages only (RLS filters to published)
grant select on public.events, public.ticket_categories, public.form_fields to anon;

-- Helper functions used inside RLS policies
grant execute on function public.is_admin()              to anon, authenticated;
grant execute on function public.is_active_org()         to anon, authenticated;
grant execute on function public.owns_event(uuid)        to anon, authenticated;
grant execute on function public.is_public_event(uuid)   to anon, authenticated;
grant execute on function public.event_seat_counts(uuid) to anon, authenticated;
grant execute on function public.register_for_event(text, uuid, text, text, text, jsonb) to anon, authenticated;
