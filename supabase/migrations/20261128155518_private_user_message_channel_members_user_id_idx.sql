-- The conversations one member is in, by member.
--
-- `private_user_message_channel_members` is indexed on (channel_id, user_id) only, so every lookup by
-- member is a sequential scan of the whole table: the inbox (`get-channel-memberships`, on every load)
-- and, since the reply figures beside the Message button (docs/first-messages.md, "Reply statistics"),
-- every profile view (`helpers/first-message-replies.ts`). Measured on a throwaway database with 80,000
-- membership rows, a member in 16 conversations took 17 ms before and 2 ms after.
--
-- Plain, not `concurrently`: a migration runs in a transaction, and the table is small enough that the
-- brief lock while it builds is not noticed.
create index if not exists private_user_message_channel_members_user_id_idx
  on private_user_message_channel_members (user_id);
