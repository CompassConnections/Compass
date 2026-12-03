-- A "trending" order for the proposals list (`/vote`), which becomes the list's default.
--
-- Newest first ignored support: a proposal losing 0 to 13 could sit above one winning 17 to 0. Ranking
-- on support alone has the opposite fault, since the proposals that opened with the site have had
-- the longest to collect ballots and would hold the top for good. So the score is net support
-- discounted by age:
--
--   (for - against + 1) / sqrt(age in days + 1)
--
-- The +1 is the head start of a proposal with no ballots yet: it enters in the upper part of the
-- list and slides down within a week unless members back it. The square root is a slow discount, so
-- a well supported old proposal stays in the upper half. Abstentions count for neither side.
--
-- Only the `order by` changes. Columns, arguments and grants are those of the function it replaces,
-- and the other four orders are untouched, so a client that still asks for 'recent' gets what it got.
create or replace function public.get_votes_with_results(order_by text default 'recent'::text, only_vote_id bigint default null::bigint)
    returns table
            (
                id            bigint,
                title         text,
                description   jsonb,
                created_time  timestamp with time zone,
                edited_time   timestamp with time zone,
                creator_id    text,
                is_anonymous  boolean,
                status        text,
                votes_for     integer,
                votes_against integer,
                votes_abstain integer,
                priority      integer,
                comment_count integer,
                top_for       jsonb,
                top_against   jsonb
            )
    language sql
    stable security definer
    set search_path to 'public'
as
$$
with results as (select v.id,
                        v.title,
                        v.description,
                        v.created_time,
                        v.edited_time,
                        case when v.is_anonymous then null else v.creator_id end   as creator_id,
                        v.is_anonymous,
                        v.status,
                        coalesce(sum(case when r.choice = 1 then 1 else 0 end), 0)  as votes_for,
                        coalesce(sum(case when r.choice = -1 then 1 else 0 end), 0) as votes_against,
                        coalesce(sum(case when r.choice = 0 then 1 else 0 end), 0)  as votes_abstain,
                        coalesce(sum(r.priority), 0)::float /
                        greatest(coalesce(sum(case when r.choice = 1 then 1 else 0 end), 1), 1) * 100 /
                        3                                                           as priority,
                        -- Counted in a subquery rather than another left join: joining both children
                        -- multiplies the rows and inflates every vote tally.
                        (select count(*)
                         from vote_comments c
                         where c.vote_id = v.id
                           and not c.hidden)                                        as comment_count,
                        top_argument(v.id, 'for')                                   as top_for,
                        top_argument(v.id, 'against')                               as top_against
                 from votes v
                          left join vote_results r on v.id = r.vote_id
                 where only_vote_id is null
                    or v.id = only_vote_id
                 group by v.id)
select id,
       title,
       description,
       created_time,
       edited_time,
       creator_id,
       is_anonymous,
       status,
       votes_for,
       votes_against,
       votes_abstain,
       priority,
       comment_count,
       top_for,
       top_against
from results
order by case
             when order_by = 'trending' then
                 (votes_for - votes_against + 1) /
                 -- `greatest` because a clock a little ahead of the database would make the age
                 -- negative, and the root of a negative number is an error, not a bad rank.
                 sqrt(greatest(extract(epoch from now() - created_time), 0) / 86400 + 1)
             end desc,
         case when order_by = 'trending' then created_time end desc,
         case when order_by = 'recent' then created_time end desc,
         case when order_by = 'mostVoted' then (votes_for + votes_against + votes_abstain) end desc,
         case when order_by = 'mostVoted' then created_time end desc,
         case when order_by = 'mostDiscussed' then comment_count end desc,
         case when order_by = 'mostDiscussed' then created_time end desc,
         case when order_by = 'priority' then priority end desc,
         case when order_by = 'priority' then created_time end desc;
$$;
