# Local database setup

Start Supabase from the repository root, then apply pending migrations:

```sh
supabase start
supabase migration up --local
```

Run `supabase migration up --local` after pulling new migrations. This preserves
existing accounts and data. Migration `04_storage_avatars.sql` creates the public
`avatars` bucket (5 MB; JPEG, PNG, and WebP) and restricts writes to each signed-in
user's own folder. Without it, profile picture uploads fail with `Bucket not found`.

Migration `05_search_profiles.sql` enables user search in the mobile Search tab.
It returns only handles, display names, avatars, and roles for public Artists,
Venues, and Bookers that have completed onboarding. Private profiles, Audience,
and Staff accounts are excluded. Existing profile read policies stay in place.
Search matches handles and display names without regard to case, with exact
matches ranked before prefixes and other substring matches.

Run the search regression checks against local Supabase (fixtures roll back):

```sh
docker exec -i supabase_db_gig psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/search_profiles.sql
```

In the mobile app, choose a picture in Edit Profile and tap **Save** to persist its
URL to the profile. Selecting a picture alone only updates the editor preview.

## GiG booking

Migration `07_gig_booking.sql` adds GiG requests, dated availability windows,
role-filtered partner search with previous partners first, and in-app notifications.
Apply it with `supabase migration up --local`. Submission validates the caller's
role, both parties, future times, availability, disclosures, and signature, then
saves the request and recipient notifications in one transaction. A retry with
the same request key returns the original request without sending duplicates.
Requests are readable only by participants; notifications only by recipients.

Artist accounts choose a Venue, Venue accounts choose an Artist, and Booker or
Staff (Admin) accounts choose both. Drafts remain in memory across tab switches
and profile editing, and clear on sign-out or app restart. **Cancel booking**
clears the draft. The Home notification button opens the latest 50 notifications;
the inbox refreshes on opening, manually, and every 30 seconds while Home is mounted.

Availability is stored as absolute timestamps in `booking_availability`. Owners
can manage their own rows under RLS; a calendar management UI is a future step.
When future available windows exist for a party, a proposed show must fit entirely
inside one of them. Unavailable windows and accepted GiGs block overlapping times.
Without published available windows, the wizard explicitly labels the time as a
proposal requiring confirmation. Submitted requests do not reserve a time. The
booking calendar uses live windows; the existing Profile calendar remains a demo.
Times use the booking device's displayed IANA time zone and persist as UTC plus
that zone. Payment is a proposed amount in USD; no funds move on submission.

The placeholder agreement records only the initiating user's acknowledgement.
Both parties' acceptance/signatures, request changes, declines, and push/email
delivery are outside this first booking flow.

Run the booking regression checks (fixtures roll back):

```sh
docker exec -i supabase_db_gig psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/gig_booking.sql
```

## Local storage compatibility repair

The local Storage API v1.72.1 was using `ON CONFLICT (name, bucket_id)` while its
database had already applied storage migration 72, which removes the matching
unique index. Uploads then failed with database error `42P10`.

For this local instance, the `bucketid_objname` unique index on
`storage.objects (bucket_id, name)` was restored using the
`supabase_storage_admin` role. Storage was empty and bucket versioning was
disabled when this repair was applied. This is a local compatibility repair,
not an application migration: a global unique index on these columns would
prevent storing multiple versions of an object. Align the Storage API and
database schema versions before enabling object versioning.
