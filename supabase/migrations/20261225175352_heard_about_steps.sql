-- Which group or post brought a new member (common/src/heard-about.ts, docs/user-acquisition.md §4.9).
--
-- "Where did you hear about Compass?" took one line of free text, and most people wrote "Facebook". It
-- is now asked in steps: the channel (one tap), then the group or subreddit, then which post. And a
-- link we post ourselves can name the group in `utm_content`, which the referring site never does.
--
--   * `place_suggestions.channel`: the channel tapped at sign-up ('facebook', 'reddit', 'friend'…; the
--     list is checked by the API). `place` then holds the group or subreddit, or the channel again when
--     none was named, and `note` which post it was. Null for an answer from before the steps, and for a
--     suggestion from /referrals.
--   * `signup_sources.utm_content`: lowercase, at most 100 characters, like the other tags.

alter table place_suggestions
  add column if not exists channel text;

alter table signup_sources
  add column if not exists utm_content text;
