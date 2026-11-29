-- Requests for the Verified badge of a verifiable space (docs/spaces.md §5.2). A member sends one
-- private piece of evidence for one path; a moderator approves or declines.
--
-- Everything the member sent is sensitive (where they work, what they give, what they earn), so:
--   * the table is readable by the API's service role only, like `space_members`;
--   * uploaded receipts go to the private storage bucket, and `evidence_files` holds their paths there;
--   * on decision the evidence columns are cleared and the files deleted. Only the decision, its date,
--     the path and the moderator are kept.

create table if not exists space_verification_requests (
  id bigint generated always as identity primary key,
  created_time timestamptz not null default now(),
  user_id text not null references users (id) on delete cascade,
  space text not null,
  -- The path the evidence supports: work, giving, time or preparing.
  path text not null,
  evidence_url text,
  evidence_files text[] not null default '{}',
  -- Receipts do not show income, so the 10% is checked against what the member states.
  stated_income text,
  note text,
  status text not null default 'pending',
  decided_at timestamptz,
  decided_by text references users (id) on delete set null,
  -- Told to the member when declined, so they can apply again.
  reason text,
  constraint space_verification_requests_status_check check (status in ('pending', 'approved', 'declined'))
);

-- One request waiting per member and space: sending again replaces it.
create unique index if not exists space_verification_requests_pending_key
  on space_verification_requests (user_id, space) where status = 'pending';

-- The admin queue, oldest first.
create index if not exists space_verification_requests_queue_idx
  on space_verification_requests (created_time) where status = 'pending';

alter table space_verification_requests enable row level security;

revoke all on table space_verification_requests from anon, authenticated;

revoke all on sequence space_verification_requests_id_seq from anon, authenticated;
