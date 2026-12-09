-- Two additions to the verification of a space (docs/spaces.md §5.2 and §5.3).
--
--   space_members.verified_senders_only       the member's own choice: only members verified in this
--                                             space can start a conversation with them. Only read for a
--                                             verifiable space (Impact), and only while the row is a
--                                             membership. It goes with the row when the member leaves.
--   space_verification_requests.linkedin_url  the LinkedIn profile sent with a request, apart from the
--                                             other link: it is the main way a request is checked, and
--                                             the form asks for it first. Evidence like the rest, so it
--                                             is cleared when the request is decided.
--
-- Both tables are readable by the API's service role only (RLS with no policy, grants revoked), so
-- neither column is exposed to the anonymous client.

alter table space_members
  add column if not exists verified_senders_only boolean not null default false;

comment on column space_members.verified_senders_only is 'Only members verified in this space can start a conversation with this member (docs/spaces.md §5.3). Conversations that exist stay, and the member can still write to anyone.';

alter table space_verification_requests
  add column if not exists linkedin_url text;

comment on column space_verification_requests.linkedin_url is 'The LinkedIn profile sent with the request (docs/spaces.md §5.2). Cleared on decision, like the other evidence.';
