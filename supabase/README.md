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

In the mobile app, choose a picture in Edit Profile and tap **Save** to persist its
URL to the profile. Selecting a picture alone only updates the editor preview.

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
