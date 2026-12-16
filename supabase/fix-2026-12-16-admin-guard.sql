-- =========================================================================
-- Security fix 2026-12-16 — run once in Supabase → SQL Editor → New query.
-- The admin-only functions checked "my_role() <> 'admin'". For a signed-in
-- account with no active role (for example a self-registered, inactive
-- account) my_role() is NULL, NULL <> 'admin' is NULL, and plpgsql treats
-- that as false — so the check did not refuse it. The check now treats a
-- missing role as "not admin". Safe to run more than once.
-- =========================================================================

create or replace function public.admin_create_user(
  p_email text,
  p_password text,
  p_name text,
  p_phone text default null,
  p_role text default 'surveyor',
  p_active boolean default true
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name  text := trim(coalesce(p_name, ''));
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_role  text := trim(coalesce(p_role, 'surveyor'));
  v_uid   uuid;
  v_now   timestamptz := now();
  v_prof  public.profiles%rowtype;
begin
  if (select auth.uid()) is null or coalesce(private.my_role(), '') <> 'admin' then
    raise exception 'Administrator access required';
  end if;
  if v_name = '' then
    raise exception 'Name is required';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Valid email or user ID is required';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Password must be at least 6 characters';
  end if;
  if v_role not in ('surveyor', 'researcher', 'admin') then
    raise exception 'Invalid role';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email and deleted_at is null) then
    raise exception 'An account with this email or user ID already exists';
  end if;

  v_uid := gen_random_uuid();

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, confirmation_token, recovery_token,
    email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000'::uuid,
    v_uid,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    v_now,
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', v_name),
    v_now,
    v_now,
    false,
    false
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(),
    v_uid,
    v_uid::text,
    jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email',
    v_now,
    v_now,
    v_now
  );

  insert into public.profiles (id, name, email, phone, role, active)
  values (v_uid, v_name, v_email, v_phone, v_role, coalesce(p_active, true))
  on conflict (id) do update
    set name = excluded.name,
        email = excluded.email,
        phone = excluded.phone,
        role = excluded.role,
        active = excluded.active
  returning * into v_prof;

  return to_jsonb(v_prof);
end $$;

create or replace function public.admin_reset_password(
  p_user_id uuid,
  p_password text
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if (select auth.uid()) is null or coalesce(private.my_role(), '') <> 'admin' then
    raise exception 'Administrator access required';
  end if;
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Password must be at least 6 characters';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user_id;

  if not found then
    raise exception 'User not found';
  end if;
end $$;

revoke execute on function public.admin_create_user(text, text, text, text, text, boolean) from public, anon;
grant execute on function public.admin_create_user(text, text, text, text, text, boolean) to authenticated;
revoke execute on function public.admin_reset_password(uuid, text) from public, anon;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;
