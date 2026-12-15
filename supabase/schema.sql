-- =========================================================================
-- Mehsana Farm Carbon Survey — Supabase schema
-- Run once in the Supabase SQL editor (Dashboard → SQL Editor → New query).
--
-- Design
--   * Offline-first: each phone keeps a full working copy; the app pushes
--     changed records and pulls everyone else's changes when online.
--   * Records are identified by a permanent text `key`. Visible IDs
--     (MEH-LAN-004, SRV-R26-0038) are unique on the server; if two phones
--     created the same ID offline, the second one is renumbered with
--     next_display_id() and the phone updates itself.
--   * The full record is stored as JSON in `data`, exactly as the app keeps
--     it, so questionnaire changes need no database migration.
--   * `updated_at` (set by the phone) decides which copy is newer; an older
--     copy never overwrites a newer one. `synced_at` (set by the server
--     clock) drives incremental pulls, so phone clock errors cannot hide
--     changes from other phones.
--   * Roles: admin, researcher, surveyor — enforced by row-level security.
-- =========================================================================

-- ---------------------------------------------------------------- Profiles
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null,
  email       text,
  phone       text,
  role        text not null default 'surveyor' check (role in ('admin', 'researcher', 'surveyor')),
  active      boolean not null default false,   -- new accounts wait for an administrator
  created_at  timestamptz not null default now()
);

-- Role of the signed-in user (null when inactive or unknown). Kept in a
-- non-exposed `private` schema with SECURITY DEFINER so RLS policies can call
-- it without recursing into profiles' own policies or exposing an RPC endpoint.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = (select auth.uid()) and active
$$;

-- New accounts become surveyors; an administrator promotes them in the app.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Every new account starts inactive: it can sign in but sees no data until an
  -- administrator switches it on in User Management. This matters because the
  -- publishable key is public, so anyone could try to register.
  insert into public.profiles (id, name, email, active)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)), new.email, false)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- Records
create table if not exists public.farmers (
  key         text primary key,
  display_id  text not null unique,
  mobile      text,
  data        jsonb not null,
  created_by  uuid default auth.uid(),
  updated_at  timestamptz not null,
  synced_at   timestamptz not null default now(),
  deleted     boolean not null default false
);
create unique index if not exists farmers_mobile_unique on public.farmers (mobile) where not deleted and mobile is not null;
create index if not exists farmers_synced_idx on public.farmers (synced_at);

create table if not exists public.surveys (
  key          text primary key,
  display_id   text not null unique,
  farmer_key   text not null references public.farmers (key),
  season       text not null,
  status       text not null check (status in ('draft', 'submitted', 'correction')),
  surveyor_id  text,
  data         jsonb not null,
  updated_at   timestamptz not null,
  synced_at    timestamptz not null default now(),
  deleted      boolean not null default false
);
create index if not exists surveys_synced_idx on public.surveys (synced_at);
create index if not exists surveys_farmer_idx on public.surveys (farmer_key);
create index if not exists surveys_surveyor_idx on public.surveys (surveyor_id);

-- One row of project settings (seasons, factors, institution).
create table if not exists public.settings (
  id          integer primary key default 1 check (id = 1),
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  synced_at   timestamptz not null default now()
);

-- Keep the newer copy; stamp the server time on every accepted change.
create or replace function public.keep_newer() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;                       -- stale copy from a phone: ignore it
  end if;
  new.synced_at := now();
  return new;
end $$;

drop trigger if exists farmers_keep_newer on public.farmers;
create trigger farmers_keep_newer before insert or update on public.farmers for each row execute function public.keep_newer();
drop trigger if exists surveys_keep_newer on public.surveys;
create trigger surveys_keep_newer before insert or update on public.surveys for each row execute function public.keep_newer();
drop trigger if exists settings_keep_newer on public.settings;
create trigger settings_keep_newer before insert or update on public.settings for each row execute function public.keep_newer();

-- ---------------------------------------------------------------- Visible IDs
create table if not exists public.id_counters (
  prefix  text primary key,
  last    integer not null
);

-- Next free visible ID for a prefix, e.g. next_display_id('MEH-LAN-', 3) → 'MEH-LAN-005'.
-- Starts above the highest number already used by farmers or surveys.
create or replace function public.next_display_id(p_prefix text, p_width integer default 3)
returns text language plpgsql security definer set search_path = public as $$
declare used integer; n integer;
begin
  if (select auth.uid()) is null or private.my_role() is null then raise exception 'not allowed'; end if;
  select coalesce(max((regexp_match(display_id, '(\d+)$'))[1]::integer), 0) into used
  from (select display_id from public.farmers where display_id like p_prefix || '%'
        union all select display_id from public.surveys where display_id like p_prefix || '%') x;
  insert into public.id_counters (prefix, last) values (p_prefix, used + 1)
  on conflict (prefix) do update set last = greatest(public.id_counters.last, used) + 1
  returning last into n;
  return p_prefix || lpad(n::text, p_width, '0');
end $$;

-- ---------------------------------------------------------------- Row-level security
alter table public.profiles    enable row level security;
alter table public.farmers     enable row level security;
alter table public.surveys     enable row level security;
alter table public.settings    enable row level security;
alter table public.id_counters enable row level security;   -- only through next_display_id()

-- Profiles: the team sees each other; you edit your own name/phone;
-- administrators manage roles and activation.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using ((select private.my_role()) is not null or id = (select auth.uid()));
drop policy if exists profiles_update_self on public.profiles;
drop policy if exists profiles_admin on public.profiles;
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.my_role()) = 'admin' or id = (select auth.uid()))
  with check ((select private.my_role()) = 'admin' or (id = (select auth.uid()) and role = (select private.my_role()) and active));

-- Farmers: any active team member registers and corrects farmers;
-- only administrators delete.
drop policy if exists farmers_read on public.farmers;
create policy farmers_read on public.farmers for select to authenticated
  using ((select private.my_role()) is not null);
drop policy if exists farmers_insert on public.farmers;
create policy farmers_insert on public.farmers for insert to authenticated
  with check ((select private.my_role()) is not null and not deleted);
drop policy if exists farmers_update on public.farmers;
create policy farmers_update on public.farmers for update to authenticated
  using ((select private.my_role()) is not null)
  with check ((select private.my_role()) is not null and (not deleted or (select private.my_role()) = 'admin'));

-- Surveys: surveyors create and edit their own and may delete their own drafts;
-- researchers and administrators edit any (reviews, corrections);
-- administrators delete anything.
drop policy if exists surveys_read on public.surveys;
create policy surveys_read on public.surveys for select to authenticated
  using ((select private.my_role()) is not null);
drop policy if exists surveys_insert on public.surveys;
create policy surveys_insert on public.surveys for insert to authenticated
  with check ((select private.my_role()) is not null and (surveyor_id = (select auth.uid())::text or (select private.my_role()) in ('admin', 'researcher')));
drop policy if exists surveys_update on public.surveys;
create policy surveys_update on public.surveys for update to authenticated
  using (surveyor_id = (select auth.uid())::text or (select private.my_role()) in ('admin', 'researcher'))
  with check ((select private.my_role()) is not null and (not deleted or (select private.my_role()) = 'admin' or (surveyor_id = (select auth.uid())::text and status = 'draft')));

-- Settings: everyone reads; researchers and administrators change.
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to authenticated
  using ((select private.my_role()) is not null);
drop policy if exists settings_write on public.settings;
drop policy if exists settings_insert on public.settings;
create policy settings_insert on public.settings for insert to authenticated
  with check ((select private.my_role()) in ('admin', 'researcher'));
drop policy if exists settings_update on public.settings;
create policy settings_update on public.settings for update to authenticated
  using ((select private.my_role()) in ('admin', 'researcher'))
  with check ((select private.my_role()) in ('admin', 'researcher'));

-- ---------------------------------------------------------------- Table access for the Data API
-- Explicit grants, because newer Supabase projects do not always expose new tables
-- automatically. Row-level security above still decides which rows each user sees.
-- Records are never hard-deleted by the app (deleted = true), so no DELETE grant.
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.farmers, public.surveys, public.settings, public.id_counters from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.farmers, public.surveys, public.settings to authenticated;
revoke all on public.id_counters from authenticated;
revoke execute on function public.next_display_id(text, integer) from public, anon;
grant execute on function public.next_display_id(text, integer) to authenticated;
revoke execute on function private.my_role() from public, anon;
grant execute on function private.my_role() to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------- Photos (Storage)
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;

drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.my_role()) is not null);
drop policy if exists photos_insert on storage.objects;
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select private.my_role()) is not null);
drop policy if exists photos_update on storage.objects;
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (select private.my_role()) is not null);

-- ---------------------------------------------------------------- First administrator
-- 1. Authentication → Users → Add user (your email + password, tick "Auto Confirm User").
-- 2. Run:  update public.profiles set role = 'admin', active = true where email = 'you@your-institution.edu';
-- Further accounts: add them the same way. They start as inactive surveyors;
-- the administrator activates them and sets the role in the app (User Management).
-- Recommended: Authentication → Sign In / Providers → turn off "Allow new users to sign up",
-- so only accounts you create can exist.
