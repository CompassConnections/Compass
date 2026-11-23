-- Who a contact message is from, and what it is about.
--
-- The contact form is open to visitors, who until now could only say who they were inside the message
-- itself. These three are what they type into the form, all optional: a name, an address to reply to,
-- and a subject line. A signed-in member is identified by `user_id` and is only asked for the subject.
--
-- None of it is verified: `name` and `email` are whatever the sender typed.
--
-- The table has row level security on and no policies, so none of these is readable through PostgREST.
alter table contact
  add column if not exists name text,
  add column if not exists email text,
  add column if not exists subject text;
