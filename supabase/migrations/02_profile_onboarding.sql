alter table public.profiles
  add column handle text,
  add column full_name text,
  add column city text,
  add column state text,
  add column address text,
  add column is_public boolean not null default true,
  add column onboarding_completed boolean not null default false,
  add column metadata jsonb not null default '{}'::jsonb;

-- Existing accounts need a deterministic, unique handle before the column can
-- become required. New accounts receive a temporary value from the auth trigger
-- and choose their public handle during onboarding.
update public.profiles
set handle = lower(regexp_replace(display_name, '[^a-zA-Z0-9_]', '', 'g'))
  || '_' || substr(replace(id::text, '-', ''), 1, 6),
    full_name = display_name;

alter table public.profiles
  alter column handle set not null,
  add constraint profiles_handle_format
    check (handle = lower(handle) and handle ~ '^[a-z0-9_]{3,30}$'),
  add constraint profiles_handle_key unique (handle);

create index profiles_city_state_idx on public.profiles (city, state);
create index profiles_full_name_idx on public.profiles (full_name);
create index profiles_address_idx on public.profiles (address);
create index profiles_onboarding_completed_idx on public.profiles (onboarding_completed);
create index profiles_metadata_idx on public.profiles using gin (metadata);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.is_handle_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.profiles
    where handle = lower(trim(candidate))
      and id <> (select auth.uid())
  );
$$;

revoke all on function public.is_handle_available(text) from public;
grant execute on function public.is_handle_available(text) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
  generated_name text := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(new.email, 'new_user'), '@', 1)
  );
begin
  insert into public.profiles (id, role, display_name, full_name, handle, avatar_url)
  values (
    new.id,
    case
      when requested_role in ('artist', 'venue', 'booker', 'audience')
        then requested_role::public.user_role
      else 'audience'::public.user_role
    end,
    generated_name,
    generated_name,
    'user_' || substr(replace(new.id::text, '-', ''), 1, 12),
    new.raw_user_meta_data ->> 'avatar_url'
  );

  return new;
end;
$$;
