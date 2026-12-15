# GiG

GiG is a mobile app for booking live music. Artists, venues, and bookers can find each other and put together a show proposal that covers the date, pay, cancellation terms, and even who’s bringing the sound gear.

I’m building GiG entirely with **OpenAI Codex** as a portfolio project. I choose the product direction and use Codex to implement it across the mobile app and database. The best place to see that work is [Book a GiG](mobile/screens/BookGiGScreen.tsx), from the first partner search through the [database checks](supabase/tests/gig_booking.sql) that keep a retried submission from sending duplicate notifications.

**Status** · In development. You can send a proposal and receive it in the app. A proposal doesn’t reserve a date or move money. Accepting, revising, and declining requests are still ahead.

## Walk through a booking

After [starting GiG locally](#run-locally), use two accounts to see the same request from both sides.

1. **Create a Venue account.** Finish onboarding, keep the profile public, and note its handle. Sign out from Profile settings.
2. **Create an Artist account.** Complete onboarding, find the venue by handle in **Search**, and follow it.
3. **Open Book a GiG.** Choose the venue and propose a future show. If the venue hasn’t published availability, the app marks the time as needing confirmation.
4. **Work out the details.** Assign the sound gear and engineer, enter the proposed fee in USD, and add perks and cancellation terms. Sign the placeholder agreement, review the proposal, and submit.
5. **Sign back in as the venue.** Open notifications on **Home** to see the incoming request.

Venues can also initiate a request by choosing an artist. Bookers choose both parties. Audience members can sign up and browse, but can’t submit bookings.

## How it works

The **Expo SDK 58** app uses **React Native**, **TypeScript**, and **Expo Router**. It connects directly to **Supabase** for authentication, avatar storage, and PostgreSQL. The separate [Express server](server/src/index.ts) currently exposes a health check and is optional for local development.

| Design question | Implementation |
| --- | --- |
| Who shows up in search? | [Profile search](supabase/migrations/05_search_profiles.sql) ranks exact matches first and limits results to public Artists, Venues, and Bookers who finished onboarding. |
| What happens if you leave midway? | The [tab navigator](mobile/navigation/MainTabNavigator.tsx) keeps the booking draft in memory across tab changes and profile edits. Cancelling, signing out, or restarting clears it. |
| Can two shows overlap? | [Booking rules](supabase/migrations/07_gig_booking.sql) check both parties’ availability and reject conflicts with blocked times or accepted shows. Pending proposals can overlap. |
| What if the connection drops after submission? | PostgreSQL saves the request and notifications in one transaction. A retry with the same caller and request key returns the original request. |

The booking calendar reads real availability windows. Editing those windows in the app is still in development. The Profile calendar uses demo data, and the live feed and show map are placeholders.

## Run locally

Install Docker, the Supabase CLI, and Node.js with npm. The [mobile project](mobile/.nvmrc) pins Node.js 22.23.4.

### 1. Start Supabase

With Docker running, execute these commands from the repository root.

```sh
supabase start
supabase migration up --local
supabase status
```

### 2. Connect the app

- Set `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `mobile/.env` to your local Supabase anon or publishable key. See [the example](mobile/.env.example) for the format. Keep secret and service-role keys out of the app.
- Update the hardcoded `supabaseUrl` in [mobile/lib/supabase.ts](mobile/lib/supabase.ts) to an address your device can reach. Use `http://127.0.0.1:54321` for the iOS Simulator, `http://10.0.2.2:54321` for the standard Android emulator, or your computer’s LAN IP on port `54321` for a phone on the same network.

### 3. Start Expo

```sh
cd mobile
npm ci
npm start
```

Press `i` for the iOS Simulator or `a` for an Android emulator. Then [try the booking walkthrough](#walk-through-a-booking).

## Verify changes

From `mobile/`, run the linter and TypeScript checks.

```sh
npm run lint
npx tsc --noEmit
```

From the repository root, run the SQL regression tests against local Supabase. They cover search, public profiles, follows, and booking. Each test rolls back its fixtures.

```sh
for test_file in supabase/tests/*.sql; do
  docker exec -i supabase_db_gig psql -U postgres -d postgres \
    -v ON_ERROR_STOP=1 < "$test_file" || break
done
```

See the [database notes](supabase/README.md) for migration details, avatar storage troubleshooting, and booking rules.
