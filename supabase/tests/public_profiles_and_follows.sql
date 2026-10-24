-- Run after migrations against the local database. Fixtures roll back.
begin;

create temporary table follow_fixtures as
select gen_random_uuid() as id, handle, is_public, onboarding_completed, role::public.user_role
from (values
  ('zzfollow_viewer', true, true, 'artist'),
  ('zzfollow_target', true, true, 'venue'),
  ('zzfollow_private', false, true, 'booker'),
  ('zzfollow_pending', true, false, 'artist'),
  ('zzfollow_staff', true, true, 'staff'),
  ('zzfollow_audience', true, true, 'audience')
) as f(handle, is_public, onboarding_completed, role);

insert into auth.users (id, email, raw_user_meta_data)
select id, handle || '@follow-test.invalid', '{}'::jsonb from follow_fixtures;
update public.profiles p set handle = f.handle, is_public = f.is_public,
  onboarding_completed = f.onboarding_completed, role = f.role,
  bio = 'Public bio', address = 'Private address', metadata = '{"secret":true}'
from follow_fixtures f where p.id = f.id;

grant select on follow_fixtures to authenticated;
select set_config('request.jwt.claim.sub', (select id::text from follow_fixtures where handle = 'zzfollow_viewer'), true);
set local role authenticated;

do $$
declare
  viewer uuid := (select id from follow_fixtures where handle = 'zzfollow_viewer');
  target uuid := (select id from follow_fixtures where handle = 'zzfollow_target');
  hidden uuid;
  result jsonb;
begin
  select to_jsonb(p) into result from public.get_public_profile(target) p;
  assert result ->> 'bio' = 'Public bio', 'Public profile exposes bio';
  assert not result ?| array['address', 'metadata', 'full_name'], 'Private fields never leave the API';
  assert (result ->> 'is_following')::boolean = false, 'Initially not following';
  assert (select count(*) = 0 from public.profiles where id = target), 'Direct profile reads remain private';
  assert (select count(*) = 0 from public.get_public_profile(gen_random_uuid())), 'Missing profiles return no rows';

  foreach hidden in array (select array_agg(id) from follow_fixtures where handle in ('zzfollow_private', 'zzfollow_pending', 'zzfollow_staff', 'zzfollow_audience')) loop
    assert (select count(*) = 0 from public.get_public_profile(hidden)), 'Private, unfinished, and undiscoverable roles stay hidden';
    begin
      insert into public.profile_follows(follower_id, following_id) values (viewer, hidden);
      raise exception 'Following a hidden profile must fail';
    exception when insufficient_privilege then null;
    end;
  end loop;

  insert into public.profile_follows(follower_id, following_id) values (viewer, target);
  -- Match the client's idempotent follow request.
  insert into public.profile_follows(follower_id, following_id) values (viewer, target) on conflict do nothing;
  assert (select is_following and follower_count = 1 from public.get_public_profile(target)), 'Following persists and counts duplicates once';
  assert (select following_count = 1 from public.get_public_profile(viewer)), 'Following total is updated';
  begin
    insert into public.profile_follows(follower_id, following_id) values (viewer, viewer);
    raise exception 'Self-follow must fail';
  exception when insufficient_privilege or check_violation then null;
  end;
  begin
    insert into public.profile_follows(follower_id, following_id) values (target, viewer);
    raise exception 'Spoofed follow must fail';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', (select id::text from follow_fixtures where handle = 'zzfollow_target'), true);
set local role authenticated;
do $$
begin
  assert (select count(*) = 0 from public.profile_follows), 'Other users cannot inspect individual followers';
  delete from public.profile_follows;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', (select id::text from follow_fixtures where handle = 'zzfollow_viewer'), true);
set local role authenticated;
do $$
declare target uuid := (select id from follow_fixtures where handle = 'zzfollow_target');
begin
  assert (select is_following from public.get_public_profile(target)), 'Other users cannot delete this follow';
  delete from public.profile_follows where following_id = target;
  assert (select not is_following and follower_count = 0 from public.get_public_profile(target)), 'Unfollow persists and decrements count';
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '', true);
set local role authenticated;
do $$
begin
  assert (select count(*) = 0 from public.get_public_profile((select id from follow_fixtures where handle = 'zzfollow_target'))), 'Identity is required';
  assert not has_function_privilege('anon', 'public.get_public_profile(uuid)', 'execute'), 'Anonymous users cannot read public profiles';
end;
$$;
reset role;
rollback;
