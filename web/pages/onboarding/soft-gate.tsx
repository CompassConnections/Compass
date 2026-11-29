import {ArrowRightIcon} from '@heroicons/react/24/outline'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {SPACES} from 'common/spaces'
import Link from 'next/link'
import Router from 'next/router'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {PageBase} from 'web/components/page-base'
import {ProfileCardViewer} from 'web/components/profile-card-viewer'
import {SEO} from 'web/components/SEO'
import {screenTitle} from 'web/components/widgets/headings'
import {ShareCompassButton} from 'web/components/widgets/share-compass-button'
import {SHARE_CTA_BUTTON_CLASS} from 'web/components/widgets/share-cta-button'
import {ShareProfileButton} from 'web/components/widgets/share-profile-button'
import {surface} from 'web/components/widgets/surface'
import {useProfile} from 'web/hooks/use-profile'
import {useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** Same marker treatment as the onboarding steps, so the end of the flow matches its start. */
// function Bullets({items}: {items: string[]}) {
//   return (
//     <ul className="space-y-3">
//       {items.map((item) => (
//         <li key={item} className="flex items-start gap-3">
//           {/* bg-green-500/N rather than bg-green-200: the latter's light-theme value is a raw hex
//               string in globals.css, which breaks Tailwind's rgb(var(...) / alpha) composition and
//               renders invisibly. */}
//           <span className="mt-0.5 w-5 h-5 rounded-full bg-green-500/15 ring-1 ring-green-500/40 flex items-center justify-center shrink-0">
//             <CheckIcon className="w-3 h-3 text-green-500" strokeWidth={2.5} />
//           </span>
//           <span className="text-ink-700">{item}</span>
//         </li>
//       ))}
//     </ul>
//   )
// }

export default function SoftGatePage() {
  const user = useUser()
  const t = useT()
  const profile = useProfile()
  const landingSpace = useSpaces().memberships.find((m) => m.source === 'landing')?.space

  const handleExplore = () => {
    // A member who signed up from a space's page goes to that space's directory (docs/spaces.md §7).
    Router.push(`${landingSpace ? SPACES[landingSpace].href : '/'}?fromSignup=true`)
  }

  const handleRefine = () => {
    Router.push(`/${user?.username ?? ''}`)
  }

  // Members-only is the default, so this is the common case. A link to such a profile shows an
  // outsider a name and a sign-up wall, and its preview on a social network is built from public
  // fields only — so "share your profile to be found" would be a promise the link cannot keep. These
  // members are asked to share Compass itself instead. Keyed on the profile-wide default alone: a
  // members-only profile with a few fields opened up still reads as members-only here.
  const membersOnly = profile?.visibility !== 'public'

  return (
    <PageBase trackPageView={'soft gate'}>
      {/* `SEO` appends "| Compass" to the title itself, so the title is the bare sentence: it was
          "Your profile is live - Compass", which rendered with Compass twice. */}
      <SEO
        title={t('onboarding.soft-gate.seo.title.v2', 'Your profile is live')}
        description={t(
          'onboarding.soft-gate.seo.description.v2',
          'Your profile is live on Compass. Invite the people you would like to find there.',
        )}
      />
      <Col className="min-h-screen items-center justify-center px-5 py-10">
        <div className={cn(surface, 'w-full max-w-xl p-6 sm:p-10')}>
          <h1 className={cn(screenTitle, 'mb-6')}>
            {t('onboarding.soft-gate.title', 'Your profile is live')}
          </h1>

          {profile && user && (
            <Col className="gap-4 items-center mb-7">
              <ProfileCardViewer user={user} profile={profile} />
              <p className="text-body text-fg-muted leading-relaxed">
                {membersOnly
                  ? t(
                      'onboarding.soft-gate.profile_card_members_only',
                      "This is your profile card. Rest assured that only signed-in members can see it. We recommend you invite the people you'd like to find here.",
                    )
                  : t(
                      'onboarding.soft-gate.profile_card',
                      'This is your profile card. Sharing it online is the quickest way to be found by the people you are looking for.',
                    )}
              </p>
              {user?.username && membersOnly && (
                <>
                  {/* Referrer-tagged like /about and /referrals, so the invite is still credited. */}
                  <ShareCompassButton
                    url={`${DEPLOYED_WEB_URL}/?referrer=${user.username}`}
                    trackingProps={{source: 'soft gate'}}
                    mobileSheet="bottom"
                  />
                  {/* Kept small on purpose: most of these members never chose members-only, it is the
                      default, so the way out should be findable — but pushing it would undercut that
                      default. The visibility choice is the first section of the profile form. */}
                  <Link
                    href="/profile"
                    className="text-small text-fg-muted hover:text-fg underline underline-offset-4 transition-colors"
                  >
                    {t(
                      'onboarding.soft-gate.make_public',
                      'Want to be found from outside Compass? Make your profile public',
                    )}
                  </Link>
                </>
              )}
              {user?.username && !membersOnly && (
                // The same panel the profile header's share button opens (copy the link, OS sheet or
                // X/LinkedIn), wearing the CTA look. Sheet rises from the bottom: the button sits low
                // on the screen, under the card.
                <ShareProfileButton
                  username={user.username}
                  triggerClassName={SHARE_CTA_BUTTON_CLASS}
                  label={t('onboarding.soft-gate.share_button', 'Share My Profile')}
                  mobileSheet="bottom"
                />
              )}
            </Col>
          )}

          {/*<Col className="gap-4 text-base text-ink-700 leading-relaxed">*/}
          {/*  /!*<p>*!/*/}
          {/*  /!*  {t(*!/*/}
          {/*  /!*    'onboarding.soft-gate.intro',*!/*/}
          {/*  /!*    "You've answered your first compatibility questions and shared your top interests.",*!/*/}
          {/*  /!*  )}*!/*/}
          {/*  /!*</p>*!/*/}
          {/*  /!*<p>{t('onboarding.soft-gate.what_it_means', "Here's what that means for you:")}</p>*!/*/}

          {/*  /!*<li>*!/*/}
          {/*  /!*  {t("onboarding.soft-gate.bullet1", "Compatibility scores now reflect your values and preferences")}*!/*/}
          {/*  /!*</li>*!/*/}
          {/*  /!* Two things the three /onboarding steps did not already say. The previous bullets*/}
          {/*      restated step 3 (what a score reflects), which a reader on Reddit flagged as padding. *!/*/}
          {/*  <Bullets*/}
          {/*    items={[*/}
          {/*      t(*/}
          {/*        'onboarding.soft-gate.bullet2',*/}
          {/*        'Members can now find you through search and filters.',*/}
          {/*      ),*/}
          {/*      t(*/}
          {/*        'onboarding.soft-gate.bullet3',*/}
          {/*        'Edit your profile or answer more questions whenever you like. Both change who you match with.',*/}
          {/*      ),*/}
          {/*    ]}*/}
          {/*  />*/}
          {/*</Col>*/}

          <Col className="gap-4 mt-9">
            {/* primary-500 (not primary-50/900) for the tint: this ramp inverts between themes
                (900 is a deep bronze in light mode but a near-cream tint in dark mode), so only the
                500 step is the same RGB in both and gives a consistent amber tint via opacity.
                text-primary-700 needs no dark: override — it already inverts to a readable
                light-on-dark tone on its own, same as the rest of the ramp. */}
            <Button
              onClick={handleExplore}
              size="lg"
              color="none"
              className="w-full rounded-card! gap-2 border border-accent/30 bg-accent/10 font-semibold text-accent-fg transition-colors hover:border-accent/50 hover:bg-accent/15"
            >
              {t('onboarding.soft-gate.explore_button', 'Browse members')}
              <ArrowRightIcon className="size-icon-sm" />
            </Button>

            {/* Was `text-ink-500` at 3.5:1. This is the escape hatch from a screen whose primary
                action sends you away from your own profile, so it has to be legible. */}
            <button
              onClick={handleRefine}
              className="text-small font-medium text-fg-muted hover:text-fg underline underline-offset-4 transition-colors"
            >
              {t('onboarding.soft-gate.refine_button', 'Edit my profile')}
            </button>
          </Col>
        </div>
      </Col>
    </PageBase>
  )
}
