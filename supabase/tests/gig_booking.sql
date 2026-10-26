-- Run after migrations. All fixtures and requests roll back.
begin;
create temporary table booking_fixtures as
select gen_random_uuid() as id, handle, role::public.user_role, visible
from (values
  ('zzbooking_artist', 'artist', true), ('zzbooking_venue', 'venue', true),
  ('zzbooking_booker', 'booker', true), ('zzbooking_admin', 'staff', true),
  ('zzbooking_audience', 'audience', true), ('zzbooking_private', 'artist', false)
) f(handle, role, visible);
insert into auth.users(id, email, raw_user_meta_data)
select id, handle || '@booking-test.invalid', '{}'::jsonb from booking_fixtures;
update public.profiles p set handle = f.handle, role = f.role, display_name = f.handle,
  is_public = f.visible, onboarding_completed = true from booking_fixtures f where p.id = f.id;

create temporary table booking_payload as select jsonb_build_object(
  'artist_id', (select id from booking_fixtures where handle = 'zzbooking_artist'),
  'venue_id', (select id from booking_fixtures where handle = 'zzbooking_venue'),
  'starts_at', date_trunc('day', now()) + interval '30 days 19 hours',
  'ends_at', date_trunc('day', now()) + interval '30 days 21 hours',
  'time_zone', 'America/Chicago', 'sound_gear', 'venue', 'sound_engineer', 'artist',
  'payment_cents', 50000, 'perks', 'Dinner and two drinks',
  'cancellation_policy', 'Seven days notice requested', 'signer_name', 'Test Booker',
  'details_confirmed', true, 'terms_accepted', true, 'request_key', 'booking-regression'
) as body;
create temporary table booking_results (actor uuid, request_id uuid);
grant select on booking_fixtures, booking_payload to authenticated;
grant select, insert on booking_results to authenticated;
create function pg_temp.expect_booking_failure(changes jsonb, expected text) returns void
language plpgsql as $$
begin
  begin
    perform public.submit_gig_request((select body from booking_payload) || changes);
  exception when others then
    if strpos(sqlerrm, expected) > 0 then return; end if;
    raise;
  end;
  raise exception 'Expected rejection: %', expected;
end;
$$;

select set_config('request.jwt.claim.sub', (select id::text from booking_fixtures where role = 'booker'), true);
set local role authenticated;
do $$
declare
  first_id uuid;
  artist uuid := (select id from booking_fixtures where handle = 'zzbooking_artist');
  venue uuid := (select id from booking_fixtures where handle = 'zzbooking_venue');
begin
  assert (select count(*) = 1 from public.booking_candidates('venue', 'zzbooking')), 'Search filters role';
  assert not exists (select 1 from public.booking_candidates('artist', 'zzbooking') where handle = 'zzbooking_private'), 'Private profiles stay hidden';
  assert (select count(*) = 0 from public.booking_candidates('staff', 'zzbooking')), 'Invalid role has no candidates';
  perform pg_temp.expect_booking_failure('{"terms_accepted":false}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"details_confirmed":false}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"signer_name":" "}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"payment_cents":-1}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"payment_cents":1.5}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"sound_gear":null}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"cancellation_policy":""}', 'Complete the details');
  perform pg_temp.expect_booking_failure('{"time_zone":"Invalid/Zone"}', 'valid time zone');
  perform pg_temp.expect_booking_failure(jsonb_build_object('starts_at', now() - interval '1 day'), 'future show');
  perform pg_temp.expect_booking_failure(jsonb_build_object('ends_at', now() + interval '60 days'), 'future show');
  perform pg_temp.expect_booking_failure(jsonb_build_object('artist_id', (select id from booking_fixtures where handle = 'zzbooking_private')), 'Choose an available');
  first_id := public.submit_gig_request((select body from booking_payload));
  assert first_id = public.submit_gig_request((select body from booking_payload)), 'Retry returns same request';
  assert (select count(*) = 1 from public.gig_requests), 'Retry never duplicates requests';
  assert (select booker_id = auth.uid() and status = 'submitted' and agreement_version = 'placeholder-v1' from public.gig_requests where id = first_id), 'Booker and pending agreement persisted';
  assert (select count(*) = 1 from public.gig_notifications), 'Booker sees own notification only';
  assert (select previous_partner from public.booking_candidates('artist', 'zzbooking_artist')), 'Previous partner preloaded';
  assert (select count(*) = 0 from public.profiles where id = artist), 'Private profile data is not exposed';
  begin
    insert into public.gig_notifications(recipient_id, request_id, title, body) values (artist, first_id, 'Spoof', 'Spoof');
    raise exception 'Direct notification writes must fail';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.gig_requests set status = 'accepted' where id = first_id;
    raise exception 'Direct request updates must fail';
  exception when insufficient_privilege then null;
  end;
  insert into booking_results values (auth.uid(), first_id);
end;
$$;
reset role;
do $$ begin
  assert (select count(*) = 3 from public.gig_notifications n join booking_results r on r.request_id = n.request_id), 'Artist, Venue, and Booker notified atomically';
end $$;

-- Availability windows overlap, but an explicit unavailable window wins.
insert into public.booking_availability(profile_id, starts_at, ends_at, available)
select f.id, (p.body->>'starts_at')::timestamptz - interval '1 hour',
  (p.body->>'ends_at')::timestamptz + interval '1 hour', true
from booking_fixtures f cross join booking_payload p where f.role in ('artist', 'venue') and f.visible;
insert into public.booking_availability(profile_id, starts_at, ends_at, available)
select f.id, (p.body->>'starts_at')::timestamptz + interval '30 minutes',
  (p.body->>'ends_at')::timestamptz, false
from booking_fixtures f cross join booking_payload p where f.role = 'venue';
set local role authenticated;
do $$ begin
  perform pg_temp.expect_booking_failure('{"request_key":"blocked"}', 'no longer available');
  -- Idempotent retries still succeed if availability changes after saving.
  assert (select public.submit_gig_request(body) = (select request_id from booking_results limit 1) from booking_payload), 'Saved retry survives availability changes';
  perform pg_temp.expect_booking_failure(jsonb_build_object('request_key', 'outside-window',
    'starts_at', (select (body->>'starts_at')::timestamptz - interval '2 hours' from booking_payload)), 'no longer available');
end $$;
reset role;
delete from public.booking_availability where not available and profile_id in (select id from booking_fixtures);

-- Artist and Venue can only initiate for themselves; staff can select both.
do $$
declare actor record;
begin
  for actor in select * from booking_fixtures where role in ('artist', 'venue', 'staff') and visible loop
    perform set_config('request.jwt.claim.sub', actor.id::text, true);
    set local role authenticated;
    insert into booking_results values (actor.id, public.submit_gig_request((select body from booking_payload)));
    assert (select count(*) >= 1 from public.gig_notifications), 'Initiator sees notification';
    if actor.role = 'artist' then
      perform pg_temp.expect_booking_failure(jsonb_build_object('request_key', 'spoof-artist', 'artist_id', gen_random_uuid()), 'own profile');
    elsif actor.role = 'venue' then
      perform pg_temp.expect_booking_failure(jsonb_build_object('request_key', 'spoof-venue', 'venue_id', gen_random_uuid()), 'own profile');
    end if;
    reset role;
  end loop;
end $$;
do $$ begin
  assert (select count(*) = 4 from booking_results), 'All booking roles submit';
  assert (select count(*) = 10 from public.gig_notifications n join booking_results r on r.request_id = n.request_id), 'Recipients deduplicated for Artist and Venue senders';
end $$;

-- A confirmed GiG blocks overlapping requests but allows adjoining times.
update public.gig_requests set status = 'accepted' where id = (select request_id from booking_results limit 1);
select set_config('request.jwt.claim.sub', (select id::text from booking_fixtures where role = 'booker'), true);
set local role authenticated;
do $$ begin
  perform pg_temp.expect_booking_failure('{"request_key":"confirmed-conflict"}', 'no longer available');
  perform public.submit_gig_request((select body from booking_payload) || jsonb_build_object(
    'request_key', 'adjoining', 'starts_at', (select body->>'ends_at' from booking_payload),
    'ends_at', (select (body->>'ends_at')::timestamptz + interval '1 hour' from booking_payload)));
end $$;
reset role;

select set_config('request.jwt.claim.sub', (select id::text from booking_fixtures where role = 'audience'), true);
set local role authenticated;
do $$ begin
  assert (select count(*) = 0 from public.gig_requests), 'Nonparticipants cannot read requests';
  assert (select count(*) = 0 from public.gig_notifications), 'Nonrecipients cannot read notifications';
  perform pg_temp.expect_booking_failure('{}', 'cannot book');
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role authenticated;
do $$ begin
  assert (select count(*) = 0 from public.booking_candidates('artist', 'zzbooking')), 'Search requires identity';
  perform pg_temp.expect_booking_failure('{}', 'cannot book');
  assert not has_function_privilege('anon', 'public.submit_gig_request(jsonb)', 'execute'), 'Anonymous submissions forbidden';
end $$;
reset role;
rollback;
