-- Forum posts hidden by reports (docs/forum.md §6, docs/automatic-moderation.md).
--
-- Once two established members have reported a thread or a reply, the API hides it without waiting
-- for a moderator. `hidden` is the same flag a moderator sets, so every reader already leaves the
-- post out; this column says who took the last decision on it, which is what the words in its place
-- depend on ("Hidden after reports" and not "Removed by a moderator") and what keeps the automatic
-- hide to once: it only touches a post nobody has decided on yet (null), so a post a moderator
-- restored or removed is not hidden again by later reports.
--
-- Null on every existing row, which reads as before: a hidden post with no value was removed by a
-- moderator.

alter table forum_threads
  add column if not exists hide_decided_by text,
  add constraint forum_threads_hide_decided_by_check
    check (hide_decided_by in ('reports', 'moderator'));

alter table forum_replies
  add column if not exists hide_decided_by text,
  add constraint forum_replies_hide_decided_by_check
    check (hide_decided_by in ('reports', 'moderator'));
