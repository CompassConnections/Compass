-- A fifth reason a login that never became an account is deleted: an administrator did it, at
-- /admin/delete-account (docs/account-deletion.md). The four others are the sweep's and the person's
-- own (common/src/unfinished-signups.ts).
alter table unfinished_signups
  drop constraint if exists unfinished_signups_delete_reason_check;

alter table unfinished_signups
  add constraint unfinished_signups_delete_reason_check
  check (delete_reason = any (array['grace_expired', 'stale', 'no_email', 'self', 'admin']));
