# Compass Database Schema Documentation

## Overview

This document provides comprehensive documentation for the Compass database schema, which is built on PostgreSQL using Supabase. The schema is designed to support a transparent dating platform that facilitates deep, authentic connections based on shared values, interests, and personality compatibility.

## Database Structure

The database consists of multiple interconnected tables that store user profiles, messaging data, compatibility scores, events, and other community features. All tables use appropriate indexing and Row Level Security (RLS) policies for performance and security.

## Core Tables

### Users Table

The primary table storing basic user information.

```sql
CREATE TABLE users (
    created_time TIMESTAMPTZ DEFAULT now() NOT NULL,
    data JSONB NOT NULL,
    id TEXT DEFAULT random_alphanumeric(12) NOT NULL,
    name TEXT NOT NULL,
    name_username_vector tsvector GENERATED ALWAYS AS (
        to_tsvector('english', (name || ' '::text) || username)
    ) STORED,
    username TEXT NOT NULL,
    CONSTRAINT users_pkey PRIMARY KEY (id)
);
```

**Columns:**

- `created_time`: Timestamp when user account was created
- `data`: JSONB field containing additional user metadata
- `id`: Unique identifier for the user
- `name`: User's display name
- `name_username_vector`: Generated tsvector for full-text search on name and username
- `username`: Unique username for the user

**Indexes:**

- Primary key on `id`
- Index on `username`
- Index on `created_time`
- Index on `name`
- GIN index on `name_username_vector` for full-text search

### Profiles Table

Contains detailed profile information for users.

```sql
CREATE TABLE profiles (
    age INTEGER NULL,
    bio JSONB,
    bio_length integer null,
    birth_date DATE,
    born_in_location TEXT,
    city TEXT,
    city_latitude NUMERIC(9, 6),
    city_longitude NUMERIC(9, 6),
    comments_enabled BOOLEAN DEFAULT TRUE NOT NULL,
    company TEXT,
    country TEXT,
    created_time TIMESTAMPTZ DEFAULT now() NOT NULL,
    diet TEXT[],
    disabled BOOLEAN DEFAULT FALSE NOT NULL,
    drinks_per_month INTEGER,
    education_level TEXT,
    ethnicity TEXT[],
    gender TEXT,
    geodb_city_id TEXT,
    has_kids INTEGER,
    headline TEXT,
    height_in_inches float4,
    id BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    image_descriptions jsonb,
    is_smoker BOOLEAN,
    last_modification_time TIMESTAMPTZ DEFAULT now() NOT NULL,
    looking_for_matches BOOLEAN DEFAULT TRUE NOT NULL,
    allow_direct_messaging BOOLEAN DEFAULT TRUE NOT NULL,
    allow_interest_indicating BOOLEAN DEFAULT TRUE NOT NULL,
    occupation_title TEXT,
    photo_urls TEXT[],
    pinned_url TEXT,
    political_beliefs TEXT[],
    political_details TEXT,
    pref_age_max INTEGER NULL,
    pref_age_min INTEGER NULL,
    pref_gender TEXT[],
    pref_relation_styles TEXT[],
    pref_romantic_styles TEXT[],
    raised_in_city TEXT,
    raised_in_country TEXT,
    raised_in_geodb_city_id TEXT,
    raised_in_lat NUMERIC(9, 6),
    raised_in_lon NUMERIC(9, 6),
    raised_in_region_code TEXT,
    referred_by_username TEXT,
    region_code TEXT,
    relationship_status TEXT[],
    religion TEXT[],
    religious_beliefs TEXT,
    twitter TEXT,
    university TEXT,
    user_id TEXT NOT NULL,
    visibility profile_visibility DEFAULT 'member'::profile_visibility NOT NULL,
    wants_kids_strength INTEGER DEFAULT 0,
    website TEXT,
    CONSTRAINT profiles_pkey PRIMARY KEY (id)
);
```

**Columns:**

- `age`: User's age. **Derived, never written by hand** — a trigger recomputes it from `birth_date` on
  every write, and `refresh_profile_ages()` (run daily by the search-alert job, or on its own via
  `/internal/refresh-profile-ages`) moves it on for anyone whose birthday has passed. Filters and
  indexes still use this column; it is the read shape of `birth_date`.
- `birth_date`: Source of truth for age. Always the **1st of July of the birth year** — we ask members
  for a year, never a full date of birth, and a CHECK constraint enforces it so the table cannot hold
  a real birthday whatever a caller sends. Excluded from list endpoints and from
  `get-user-and-profile`; see `common/src/profiles/birth-date.ts`.
- `bio`: JSONB field containing detailed biography information
- `bio_length`: Length of biography text
- `born_in_location`: Location where user was born
- `city`: Current city of residence
- `city_latitude`/`city_longitude`: Geographic coordinates of current city
- `comments_enabled`: Whether comments are enabled on profile
- `company`: Current company user works for
- `country`: Current country of residence
- `created_time`: Timestamp when profile was created
- `diet`: Array of dietary preferences
- `disabled`: Whether profile is disabled
- `drinks_per_month`: Number of alcoholic drinks consumed per month
- `education_level`: Highest level of education achieved
- `ethnicity`: Array of ethnic backgrounds
- `gender`: Gender identity
- `geodb_city_id`: ID of city in geolocation database
- `has_kids`: Whether user has children (0 = no, 1 = yes)
- `headline`: Short headline describing user
- `height_in_inches`: User's height in inches
- `id`: Auto-generated primary key
- `image_descriptions`: JSONB containing descriptions of uploaded images
- `is_smoker`: Whether user smokes
- `last_modification_time`: Timestamp of last profile update
- `looking_for_matches`: Whether user is actively seeking connections
- `allow_direct_messaging`: Whether direct messaging is allowed
- `allow_interest_indicating`: Whether other users can indicate interest
- `occupation_title`: Job title
- `photo_urls`: Array of URLs to uploaded photos
- `pinned_url`: URL to pinned photo
- `political_beliefs`: Array of political affiliations
- `political_details`: Detailed political views
- `pref_age_max`/`pref_age_min`: Preferred age range for matches
- `pref_gender`: Array of preferred genders for matches
- `pref_relation_styles`: Array of preferred relationship styles
- `pref_romantic_styles`: Array of preferred romantic styles
- `raised_in_city`/`country`: Location where user was raised
- `raised_in_geodb_city_id`: ID of birth city in geolocation database
- `raised_in_lat`/`lon`: Geographic coordinates of birth city
- `raised_in_region_code`: Region code of birth location
- `referred_by_username`: Username of referring user
- `region_code`: Current region code
- `relationship_status`: Array indicating relationship preferences
- `religion`: Array of religious affiliations
- `religious_beliefs`: Detailed religious views
- `twitter`: Twitter handle
- `university`: University attended
- `user_id`: Foreign key to users table
- `visibility`: Visibility level ('public' or 'member')
- `wants_kids_strength`: Desire for children (0-10 scale)
- `website`: Personal website URL

**Relationships:**

- Foreign key constraint on `user_id` referencing `users.id` with CASCADE delete

**Indexes:**

- Primary key on `id`
- Index on `user_id`
- Unique index on `user_id`
- Index on `last_modification_time`
- Index on `bio_length`
- Spatial indexes on latitude/longitude coordinates
- GIN indexes on array fields (diet, political_beliefs, etc.)
- Indexes on various profile attributes for filtering

**Triggers:**

- Automatically updates `last_modification_time` on profile updates

### Private Users Table

Stores sensitive user information with restricted access.

```sql
CREATE TABLE private_users (
  data JSONB NOT NULL,
  id TEXT NOT NULL,
  CONSTRAINT private_users_pkey PRIMARY KEY (id)
);
```

**Columns:**

- `data`: JSONB field containing private user data
- `id`: Primary key matching user ID

**Relationships:**

- Foreign key constraint on `id` referencing `users.id` with CASCADE delete

**Security:**

- Row Level Security (RLS) policies restrict access to user's own data only

## Messaging Tables

### Private User Messages Table

Stores direct messages between users.

```sql
CREATE TABLE private_user_messages (
  channel_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created_time TIMESTAMPTZ DEFAULT now () NOT NULL,
  data JSONB NOT NULL,
  id TEXT NOT NULL,
  reply_id TEXT,
  sender_id TEXT NOT NULL,
  updated_time TIMESTAMPTZ DEFAULT now () NOT NULL,
  CONSTRAINT private_user_messages_pkey PRIMARY KEY (id)
);
```

**Columns:**

- `channel_id`: Identifier for the message thread/channel
- `content`: Message text content
- `created_time`: Timestamp when message was sent
- `data`: JSONB field for additional message metadata
- `id`: Unique message identifier
- `reply_id`: Identifier of message being replied to (if applicable)
- `sender_id`: ID of user who sent the message
- `updated_time`: Timestamp of last message update

**Indexes:**

- Primary key on `id`
- Indexes on `channel_id`, `sender_id`, and timestamps for efficient querying

### Private User Message Channels Table

Manages message threads/channels between users.

```sql
CREATE TABLE private_user_message_channels (
  created_time TIMESTAMPTZ DEFAULT now () NOT NULL,
  data JSONB NOT NULL,
  id TEXT NOT NULL,
  CONSTRAINT private_user_message_channels_pkey PRIMARY KEY (id)
);
```

## Compatibility System Tables

### Compatibility Questions Table

Stores predefined compatibility questions for matching users.

```sql
CREATE TABLE compatibility_prompts (
  id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  question TEXT NOT NULL,
  explanation TEXT NOT NULL,
  importance_score INTEGER NOT NULL DEFAULT 1,
  category TEXT,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT compatibility_prompts_pkey PRIMARY KEY (id)
);
```

### Compatibility Answers Table

Stores user responses to compatibility questions.

```sql
CREATE TABLE compatibility_answers (
  id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  prompt_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  answer TEXT,
  importance INTEGER NOT NULL,
  explanation TEXT,
  CONSTRAINT compatibility_answers_pkey PRIMARY KEY (id)
);
```

### Compatibility Scores Table

Pre-calculated compatibility scores between pairs of users (`user_id_1 < user_id_2`). `score` is the
**overall** score — dealbreaker gate, then a weighted geometric mean of profile factors and the prompt score
(`common/src/profiles/compatibility-factors.ts`, [`compatibility-score.md`](compatibility-score.md)). A row
exists iff the pair is gender-compatible, at least one side is visible to the other, and no dealbreaker fires.
No per-factor breakdown is stored; the browser recomputes it from the two profiles plus `prompt_score*`.

```sql
CREATE TABLE compatibility_scores (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  modified_time TIMESTAMPTZ NOT NULL DEFAULT now (), -- trigger-maintained
  user_id_1 TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  user_id_2 TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  score DOUBLE PRECISION, -- overall, with ±0.0005 tie-breaking noise
  score_low DOUBLE PRECISION, -- likely range of the overall
  score_high DOUBLE PRECISION,
  shared_answers INTEGER, -- prompts both answered
  prompt_score REAL, -- the prompt-only factor and its range; NULL when no shared answers
  prompt_score_low REAL,
  prompt_score_high REAL
);

CREATE UNIQUE INDEX compatibility_scores_user_pair_unique ON compatibility_scores (user_id_1, user_id_2);
```

## Social Features Tables

### Profile Likes Table

Tracks when users "like" other profiles.

```sql
CREATE TABLE profile_likes (
  user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  CONSTRAINT profile_likes_pkey PRIMARY KEY (user_id, target_user_id)
);
```

### Profile Ships Table

Tracks "ships" (strong compatibility matches) between users.

```sql
CREATE TABLE profile_ships (
  user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  CONSTRAINT profile_ships_pkey PRIMARY KEY (user_id, target_user_id)
);
```

Deleting an account removes likes and ships that name that member, in either direction. Their ID also leaves
`search_alert_sends.matched_user_ids`, which `removeAccount` clears itself because an array cannot have a foreign key.
It adds to `deleted_match_count` so the alert can still say how many people are gone.

### Profile Stars Table

Allows users to "star" favorite profiles.

```sql
CREATE TABLE profile_stars (
  user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  CONSTRAINT profile_stars_pkey PRIMARY KEY (user_id, target_user_id)
);
```

### Profile Comments Table

Stores comments on user profiles.

```sql
CREATE TABLE profile_comments (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  on_user_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  updated_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT profile_comments_pkey PRIMARY KEY (id)
);
```

### Donations Table

One row per gift to Compass, entered by hand from `/admin/donations` (there is no payment webhook).
Since 2026-11-29 it is the record of every gift in the public accounts (`get-financials`, `/financials`),
so a row may have no member (`user_id` null: a gift made without an account), and each records the
provider it came through and the fee that provider kept. `amount_cents` is what the donor gave; what
reached Compass is `amount_cents - fee_cents`.

The profile page shows a **supporter badge** with the sum of a member's donations over the trailing 365
days, computed at read time by `get-donor-badge`. The public list of supporters on `/financials` and
`/donate` (part of `get-financials`) shows each member's all-time total. One switch hides both:
`profiles.donor_badge_hidden` (Settings → Data & Privacy). Rules and helpers live in
`common/src/donations.ts` and `common/src/financials.ts`.

```sql
CREATE TABLE donations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL, -- null: a gift without an account
  amount_cents INT NOT NULL CHECK (amount_cents > 0),
  fee_cents INT NOT NULL DEFAULT 0, -- CHECK (fee_cents >= 0 AND fee_cents <= amount_cents)
  provider TEXT, -- 'stripe', 'open-collective', 'paypal', 'github-sponsors', ... (DONATION_PROVIDERS)
  donated_at TIMESTAMPTZ NOT NULL DEFAULT now (),
  note TEXT,
  admin_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now ()
);
```

RLS is on and `anon`/`authenticated` have no grants: only the API reads it, so the opt-out is always
honoured.

**When the donor deletes their account** the gift stays in the accounts, anonymous: `user_id` is set to
null by the foreign key (it was `ON DELETE CASCADE` until 2026-11-29, which made the public totals shrink),
and the trigger `users_forget_deleted_donor` (a `BEFORE DELETE` on `users`, function
`forget_deleted_donor`) clears `note`, which may name the donor. A trigger rather than a line in
`delete-me`, so it holds on every path that deletes a `users` row. Deleting an admin's account sets
`admin_id` to null here and on `expenses`, and removes no row.

### Expenses Table

Every bill Compass paid, for the public accounts (`get-financials`, `/financials`), entered by hand from
`/admin/expenses`. The migration that created it inserted the bills from 2025-08-11 to 2026-10-01, which
were in a spreadsheet until then.

```sql
CREATE TABLE expenses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  spent_on DATE NOT NULL, -- the day charged, as on the receipt
  label TEXT NOT NULL, -- the receipt's words, 1 to 200 characters
  category TEXT NOT NULL, -- 'api-hosting' (all hosting: the API on Google Cloud, the website on Vercel), 'database', 'app-stores', 'location-data', 'domain'
  amount_cents INT NOT NULL CHECK (amount_cents > 0), -- US cents; a bill typed in euros is converted by create-expense
  note TEXT, -- admins only; for a bill typed in euros, ends with the euros, the ECB rate and its date
  admin_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now ()
);
```

RLS is on and `anon`/`authenticated` have no grants, like `donations`: the browser's Supabase client is
anon-only, so the accounts go out through the API.

## Governance Tables

Proposals (`/vote`), the votes cast on them, and their discussion threads.

### Votes / Vote Results Tables

`votes` holds a proposal (title + rich-text description + status); `vote_results` holds one row per
person per proposal (`choice` in -1/0/1, plus a priority for "for" votes). Neither is readable by the
client roles: tallies come through the security-definer `get_votes_with_results()`, which also nulls
the author of an anonymous proposal.

The function also orders the list, from its `order_by` argument: `trending`, `recent`, `mostVoted`,
`mostDiscussed` or `priority` (`ORDER_BY` in `common/src/votes/constants.ts`; a key added there needs
its branch in the function). `/vote` opens on `trending`, which is net support discounted by age:

```
(for - against + 1) / sqrt(age in days + 1)
```

Newest first ignored support, and support alone would leave the proposals that opened with the site
on top for good. The `+1` is the head start of a proposal with no ballots: it enters in the upper
part of the list and slides down within a week unless members back it. A larger constant keeps new
proposals up longer; a steeper root sinks old ones faster. Abstentions count for neither side. Age
runs from the proposal's creation, not from its latest ballot.

A signed-in member's list is also filtered by their own ballot ("Your vote": not yet, cast, any),
in the browser, from `get-my-vote-choices`. It opens on the open proposals they have not voted on;
`web/lib/vote-list.ts` holds the rule and why a card stays in place after a vote.

The author can edit the title and description while the proposal is still open (`draft`,
`under_review`, `voting_open`); `edit-vote` stamps `votes.edited_time` and archives the previous
title and description in `vote_edits`, which is public-read like `vote_comment_edits`. A proposal is
what people voted on, so the earlier versions have to be checkable by anyone — the "(edited)" marker
on the card and the page opens them. `vote_edits` carries no author column, so it does not leak the
author of an anonymous proposal.

Deleting an account removes that member's ballots from `vote_results`, so tallies drop with them. Their
proposals stay, with `votes.creator_id` set to null, because other members' ballots and comments hang
off them.

### Vote Comments Table

Discussion on a proposal. Mirrors `profile_comments` (same denormalized author columns) with two
additions: `vote_id` and `stance`.

```sql
CREATE TABLE vote_comments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vote_id BIGINT NOT NULL REFERENCES votes (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  reply_to_comment_id BIGINT REFERENCES vote_comments (id) ON DELETE CASCADE,
  content JSONB NOT NULL,
  stance TEXT CHECK (
    stance IN ('for', 'against', 'both', 'question', 'answer')
  ),
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  user_avatar_url TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_username TEXT NOT NULL
);
```

`stance` is deliberately independent of the author's row in `vote_results` — someone can argue
against a proposal they voted for, and the UI shows both side by side.

Threading is one level deep: the API collapses a reply-to-a-reply onto its top-level parent.

### Vote Subscriptions Table

Per-person notification state for a proposal's discussion. Not public-read — the client reads its own
row through the API.

```sql
CREATE TABLE vote_subscriptions (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  vote_id BIGINT NOT NULL REFERENCES votes (id) ON DELETE CASCADE,
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  last_notified_time TIMESTAMPTZ,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  PRIMARY KEY (user_id, vote_id)
);
```

Everyone who has voted on a proposal is a notification recipient when a new comment lands, so this
table carries both the opt-out (`muted`) and the once-per-day throttle (`last_notified_time`). The
throttle lives here rather than being derived from `user_notifications` so it applies to email-only
recipients too.

## Banned Emails Table

The addresses of accounts deleted while banned or on hold, as fingerprints
([`automatic-moderation.md`](automatic-moderation.md), "A banned account that deletes itself"). Row level
security with no policy, and no grant for `anon` or `authenticated`.

```sql
CREATE TABLE banned_emails (
  email_hash TEXT PRIMARY KEY, -- HMAC-SHA256 of the normalised address under the server's key; never the address
  ban_reason TEXT, -- users.ban_reason of the deleted account; null for a banned device's lockout
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  expires_at TIMESTAMPTZ -- set for a provisional hold (90 days); null for a verdict
);
```

## Prebuilt Profiles Tables

Draft profiles built from a public doc before its author has an account
([`prebuilt-profiles.md`](prebuilt-profiles.md)). Both tables have row level security with no policy, and no
grant for `anon` or `authenticated`.

```sql
CREATE TABLE prebuilt_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
  token_hash TEXT NOT NULL UNIQUE, -- SHA-256 of the token in the emailed link; never the token
  contact TEXT NOT NULL, -- an email address, or `signal:handle`, `instagram:handle`…
  first_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  profile JSONB NOT NULL, -- the imported fields; interests, causes and work as names, not ids
  matches JSONB NOT NULL DEFAULT '[]', -- [{userId, score}] of the members the email named
  claimed_by TEXT, -- the login that opened the draft in the sign-up form
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  expires_at TIMESTAMPTZ NOT NULL -- 30 days after the build
);

CREATE TABLE prebuilt_profile_contacts (
  contact_hash TEXT PRIMARY KEY, -- keyed fingerprint of the contact; outlives the draft
  opted_out BOOLEAN NOT NULL DEFAULT false, -- the person deleted the draft themselves
  created_time TIMESTAMPTZ NOT NULL DEFAULT now ()
);
```

## Forum Tables

The members-only forum ([`forum.md`](forum.md)). All three have row level security with no policy and no
grant for `anon` or `authenticated` (table and sequence): nothing of the forum is readable with the
browser's anon key. Every read and write goes through the authed `*-forum-*` endpoints, which apply the
space wall, the hidden rule and the ban (`backend/api/src/helpers/forum.ts`).

### Forum Threads Table

```sql
CREATE TABLE forum_threads (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL, -- null once the author deleted their account
  category TEXT NOT NULL, -- FORUM_CATEGORIES in common/src/forum.ts, checked here too
  title TEXT NOT NULL, -- 1 to 120 characters
  content JSONB NOT NULL, -- the rich-text body
  edited_time TIMESTAMPTZ,
  hidden BOOLEAN NOT NULL DEFAULT FALSE, -- removed, or hidden by reports: title and body go to admins only
  hide_decided_by TEXT, -- 'reports' or 'moderator': who last decided on hiding it (docs/automatic-moderation.md)
  locked BOOLEAN NOT NULL DEFAULT FALSE, -- takes no new reply
  last_activity_time TIMESTAMPTZ NOT NULL DEFAULT now () -- what the list is ordered by
);
```

`vegan` and `impact` are space categories, read and written by the members of that space only.

### Forum Replies Table

```sql
CREATE TABLE forum_replies (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_id BIGINT NOT NULL REFERENCES forum_threads (id) ON DELETE CASCADE,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL, -- kept, without an author, after a deletion
  content JSONB NOT NULL,
  edited_time TIMESTAMPTZ,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  hide_decided_by TEXT -- as on forum_threads
);
```

Flat: a reply answers the thread. Neither table copies the author's name or avatar, so a deleted
account leaves nothing of itself on its posts.

### Forum Subscriptions Table

```sql
CREATE TABLE forum_subscriptions (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  thread_id BIGINT NOT NULL REFERENCES forum_threads (id) ON DELETE CASCADE,
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  last_notified_time TIMESTAMPTZ,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  PRIMARY KEY (user_id, thread_id)
);
```

The author of a thread and those who replied are its subscribers; a row exists only once one of them
muted it or was notified, as for `vote_subscriptions`, and carries the once-a-day throttle.

## Events System Tables

### Events Table

Stores community events.

```sql
CREATE TABLE events (
  id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  creator_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  location TEXT,
  location_lat NUMERIC(9, 6),
  location_lng NUMERIC(9, 6),
  max_attendees INTEGER,
  visibility TEXT NOT NULL DEFAULT 'public',
  data JSONB NOT NULL,
  CONSTRAINT events_pkey PRIMARY KEY (id)
);
```

### User Events Table

Tracks user attendance at events.

```sql
CREATE TABLE user_events (
  user_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'going',
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  CONSTRAINT user_events_pkey PRIMARY KEY (user_id, event_id)
);
```

## Notification System Tables

### User Notifications Table

Stores user notifications.

```sql
CREATE TABLE user_notifications (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  data JSONB NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  updated_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  seen BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT user_notifications_pkey PRIMARY KEY (id)
);
```

## Outreach Tables

### Place Suggestions Table

Places online where Compass could be posted (a subreddit, a Discord, a newsletter, a forum), as members
name them (`common/src/place-suggestions.ts`). Two sources: `signup`, the optional "Where did you hear
about Compass?" on the name step of `/signup` (asked as "Where did you see the link to Compass?" when a
referrer link was used), written by `create-user-and-profile` in the transaction that creates the
account, and only when something was written; and `referrals`, the "Know a place where Compass would
fit?" form on `/referrals` (`create-place-suggestion`), which adds an optional note. Admins read them at
`/admin/places` (`get-place-suggestions`). A suggestion from `/referrals` is also posted to the staff
contact channel on Discord, with the member, the place and the note; a signup answer is not. The
member's own rows are in their data export (`me/data`).

```sql
CREATE TABLE place_suggestions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  source TEXT NOT NULL, -- 'signup' or 'referrals' (CHECK)
  place TEXT NOT NULL, -- a name or a link, up to 300 characters (checked by the API)
  note TEXT, -- up to 1000 characters: what they added on /referrals, which post at sign-up
  channel TEXT -- sign-up only: 'facebook', 'reddit', 'friend'… (the list is checked by the API)
);
```

The sign-up question is asked in steps (`common/src/heard-about.ts`,
[`user-acquisition.md`](user-acquisition.md) §4.9): `channel` is the channel the member tapped, `place` the
group or subreddit they named (the channel again, in English, when they named none) and `note` which post
it was. `channel` is null for an answer from before the steps (2026-12-25) and for a suggestion from
`/referrals`.

The answers are free text and often personal ("my friend Anna told me"), so they are never on the
profile and go with the account (`ON DELETE CASCADE`). RLS is on with no policy and `anon`/`authenticated`
have no grants on the table or its sequence, like `job_applications`: only the API reads or writes it.

### Signup Sources Table

Where a new member came from, read without asking (`common/src/signup-source.ts`): the `utm_*` tags of the
link they followed and the host of the page that link was on. The browser reads them on the page the
visitor lands on and sends them with `create-user-and-profile`, which writes the row in the transaction
that creates the account. One row per member at most; a member with none of the five values (a typed
address) has no row. `?referrer=<username>` is a different thing, on `profiles.referred_by_user_id`.

```sql
CREATE TABLE signup_sources (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  utm_source TEXT, -- the place the link was posted: 'eaforum', 'feed'
  utm_medium TEXT, -- the kind of link: 'rss', 'email'
  utm_campaign TEXT, -- one post among several in the same place
  utm_content TEXT, -- the exact group or post the link was put in: 'vegan-date'
  referring_host TEXT -- host only, without 'www.', never the path
);
```

Values are lowercase and at most 100 characters (checked by the API). The row goes with the account
(`ON DELETE CASCADE`) and is in the member's own data export. RLS is on with no policy and
`anon`/`authenticated` have no grants, like `place_suggestions`: only the API writes it. It is read in SQL,
and for one member by admins under "Private info" on the profile (`get-private-user-admin`;
[`user-acquisition.md`](user-acquisition.md) §4.9).

## Moderation Tables

### Reports Table

Stores user reports for moderation.

```sql
CREATE TABLE reports (
  id TEXT NOT NULL,
  created_time TIMESTAMPTZ NOT NULL DEFAULT now (),
  user_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  reason TEXT NOT NULL,
  comment TEXT,
  dismissed BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT reports_pkey PRIMARY KEY (id)
);
```

The sketch above is older than the table. In the migrations, the primary key is `content_id`, and since
`20261203145420_reported_conversations.sql` a report also carries its resolution: `resolved_time`,
`resolved_by` (users, `on delete set null`) and `resolution_note`.

### User Blocks Table

A member blocking another, one row per block ([`blocks.md`](blocks.md)).

```sql
create table user_blocks (
  blocker_id text not null references users (id) on delete cascade,
  blocked_id text not null references users (id) on delete cascade,
  created_time timestamptz not null default now (),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_id_idx on user_blocks (blocked_id);
```

- The pair is the primary key: a block exists once or not at all. Stored one way, enforced both ways by
  the API (`backend/shared/src/supabase/blocks.ts`, the only code that names the table).
- Both columns cascade from `users`, so deleting an account removes its blocks in both directions.
- Row level security on, no policy, and no grant to `anon` or `authenticated`: API only.
- Until both are dropped, the trigger `private_users_mirror_blocks` on `private_users` copies changes of
  `data.blockedUserIds` into this table (function `mirror_blocks_from_private_user()`), for API releases
  from before the table. `private_users.data` still holds `blockedUserIds` and `blockedByUserIds` for the
  same reason; nothing on the server reads them.

### Rate Limits Table

The buckets of the rate limiter and of the paid quotas, one row per key
([`rate-limiting.md`](rate-limiting.md)).

```sql
create unlogged table rate_limits (
  key text primary key, -- 'u:read:<uid>', 'a:public:<address>', 'q:transcribe:u:<uid>', 'g:transcribe:new'
  tokens double precision not null,
  updated_at timestamptz not null default now ()
)
with
  (fillfactor = 50);
```

- Changed by two functions. `rate_limit_take(keys, capacities, refills, costs)` takes from every
  bucket named or from none and answers one row. `rate_limit_lease(keys, capacities, refills, costs,
wants, share)` does the same and takes more than the cost when the bucket can spare it, for an API
  instance to hold and hand out without asking again; it answers what it took from each bucket. Only
  the service role may execute them.
- Unlogged: a row is updated on every request, and Postgres empties the table after a crash, which
  leaves every bucket full.
- Row level security on, no policy, and no grant to `anon` or `authenticated`: API only.
- Rows not touched for two days are deleted by the daily job.

### Profile Extractions Table

The state of a profile import (`llm-extract-profile`), so that a poll finds it on any instance of the API.

```sql
create table profile_extractions (
  cache_key text primary key,
  uid text not null,
  status text not null check (status in ('pending', 'success', 'error')),
  result jsonb,
  created_time timestamptz not null default now (),
  updated_time timestamptz not null default now ()
);

create index profile_extractions_created_time_idx on profile_extractions (created_time);
```

- `cache_key` is a hash of the request and the account. `uid` is not a foreign key: an import runs
  before the `users` row exists.
- A result counts for 24 hours, a failure for one minute, a pending mark for ten; rows older than 24
  hours are deleted by the daily job.
- Row level security on, no policy, and no grant to `anon` or `authenticated`: API only.

### Reported Conversations Tables

A 1:1 conversation a reporter chose to attach, copied as it stood when they reported
([`reported-conversations.md`](reported-conversations.md)). Row level security on, no policy: admin-only
through the API.

- `report_conversations`: one row per report with a conversation. `report_id` (primary key, references
  `reports(content_id)`), `channel_id`, `reporter_id` and `reported_id` (users, `on delete cascade`, so the
  copy goes when either deletes their account), `anchor_message_id`, `message_count`, `created_time`, and
  `purged_time`, set when the copied messages are deleted 30 days after the report is resolved.
- `report_conversation_messages`: the copied rows of `private_user_messages`, still encrypted
  (`ciphertext`, `iv`, `tag`), with `message_id`, `user_id`, `created_time`, `visibility`, `kind`,
  `is_edited`, `edited_at`. Primary key `(report_id, message_id)`.
- `report_conversation_reads`: every time an administrator opened a copy. `report_id`, `admin_id` (users,
  `on delete set null`), `read_time`. Kept with the report.

## Search and Filtering

The database includes extensive indexing for efficient searching and filtering:

1. **Full-text Search**:
   - tsvector columns for name, bio, and other text fields
   - GIN indexes for efficient full-text queries

2. **Spatial Indexes**:
   - Latitude/longitude indexes for location-based searches
3. **Array Indexes**:
   - GIN indexes on array fields (diet, political beliefs, etc.)
4. **Range Indexes**:
   - B-tree indexes on numeric ranges (age, compatibility scores)

## Security

### Row Level Security (RLS)

All tables implement RLS policies to ensure data privacy:

- **Public Read**: Anonymous users can read public profiles
- **Private Access**: Users can only access their own private data
- **Member Access**: Authenticated users have broader access

#### Client read access

The browser talks to PostgREST with the anon key only: there is no per-user Supabase JWT, so
`firebase_uid()` is null in every client query and "readable by the client" means "readable by
anyone", in bulk, up to PostgREST's row cap. A `public read ... using (true)` policy is therefore
only right for data that is public by design (prompts, options, votes and their results, the
canonical taxonomies). Every table that says something about a member — `profiles`, `users`,
`compatibility_scores`, `user_activity`, `profile_stars`, `profile_likes`, `profile_ships`,
`bookmarked_searches`, `compatibility_answers`, `profile_comments`, `user_notifications`, every
`private_*` table — has had its `anon`/`authenticated` SELECT grant revoked (migrations
`20260730_cap_profiles_users_reads.sql`, `20260731_lock_activity_stars_compat.sql`,
`20261028_lock_likes_ships.sql`, `20261028_lock_client_read_tables.sql`,
`20261105_lock_user_notifications.sql`). The client reads them one
of two ways:

- **A capped `security definer` RPC** (`get_display_users`, `get_profile_by_user_id`,
  `get_user_activity`, `get_profile_stars`) when the read is the same for every caller: it requires
  a filter, so it cannot be turned into a full-table pull, but it does not know who is asking.
- **An API endpoint** (`useAPIGetter`) when the answer depends on the viewer: `get-profile-answers`
  and `get-profile-comments` apply `canReadProfileContent` (members-only visibility, disabled and
  banned profiles, blocks in either direction, and for comments the `hidden` flag and blocked
  authors); `get-bookmarked-searches` returns the caller's own rows only.

`user_events` is the one table the client writes directly: analytics go in through the anon key, so `anon` holds
INSERT and nothing else, and the `anyone can insert` policy is its only policy
(`supabase/migrations/20261107133247_user_events_insert_only.sql`). Only the backend's service role reads it.

Per-field profile visibility ([`profile-visibility.md`](profile-visibility.md)) adds three things here.
`profiles.field_visibility` (jsonb) holds a member's per-field audience exceptions. `profile_access`
(`owner_id`, `viewer_id`, `status`) records who an owner has approved to see their `connected` fields; it
has RLS with no policy and no `anon`/`authenticated` grants, and is read only through
`get-profile-access`. And the `public read` policies on `profile_interests`, `profile_causes` and
`profile_work` go through `profile_field_is_public()`, so those tables answer only for a public,
enabled, unbanned profile that has not narrowed that field
(`supabase/migrations/20261115120000_profile_field_visibility.sql`).

When adding a table, do not write a `public read` policy unless the data really is public. Reach for
an endpoint first, and an RPC only for a read that is identical for everyone.

Longer term, the reason all of this lives outside the database is that RLS cannot see the Firebase
user. Two ways to change that, in order of how much they move:

1. **Mint a Supabase JWT from the Firebase token** so the client is `authenticated` with a real
   `firebase_uid()`. Supabase accepts third-party JWTs (Firebase is a supported provider); the web
   would pass the Firebase ID token to the Supabase client and self-scoped `creator_id =
firebase_uid()` policies would start doing their job, without an API hop. Every policy that
   currently assumes `anon` has to be rechecked, and `firebase_uid()` has to read the claim the way
   the token carries it.
2. **Move auth to Supabase Auth entirely.** Gives RLS a first-class `auth.uid()`, at the cost of
   migrating every account, the Capacitor shells, and everything keyed on Firebase uids (which are
   also the Supabase `users.id`).

### Authentication

User authentication is managed through Firebase Auth, with user IDs synchronized between Firebase and the database.

## Performance Optimization

### Indexing Strategy

1. **Primary Keys**: All tables have primary key constraints with automatic indexes
2. **Foreign Keys**: Indexed foreign key relationships for join performance
3. **Query Patterns**: Indexes optimized for common query patterns (recent activity, filtering, searching)
4. **Composite Indexes**: Multi-column indexes for complex filtering scenarios

### Caching Considerations

- Timestamp-based caching invalidation using `last_modification_time`
- Materialized views for expensive computed fields
- Strategic denormalization for frequently accessed data

## Data Integrity

### Constraints

1. **Foreign Key Constraints**: Maintain referential integrity between related tables
2. **Check Constraints**: Validate data correctness at the database level
3. **Unique Constraints**: Prevent duplicate records where inappropriate
4. **Not Null Constraints**: Ensure required fields are always populated

### Triggers

1. **Timestamp Updates**: Automatic updating of modification timestamps
2. **Search Index Updates**: Real-time updates to full-text search indexes
3. **Data Validation**: Pre-insert/update validation of data consistency

## Migration Strategy

Database schema changes are managed by the Supabase CLI through files in `/supabase/migrations/`. See
[database-migrations.md](database-migrations.md).

## Backup and Recovery

Regular database backups are performed with:

- Point-in-time recovery capabilities
- Cross-region replication for disaster recovery
- Automated backup retention policies

## Monitoring

Database performance is monitored through:

- Query performance analysis
- Index usage statistics
- Connection pool utilization
- Storage capacity tracking

---

_Last Updated: March 2026_
