-- Dated availability windows. Unpublished availability permits a proposal;
-- published available windows constrain proposals, with unavailable windows winning.
create table public.booking_availability (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  available boolean not null,
  check (isfinite(starts_at) and isfinite(ends_at) and ends_at > starts_at)
);
create index booking_availability_profile_idx on public.booking_availability(profile_id, starts_at);
alter table public.booking_availability enable row level security;
revoke all on public.booking_availability from anon, authenticated;
grant select, insert, update, delete on public.booking_availability to authenticated;
create policy "Owners manage availability" on public.booking_availability
  for all to authenticated using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()) and exists (
    select 1 from public.profiles where id = (select auth.uid()) and role in ('artist', 'venue')
  ));

create table public.gig_requests (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id),
  artist_id uuid not null references public.profiles(id),
  venue_id uuid not null references public.profiles(id),
  booker_id uuid references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  time_zone text not null,
  sound_gear text not null check (sound_gear in ('artist', 'venue')),
  sound_engineer text not null check (sound_engineer in ('artist', 'venue')),
  payment_cents integer not null check (payment_cents >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  perks text not null,
  cancellation_policy text not null,
  signer_name text not null,
  agreement_version text not null default 'placeholder-v1',
  signed_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted', 'accepted', 'declined', 'cancelled')),
  request_key text not null,
  created_at timestamptz not null default now(),
  unique (created_by, request_key),
  check (artist_id <> venue_id),
  check (isfinite(starts_at) and isfinite(ends_at) and ends_at > starts_at and ends_at <= starts_at + interval '24 hours')
);
create index gig_requests_artist_idx on public.gig_requests(artist_id, starts_at);
create index gig_requests_venue_idx on public.gig_requests(venue_id, starts_at);
alter table public.gig_requests enable row level security;
revoke all on public.gig_requests from anon, authenticated;
grant select on public.gig_requests to authenticated;
create policy "Participants read GiG requests" on public.gig_requests
  for select to authenticated using ((select auth.uid()) in (created_by, artist_id, venue_id, booker_id));

create table public.gig_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null references public.gig_requests(id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (recipient_id, request_id)
);
create index gig_notifications_recipient_idx on public.gig_notifications(recipient_id, created_at desc);
alter table public.gig_notifications enable row level security;
revoke all on public.gig_notifications from anon, authenticated;
grant select on public.gig_notifications to authenticated;
create policy "Recipients read notifications" on public.gig_notifications
  for select to authenticated using (recipient_id = (select auth.uid()));

create function public.booking_candidates(candidate_role text, search_query text default '', result_offset integer default 0)
returns table (id uuid, handle text, display_name text, avatar_url text, role public.user_role, previous_partner boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.handle, p.display_name, p.avatar_url, p.role, recent.last_request is not null
  from public.profiles p
  left join lateral (
    select max(g.created_at) as last_request from public.gig_requests g
    where (select auth.uid()) in (g.created_by, g.artist_id, g.venue_id, g.booker_id)
      and p.id in (g.artist_id, g.venue_id) and g.status in ('submitted', 'accepted')
  ) recent on true
  where (select auth.uid()) is not null and p.id <> (select auth.uid())
    and candidate_role in ('artist', 'venue') and p.role::text = candidate_role
    and p.is_public and p.onboarding_completed
    and (trim(search_query) = '' or strpos(lower(p.display_name), lower(trim(search_query))) > 0
      or strpos(p.handle, lower(trim(regexp_replace(trim(search_query), '^@', '')))) > 0)
  order by recent.last_request desc nulls last, p.display_name, p.id
  limit 30 offset greatest(coalesce(result_offset, 0), 0);
$$;

create function public.get_booking_availability(artist uuid, venue uuid)
returns table (profile_id uuid, starts_at timestamptz, ends_at timestamptz, available boolean)
language sql stable security definer set search_path = '' as $$
  select a.profile_id, a.starts_at, a.ends_at, a.available
  from public.booking_availability a
  where (select auth.uid()) is not null and a.profile_id in (artist, venue) and a.ends_at > now()
    and exists (select 1 from public.profiles p where p.id = a.profile_id
      and (p.id = (select auth.uid()) or (p.is_public and p.onboarding_completed)))
  union all
  select ids.profile_id, g.starts_at, g.ends_at, false
  from public.gig_requests g
  cross join lateral (values (g.artist_id), (g.venue_id)) ids(profile_id)
  where (select auth.uid()) is not null and g.status = 'accepted' and g.ends_at > now()
    and ids.profile_id in (artist, venue)
    and exists (select 1 from public.profiles p where p.id = ids.profile_id
      and (p.id = (select auth.uid()) or (p.is_public and p.onboarding_completed)));
$$;

create function public.submit_gig_request(payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  actor_role public.user_role;
  artist uuid := (payload->>'artist_id')::uuid;
  venue uuid := (payload->>'venue_id')::uuid;
  start_time timestamptz := (payload->>'starts_at')::timestamptz;
  end_time timestamptz := (payload->>'ends_at')::timestamptz;
  result uuid;
  participant uuid;
  artist_name text;
  venue_name text;
begin
  select role into actor_role from public.profiles where id = actor;
  if actor is null or actor_role is null or actor_role not in ('artist', 'venue', 'booker', 'staff') then
    raise exception 'Your account cannot book a GiG.';
  end if;
  if nullif(trim(payload->>'request_key'), '') is null or length(payload->>'request_key') > 200 then
    raise exception 'A request key is required.';
  end if;
  -- Serialize retries of one submission, including simultaneous network retries.
  perform pg_advisory_xact_lock(hashtextextended(actor::text || (payload->>'request_key'), 0));
  select id into result from public.gig_requests where created_by = actor and request_key = payload->>'request_key';
  if result is not null then return result; end if;
  if (actor_role = 'artist' and artist is distinct from actor)
    or (actor_role = 'venue' and venue is distinct from actor) then
    raise exception 'You must book as your own profile.';
  end if;
  select display_name into artist_name from public.profiles where id = artist and role = 'artist'
    and (id = actor or (is_public and onboarding_completed));
  select display_name into venue_name from public.profiles where id = venue and role = 'venue'
    and (id = actor or (is_public and onboarding_completed));
  if artist_name is null or venue_name is null then raise exception 'Choose an available Artist and Venue.'; end if;
  if start_time is null or end_time is null or not isfinite(start_time) or not isfinite(end_time)
    or start_time <= now() or start_time > now() + interval '1 year'
    or end_time <= start_time or end_time > start_time + interval '24 hours' then
    raise exception 'Choose a future show within the next year, lasting up to 24 hours.';
  end if;
  if not exists (select 1 from pg_timezone_names where name = payload->>'time_zone') then
    raise exception 'Choose a valid time zone.';
  end if;
  foreach participant in array array[artist, venue] loop
    if exists (select 1 from public.booking_availability a where a.profile_id = participant
        and not a.available and a.starts_at < end_time and a.ends_at > start_time)
      or (exists (select 1 from public.booking_availability a where a.profile_id = participant and a.available and a.ends_at > now())
        and not exists (select 1 from public.booking_availability a where a.profile_id = participant and a.available
          and a.starts_at <= start_time and a.ends_at >= end_time))
      or exists (select 1 from public.gig_requests g where participant in (g.artist_id, g.venue_id)
        and g.status = 'accepted' and g.starts_at < end_time and g.ends_at > start_time) then
      raise exception 'This time is no longer available. Choose another time.';
    end if;
  end loop;
  if (payload->>'details_confirmed')::boolean is distinct from true
    or (payload->>'terms_accepted')::boolean is distinct from true
    or nullif(trim(payload->>'signer_name'), '') is null
    or length(payload->>'signer_name') > 200
    or nullif(trim(payload->>'perks'), '') is null
    or length(payload->>'perks') > 2000
    or nullif(trim(payload->>'cancellation_policy'), '') is null
    or length(payload->>'cancellation_policy') > 4000
    or coalesce(payload->>'sound_gear', '') not in ('artist', 'venue')
    or coalesce(payload->>'sound_engineer', '') not in ('artist', 'venue')
    or coalesce(payload->>'payment_cents', '') !~ '^[0-9]{1,9}$' then
    raise exception 'Complete the details, disclosures, and agreement.';
  end if;
  insert into public.gig_requests (created_by, artist_id, venue_id, booker_id, starts_at, ends_at,
    time_zone, sound_gear, sound_engineer, payment_cents, perks, cancellation_policy, signer_name, request_key)
  values (actor, artist, venue, case when actor_role = 'booker' then actor end, start_time, end_time,
    payload->>'time_zone', payload->>'sound_gear', payload->>'sound_engineer', (payload->>'payment_cents')::integer,
    trim(payload->>'perks'), trim(payload->>'cancellation_policy'), trim(payload->>'signer_name'), payload->>'request_key')
  returning id into result;
  insert into public.gig_notifications (recipient_id, request_id, title, body)
  select distinct recipient, result, 'New GiG booking request', artist_name || ' at ' || venue_name || ' · '
    || to_char(start_time at time zone (payload->>'time_zone'), 'Mon DD, YYYY HH24:MI') || ' ' || (payload->>'time_zone')
    || '. Awaiting agreement from both parties.'
  from unnest(array[artist, venue, actor]) recipient;
  return result;
end;
$$;

revoke all on function public.booking_candidates(text, text, integer) from public, anon;
revoke all on function public.get_booking_availability(uuid, uuid) from public, anon;
revoke all on function public.submit_gig_request(jsonb) from public, anon;
grant execute on function public.booking_candidates(text, text, integer) to authenticated;
grant execute on function public.get_booking_availability(uuid, uuid) to authenticated;
grant execute on function public.submit_gig_request(jsonb) to authenticated;
