-- Some development accounts may predate the auth trigger and therefore have
-- no profiles row. Backfill them once and expose a self-repair function for
-- clients that encounter the same legacy state later.
insert into public.profiles (
  id,
  role,
  display_name,
  full_name,
  handle,
  avatar_url
)
select
  users.id,
  case
    when users.raw_user_meta_data ->> 'role' in ('artist', 'venue', 'booker', 'audience')
      then (users.raw_user_meta_data ->> 'role')::public.user_role
    else 'audience'::public.user_role
  end,
  coalesce(
    nullif(trim(users.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(users.email, 'new_user'), '@', 1)
  ),
  coalesce(
    nullif(trim(users.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(users.email, 'new_user'), '@', 1)
  ),
  'user_' || substr(replace(users.id::text, '-', ''), 1, 12),
  users.raw_user_meta_data ->> 'avatar_url'
from auth.users as users
where not exists (
  select 1 from public.profiles where profiles.id = users.id
);

create or replace function public.ensure_current_user_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.profiles (
    id,
    role,
    display_name,
    full_name,
    handle,
    avatar_url
  )
  select
    users.id,
    case
      when users.raw_user_meta_data ->> 'role' in ('artist', 'venue', 'booker', 'audience')
        then (users.raw_user_meta_data ->> 'role')::public.user_role
      else 'audience'::public.user_role
    end,
    coalesce(
      nullif(trim(users.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(users.email, 'new_user'), '@', 1)
    ),
    coalesce(
      nullif(trim(users.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(users.email, 'new_user'), '@', 1)
    ),
    'user_' || substr(replace(users.id::text, '-', ''), 1, 12),
    users.raw_user_meta_data ->> 'avatar_url'
  from auth.users as users
  where users.id = current_user_id
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.ensure_current_user_profile() from public;
grant execute on function public.ensure_current_user_profile() to authenticated;
