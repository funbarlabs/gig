-- Expose only discovery fields, without broadening SELECT access to profiles
-- (which also contains private names, addresses, and metadata).
create function public.search_profiles(
  search_query text,
  result_limit integer default 20,
  result_offset integer default 0
)
returns table (
  id uuid,
  handle text,
  display_name text,
  avatar_url text,
  role public.user_role
)
language sql
stable
security definer
set search_path = ''
as $$
  with query as (
    select lower(trim(regexp_replace(trim(search_query), '^@', ''))) as term
  )
  select p.id, p.handle, p.display_name, p.avatar_url, p.role
  from public.profiles p
  cross join query q
  where (select auth.uid()) is not null
    and q.term <> ''
    and p.onboarding_completed
    and p.is_public
    and p.role in ('artist', 'venue', 'booker')
    -- strpos treats punctuation and SQL wildcard characters as literal text.
    and (strpos(p.handle, q.term) > 0 or strpos(lower(p.display_name), q.term) > 0)
  order by
    case
      when p.handle = q.term then 0
      when lower(p.display_name) = q.term then 1
      when strpos(p.handle, q.term) = 1 then 2
      when strpos(lower(p.display_name), q.term) = 1 then 3
      else 4
    end,
    p.handle,
    p.id
  limit least(greatest(coalesce(result_limit, 20), 1), 50)
  offset greatest(coalesce(result_offset, 0), 0);
$$;

revoke all on function public.search_profiles(text, integer, integer) from public, anon;
grant execute on function public.search_profiles(text, integer, integer) to authenticated;
