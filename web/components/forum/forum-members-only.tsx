import {Col} from 'web/components/layout/col'
import {SignUpButton} from 'web/components/nav/sidebar'
import {sectionTitle} from 'web/components/widgets/headings'
import {linkClass} from 'web/components/widgets/site-link'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {promptSignIn} from 'web/lib/util/signup'

/**
 * What a signed-out visitor gets on `/forum` and on a thread's address (docs/forum.md §1): the
 * sign-in prompt and nothing else. Nothing of the forum was fetched to draw it: no title, no
 * excerpt, no count, not even whether the thread exists. Built like the members-only panel of a
 * profile (`MembersOnlyPanel` in `profile-info.tsx`).
 */
export function ForumMembersOnly() {
  const t = useT()

  return (
    // `px-2`: the forum's own pages sit 16px in on a phone, inside `PageBase`'s `p-2`.
    <div className="px-2">
      <Col
        data-testid="forum-members-only"
        className={cn(surface, 'mx-auto mt-10 w-full max-w-xl gap-5 p-7')}
      >
        {/* No "Members only" label above it: the heading says the same. */}
        <h1 className={cn(sectionTitle, 'mt-0')}>
          {t('forum.members_only.title', 'The forum is for members')}
        </h1>

        <p className="text-fg-muted max-w-[46ch] text-body leading-relaxed">
          {t(
            'forum.members_only.body',
            'Members talk among themselves in the forum, away from the open web and search engines. Sign in to read and write.',
          )}
        </p>

        <Col className="gap-3 pt-1 sm:max-w-sm">
          <SignUpButton text={t('forum.members_only.signup', 'Join Compass for free')} />
          <div className="text-fg-subtle text-small">
            {t('profile.info.already_member', 'Already a member?')}{' '}
            <button type="button" className={linkClass} onClick={promptSignIn}>
              {t('profile.info.sign_in', 'Sign in')}
            </button>
          </div>
        </Col>
      </Col>
    </div>
  )
}
