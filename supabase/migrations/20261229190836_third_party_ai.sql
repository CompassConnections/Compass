-- The member's own choice about third-party AI (docs/third-party-ai.md, proposal 81).
--
--   profiles.third_party_ai   on:  Compass may use AI models run by a third party for this member:
--                                  the check for obvious abuse of the first messages written to
--                                  them, auto-fill of the profile, the duplicate check of a new
--                                  interest, cause or line of work, and the help assistant.
--                             off: none of them. First messages written to this member are checked
--                                  by the fixed rules alone, and auto-fill is not shown.
--
-- On by default, for the members who exist as for new ones: these ran for everyone before this
-- column, and a member turns it off in onboarding or in the settings. Only the owner reads the
-- column (`OWNER_ONLY_COLUMNS`); a sender learns its effect on a first message in the composer.

alter table public.profiles
  add column if not exists third_party_ai boolean not null default true;

comment on column public.profiles.third_party_ai is 'Whether Compass may use third-party AI models for this member (docs/third-party-ai.md): the check of the first messages written to them, auto-fill, the duplicate check of a new option, the help assistant. On unless turned off.';
