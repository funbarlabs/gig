-- Run against the local database after migrations. All fixtures roll back.
begin;

create temporary table search_fixtures as
select gen_random_uuid() as id, handle, role::public.user_role,
  display_name, is_public, onboarding_completed
from (values
  ('zzsearchtest', 'artist', 'Test artist', true, true),
  ('zzsearchtest_venue', 'venue', 'Test venue', true, true),
  ('xzzsearchtest', 'booker', 'Test booker', true, true),
  ('zzexactname', 'artist', 'zzsearchtest', true, true),
  ('zzpunctuation', 'artist', 'zzsearchtest %_O''Neil,(band)', true, true),
  ('zzsearchtest_private', 'artist', 'Private', false, true),
  ('zzsearchtest_pending', 'venue', 'Pending', true, false),
  ('zzsearchtest_audience', 'audience', 'Audience', true, true),
  ('zzsearchtest_staff', 'staff', 'Staff', true, true)
) as fixtures(handle, role, display_name, is_public, onboarding_completed);

insert into auth.users (id, email, raw_user_meta_data)
select id, handle || '@search-test.invalid', '{}'::jsonb from search_fixtures;

update public.profiles p
set handle = f.handle, role = f.role, display_name = f.display_name,
  is_public = f.is_public, onboarding_completed = f.onboarding_completed
from search_fixtures f where p.id = f.id;

select set_config('request.jwt.claim.sub', (select id::text from search_fixtures where handle = 'zzsearchtest'), true);

-- Use the actual API role so grants and the security-definer boundary are tested.
set local role authenticated;
do $$
declare
  handles text[];
begin
  select array_agg(handle) into handles from public.search_profiles('zzsearchtest');
  assert handles = array['zzsearchtest', 'zzexactname', 'zzsearchtest_venue', 'zzpunctuation', 'xzzsearchtest'],
    'Rank exact handle/name before prefixes and substrings; omit private, unfinished, audience, and staff profiles';
  assert (select count(*) = 5 from public.search_profiles('  @ZZSEARCHTEST  ')), 'Normalize case, @, and whitespace';
  assert (select count(*) = 0 from public.search_profiles(' @ ')), 'Empty searches return nothing';
  assert (select count(*) = 0 from public.search_profiles(null)), 'Null searches return nothing';
  assert (select count(*) = 1 from public.search_profiles('%_O''Neil,(')), 'Punctuation and wildcard characters are literal';
  select array_agg(handle) into handles from public.search_profiles('zzsearchtest', 2, 2);
  assert handles = array['zzsearchtest_venue', 'zzpunctuation'], 'Stable pagination follows relevance order';
  assert (select count(*) = 1 from public.search_profiles('zzsearchtest', 1, -1)), 'Clamp negative offsets';
  assert (select count(*) = 1 from public.profiles where handle like '%zzsearchtest%'), 'Direct profile reads still only expose the current user';
end;
$$;
reset role;

do $$
begin
  assert not has_function_privilege('anon', 'public.search_profiles(text,integer,integer)', 'execute'), 'Anonymous API role cannot search';
end;
$$;

select set_config('request.jwt.claim.sub', '', true);
set local role authenticated;
do $$
begin
  assert (select count(*) = 0 from public.search_profiles('zzsearchtest')), 'A user identity is required even with function access';
end;
$$;
reset role;
rollback;
