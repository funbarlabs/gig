-- Keep private profile columns behind the existing owner-only SELECT policy.
create table public.profile_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index profile_follows_following_idx on public.profile_follows(following_id);
alter table public.profile_follows enable row level security;
revoke all on public.profile_follows from anon, authenticated;
grant select, insert, delete on public.profile_follows to authenticated;

create policy "Users can read their follows" on public.profile_follows
  for select to authenticated using (follower_id = (select auth.uid()));
create policy "Users can remove their follows" on public.profile_follows
  for delete to authenticated using (follower_id = (select auth.uid()));

create function public.get_public_profile(profile_id uuid)
returns table (
  id uuid, handle text, display_name text, avatar_url text,
  bio text, role public.user_role, is_following boolean,
  follower_count bigint, following_count bigint
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.handle, p.display_name, p.avatar_url, p.bio, p.role,
    exists (select 1 from public.profile_follows f
      where f.follower_id = (select auth.uid()) and f.following_id = p.id),
    (select count(*) from public.profile_follows f where f.following_id = p.id),
    (select count(*) from public.profile_follows f where f.follower_id = p.id)
  from public.profiles p
  where (select auth.uid()) is not null and p.id = profile_id
    and p.is_public and p.onboarding_completed
    and p.role in ('artist', 'venue', 'booker');
$$;

revoke all on function public.get_public_profile(uuid) from public, anon;
grant execute on function public.get_public_profile(uuid) to authenticated;

create policy "Users can follow public profiles" on public.profile_follows
  for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and following_id <> (select auth.uid())
    and exists (select 1 from public.get_public_profile(following_id))
  );
