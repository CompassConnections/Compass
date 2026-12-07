# A covid-cautious space, and fields for health and pace of life: proposal

**Status: proposal, 2026-12-06. Nothing is built.** A survey (§4) decides whether the space opens. The
rules for what may become a space are in [`spaces.md`](spaces.md) §2.

## 1. Why

A member who is covid-cautious and chronically ill asked for a filter or a space for either group. What
she described, and what it means for the goal of more life partnerships:

- **Covid precautions are a requirement.** Most people who take them only want a partner who takes them
  too, or who is willing to. A partner who does not brings the risk home.
- **Chronic illness or disability is not.** Most are open to a partner who is not ill. Their difficulty is
  the other side: finding people _willing_ to date someone who is.
- **The default assumptions of a dating app exclude them:** travel, sport, hiking. They want a place where
  limits are understood without explaining.
- **Refresh Connections, the app for covid-cautious people, has closed** (its site says it is no longer
  available). Its users have no replacement.

This is one member's account. The survey of §4 is there to confirm it.

## 2. What the numbers say

- **4%** of US adults wear a mask in stores all or most of the time; 80% rarely or never do (Pew, October 2024).
- **28.7%** of US adults report a functional disability (CDC, 2022).
- So **at most 1 in 7** disabled adults is covid-cautious, even if every regular masker were disabled.
- No survey gives the reverse. Our estimate, not a measurement: most covid-cautious people are so because
  of their own health or that of someone they live with, and a minority are healthy people avoiding long
  COVID or acting out of care for others.

The two groups are therefore not one: covid-cautious sits mostly inside chronically ill, and most of
chronically ill sits outside covid-cautious.

## 3. Proposal

In order of expected partnerships. The first three are for all of Compass and need no space.

1. **A "COVID precautions" field, with what I need from a partner.** What I do (a short list of
   practices), and what I need: already does the same, willing to adopt mine, or no need. Shown on the
   profile, filterable, and a candidate dealbreaker in the score
   ([`compatibility-score.md`](compatibility-score.md)). "Willing to adopt mine" is what widens the pool
   beyond the covid-cautious community.
2. **"Open to a partner with a chronic illness or disability."** A tick any member can set, and a filter
   for the members it concerns. It filters people _in_ on willingness, so it keeps the rule behind the
   free-text accessibility field (`optional-profile-form.tsx`): no taxonomy of conditions, and no way to
   filter people out by disability.
3. **Pace-of-life fields, asked to everyone.** Energy, travel, how active a week looks, worded as
   lifestyle and not as a condition.
4. **A covid-cautious space,** opened only if the survey passes the bar of §4.
   - **Entry by practice, not by health:** a statement the member confirms ("I take precautions against
     COVID in my daily life"), self-declared and backed by reports, as in the Impact space. Healthy
     cautious people belong.
   - **Not verifiable,** like the vegan space.
   - **Cards lead with the precautions** of item 1 and the pace of life of item 3.
5. **No space for chronic illness or disability, and no merged space.** Requiring both traits shuts out
   healthy cautious people; accepting either admits the non-cautious majority, who are the people a
   cautious member cannot safely date.

Against the three tests of `spaces.md` §2, as judged today:

| Test             | Covid-cautious | Chronic illness / disability |
| ---------------- | -------------- | ---------------------------- |
| **Requirement**  | Yes            | No for most                  |
| **Belonging**    | Yes            | Partly: too varied           |
| **Self-concept** | Mostly yes     | Split                        |

A caution: a member in several small groups at once (vegan, queer, covid-cautious) can reduce their pool
to nobody by choosing "only my spaces". Items 1 and 2 serve them better than a wall.

## 4. Research before building the space

A short form, posted by the member in the communities she knows. One link per community, so the answers
can be compared.

| Question                                                                         | Decides                               |
| -------------------------------------------------------------------------------- | ------------------------------------- |
| What are you looking for: life partner, dating, friends, community?              | Whether the space yields partnerships |
| Would you date someone not cautious today who commits to your precautions?       | The entry rule, and the field of §3.1 |
| Why do you take precautions (several allowed)? Do you have a chronic illness?    | The overlap of §2                     |
| Do you want a partner who is also chronically ill or disabled: only, prefer, no? | Confirms or overturns §3.5            |
| Where do you live? Would you start long-distance or relocate?                    | Whether a thin group can form couples |
| Age, gender, who you are looking for                                             | Whether the mix allows pairs          |
| What would make you trust that members are cautious? What must a profile show?   | The rule and the card                 |
| Where are you looking since Refresh closed, and what did it get right?           | What to copy                          |
| Leave an email to be told when it opens                                          | Demand, counted in emails, not intent |

**Where:** r/cc4cc first, then r/COVIDConnections and r/COVID_Cautious_Chat, wherever Refresh users
regrouped, the Facebook group "Still Coviding… Dating Edition", and r/ZeroCovidCommunity with its
moderators' approval. Not r/covidlonghaulers or r/chronicillness, which are support communities. Sizes and
rules of these are not checked.

**Bar to open the space:** 100 emails, at least half of them from people seeking a life partner. Below
it, build items 1 to 3 only.

## 5. Open

- How many current members would belong. Not measured.
- The list of practices in the precautions field, to draft with covid-cautious members.
- Whether the Refresh founder would point former users to the form.

## 6. When implementing

Read the survey's answers first: they settle the entry rule, the list of practices and whether item 4 is
built at all. Then:

- **Fields (items 1 to 3)** follow [`profile-fields.md`](profile-fields.md): choices in
  `common/src/choices.ts`, columns on `profiles`, an audience in `common/src/profiles/visibility.ts`,
  filters per [`filters.md`](filters.md). They do not depend on the space and can ship before it.
- **The partner requirement of item 1** as a dealbreaker or a graded factor goes through
  [`compatibility-score.md`](compatibility-score.md) first, then `common/src/profiles/compatibility-factors.ts`.
  A blank must pass, as for every other field.
- **Item 2 must stay a filter-in.** Do not add a list of conditions, and leave the free-text
  `accessibility_notes` as it is (see the comment above it in `web/components/optional-profile-form.tsx`).
- **The space (item 4)** is a third entry in `SPACES` of `common/src/spaces.ts` (`verifiable: false`,
  `hasPaths: false`), modelled on Impact for joining (a confirmed statement) and on Vegan for trust (no
  badge, a report reason of its own). Everything else is in [`spaces.md`](spaces.md): landing page and
  onboarding (§7, §9), the wording blocks (§9.2, §9.3), reserved slugs (§9), existing members (§10).
- **Wording** of the landing page is drafted with covid-cautious members, as the vegan one was written in
  a vegan's voice (`spaces.md` §9.2), and checked against [`page-roles.md`](page-roles.md).

## Sources

- [Pew, Americans' views on COVID-19 risk (February 2025)](https://www.pewresearch.org/politics/2025/02/12/americans-views-on-covid-19-risk-and-the-countrys-response-to-health-emergencies/)
- [CDC, Disability and Health Data Now](https://www.cdc.gov/disability-and-health/articles-documents/disability-and-health-data-now.html)
- [Refresh Connections](https://www.refreshconnections.com/)
