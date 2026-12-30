import {AboutSettings} from 'web/components/about-settings'
import {HomeLoadingAnimation} from 'web/components/home/home-loading-animation'
import {Col} from 'web/components/layout/col'
import {UncontrolledTabs} from 'web/components/layout/tabs'
import {NoSEO} from 'web/components/NoSEO'
import {NotificationSettings} from 'web/components/notifications'
import {PageBase} from 'web/components/page-base'
import {GeneralSettings} from 'web/components/settings/general-settings'
import {Title} from 'web/components/widgets/title'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {useDeletingAccount} from 'web/lib/account-deletion'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** The container the section index reads. See `SettingsCard`. */
export const SETTINGS_SECTIONS_ROOT = '[data-settings-sections]'

export default function SettingsPage() {
  const t = useT()
  useRedirectIfSignedOut()
  // The account is being deleted: the loading mark until the home page is drawn, where the page
  // used to empty at the sign-out and go to `/signin` on the way (`web/lib/account-deletion.ts`).
  const deleting = useDeletingAccount()
  // Inactive tabs stay mounted (merely `hidden`), so the General tab's sections remain queryable
  // from every tab. Without this the index would sit beside Notifications listing sections that are
  // not on screen, and scroll to nothing when clicked.
  // `col-span-10` rather than the default 8: at 8 the page reserved two grid columns of empty space
  // on the right and then squeezed the section index out of the content column's width.
  return (
    <PageBase
      trackPageView={'settings page'}
      // The second set is the loading page's (`pages/loading.tsx`): the mark has the content area.
      className={deleting ? 'col-span-10 lg:mt-0! xl:px-0!' : 'col-span-8 mb-8'}
      hideFooter={deleting}
    >
      <NoSEO title={t('settings.title', 'Settings')} />
      {deleting && <HomeLoadingAnimation />}
      {/* Same shell as the profile form: a content column capped at a readable width with the
          section index in the gutter from `xl` up, rather than the old `max-w-fit` column that
          collapsed to ~400px and left the rest of the page empty. */}
      {/* Hidden and not removed while the account is deleted: if that fails, the page comes back
          as it was. */}
      <div
        className={cn(
          'mx-auto flex w-full max-w-3xl gap-10 px-4 py-2 sm:px-6',
          deleting && 'hidden',
        )}
      >
        <Col className="w-full min-w-0">
          <Title>{t('settings.title', 'Settings')}</Title>
          <UncontrolledTabs
            name={'settings-page'}
            tabs={[
              {
                title: t('settings.tabs.general', 'General'),
                content: <GeneralSettings />,
              },
              {
                title: t('settings.tabs.notifications', 'Notifications'),
                content: <NotificationSettings />,
              },
              {
                title: t('settings.tabs.about', 'About'),
                content: <AboutSettings />,
              },
            ]}
            trackingName={'settings page'}
          />
        </Col>
        {/* `mt-36` drops the index level with the top of the first card, past the title and tab row. */}
        {/* The index is gone: the General tab has three short sections under plain headings, and a
            rail repeating those three headings beside the tabs was a third layer of navigation. */}
      </div>
    </PageBase>
  )
}
