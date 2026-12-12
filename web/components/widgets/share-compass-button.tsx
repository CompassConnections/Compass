import {ShareIcon} from '@heroicons/react/24/outline'
import {
  getFacebookShareCompassUrl,
  getLinkedInShareCompassUrl,
  getXShareCompassUrl,
} from 'common/socials'
import {type SpaceSlug} from 'common/spaces'
import {SHARE_CTA_BUTTON_CLASS} from 'web/components/widgets/share-cta-button'
import {SharePanel} from 'web/components/widgets/share-panel'
import {useT} from 'web/lib/locale'

/**
 * The "Share Compass" CTA on /about and /referrals: the same panel the profile pages' share button
 * opens, wearing the filled amber CTA instead of the outlined icon button.
 *
 * It used to go straight to the OS share sheet and fall back to copying the bare link — which meant
 * desktop, where most of these shares are actually written, got a naked URL and none of the message
 * the sheet would have carried. The panel gives every route its own row: the link alone for a chat
 * that's already happening, the ready-made blurb for an email or DM, and the networks where a
 * post about Compass has somewhere to land.
 *
 * The copy is held here rather than at each call site because both pages want the identical message —
 * only the URL differs, carrying the sharer's `?referrer=` tag.
 *
 * Note of 2026-11-29: /about no longer has this button. It is on /referrals, in the share prompt
 * (`share-prompt.tsx`), on the onboarding soft gate for a members-only profile, and in the panel
 * before deleting an account (`donate-before-delete.tsx`). The copy is still held here for all four.
 * With `space` (/referrals, when the link opens one of the member's spaces) the message and the post
 * are about that space.
 */
export function ShareCompassButton(props: {
  /** The link to share — pass the referrer-tagged one so the share is credited to the sharer. */
  url: string
  /** Trigger label. Defaults to "Share Compass". */
  label?: string
  /** Layout classes for the trigger's wrapper — the CTA's own styling is fixed. */
  className?: string
  /** Extra props on every `sharecompass` event, to tell where the share started. */
  trackingProps?: Record<string, string>
  /** Which edge the phone sheet hangs from — see `SharePanel`. */
  mobileSheet?: 'top' | 'bottom'
  /**
   * Replaces the filled amber CTA on the trigger, for the one place where sharing is the fallback
   * rather than the main ask and must not outweigh the button above it.
   */
  triggerClassName?: string
  /** The space the link opens, if it opens one: the message and the post then name that space. */
  space?: SpaceSlug
}) {
  const {url, label, className, trackingProps, mobileSheet, triggerClassName, space} = props
  const t = useT()

  return (
    <SharePanel
      className={className}
      triggerClassName={triggerClassName ?? SHARE_CTA_BUTTON_CLASS}
      url={url}
      copyMessage={getShareCompassText(t, space)}
      xShareUrl={getXShareCompassUrl(t, url, space)}
      linkedinUrl={getLinkedInShareCompassUrl(t, url, space)}
      facebookUrl={getFacebookShareCompassUrl(url)}
      eventTrackingName="sharecompass"
      trackingProps={trackingProps}
      mobileSheet={mobileSheet}
      shareData={{
        // A new key since 2026-11-29, like the message below: fr and de resolve ahead of the English.
        title: t('about.share.title.v2', "Compass, a site I think you'd like"),
        text: getShareCompassText(t, space),
      }}
    >
      <ShareIcon className="size-icon-sm" strokeWidth={2} aria-hidden="true" />
      {label ?? t('about.share.button_cta', 'Share Compass')}
    </SharePanel>
  )
}

/**
 * The referral message itself — what the OS share sheet carries, and what "Copy message" puts on the
 * clipboard.
 *
 * Two paragraphs, and long for a share sheet, deliberately: this is the message a person sends their
 * friends, so it carries the same three beats as /about's ShareStrip — what Compass is, how it works,
 * and why bringing someone is in the sharer's own interest, not a favour. The closing line is mutual on
 * purpose: the receiver reads it, but the sender has to feel it too.
 *
 * Note of 2026-11-29: the ShareStrip on /about is gone, and the wording is the one of
 * docs/positioning.md §6 (`.v2` key). The first paragraph says what Compass is and how it works in the
 * terms no other app can print (long written profiles, searching yourself, a first message of a
 * paragraph); the second keeps the mutual line in one sentence the friend can follow. A space's
 * message is one paragraph: it names the space and who is in it, and leaves the case for passing it
 * on to the general one.
 *
 * Note of 2026-12-12: "a page" where the messages said "long profiles" (a friend who has not seen
 * one reads "long" as the effort asked of them), and "no paywall" where the general one said "no
 * investors". New keys, since fr and de resolve ahead of the English fallback.
 */
const getShareCompassText = (t: ReturnType<typeof useT>, space?: SpaceSlug) => {
  if (space === 'vegan')
    return t(
      'vegan.share.text.v2',
      "Hi! I think you'd like the Vegan space on Compass, a free site to find a life partner and close friends. Everyone in the space is vegan. People write a page about who they are and what has to match, and a first message has to be a paragraph about what the other person wrote.",
    )
  if (space === 'impact')
    return t(
      'impact.share.text.v2',
      "Hi! I think you'd like the Impact space on Compass, a free site to find a life partner and close friends. It's for people who give their work, their money or their time to others. People write a page about who they are and what has to match, and a first message has to be a paragraph about what the other person wrote.",
    )
  if (space === 'covid-conscious')
    return t(
      'covid-conscious.share.text.v2',
      "Hi! I think you'd like the Covid-conscious space on Compass, a free site to find a life partner and close friends. Everyone in the space takes precautions against COVID. People write a page about who they are and what has to match, and a first message has to be a paragraph about what the other person wrote.",
    )
  return t(
    'about.share.text.v3',
    "Hi! I think you'd like Compass. It's a free site to find a life partner and close friends, without swiping: people write a page about who they are and what has to match, and you search them yourself. A first message has to be a paragraph about what the other person wrote.\n\nNo ads, no paywall, run by volunteers. The more people write a profile, the better the search gets for both of us, so pass it on if someone comes to mind.",
  )
}
