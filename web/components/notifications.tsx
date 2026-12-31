import {PrivateUser} from 'common/user'
import {
  NOTIFICATION_DESTINATION_TYPES,
  notification_destination_types,
  notification_preference,
  notification_preferences,
} from 'common/user-notification-preferences'
import toast from 'react-hot-toast'
import {Col} from 'web/components/layout/col'
import {SwitchSetting} from 'web/components/switch-setting'
import {WithPrivateUser} from 'web/components/user/with-user'
import {sectionTitle} from 'web/components/widgets/headings'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// Right now, "email" means emails and "browser" means in-app notifications + push notifs
// TODO: figure out what to do with "mobile"
const SHOWN_NOTIFICATION_DESTINATION_TYPES = NOTIFICATION_DESTINATION_TYPES.filter(
  (type) => type !== 'mobile',
)

export const NotificationSettings = () => (
  <WithPrivateUser>{(user) => <LoadedNotificationSettings privateUser={user} />}</WithPrivateUser>
)

function LoadedNotificationSettings(props: {privateUser: PrivateUser}) {
  const {privateUser} = props
  // What the member changed here, over what the account says. The account can be the copy kept in
  // the browser when this is first drawn, and the fresh one arrives after: kept whole in state from
  // the first draw, the switches stayed on that older copy.
  const [chosenPrefs, setPrefs] = usePersistentInMemoryState<Partial<notification_preferences>>(
    {},
    'notification-preferences-chosen',
  )
  const prefs: notification_preferences = {...privateUser.notificationPreferences, ...chosenPrefs}

  const t = useT()

  // Split so the "when someone ..." heading only sits above the rows that actually complete it.
  const socialNotificationTypes: {
    type: notification_preference
    question: string
  }[] = [
    {
      type: 'new_message',
      question: t('notifications.question.new_message', '... sends you a new message?'),
    },
    {
      type: 'new_match',
      question: t(
        'notifications.question.new_match',
        '... matches with you (private interest signals)?',
      ),
    },
    {
      type: 'new_endorsement',
      question: t('notifications.question.new_endorsement', '... endorses you?'),
    },
    {
      type: 'tagged_user',
      question: t('notifications.question.tagged_user', '... mentions you?'),
    },
    // {
    //   type: 'new_profile_like',
    //   question: '... likes your profile?',
    // },
    // {
    //   type: 'new_profile_ship',
    //   question: '... ships you?',
    // },
    // {
    //   type: 'on_new_follow',
    //   question: '... follows you?',
    // },
  ]

  const otherNotificationTypes: {
    type: notification_preference
    question: string
  }[] = [
    {
      type: 'new_search_alerts',
      question: t('notifications.question.new_search_alerts', 'Alerts from bookmarked searches?'),
    },
    {
      type: 'comment_on_proposal',
      question: t(
        'notifications.question.comment_on_proposal',
        'New arguments on a proposal you voted on?',
      ),
    },
    {
      type: 'platform_updates',
      question: t(
        'notifications.question.platform_updates',
        'Platform updates (share, growth, new features, etc.)?',
      ),
    },
  ]

  const renderOption = ({type, question}: {type: notification_preference; question: string}) => (
    <NotificationOption
      key={type}
      type={type}
      question={question}
      selected={prefs[type] ?? NOTIFICATION_DESTINATION_TYPES}
      onUpdate={(selected) => {
        setPrefs((prevPrefs) => ({...prevPrefs, [type]: selected}))
      }}
      optOut={prefs.opt_out_all}
    />
  )

  return (
    // Plain sections, like the General tab (`SettingsCard`): a heading, then rows between hairlines.
    // Each group was a bordered card, the opt-out a third card of one row.
    <Col className="mt-8 w-full gap-12">
      <section>
        <h2 className={cn(sectionTitle, 'mt-0 mb-1')}>
          {t('notifications.heading', 'Where do you want to be notified when someone')}
        </h2>
        <DestinationHeader />
        <Col className="divide-line border-line divide-y border-b">
          {socialNotificationTypes.map(renderOption)}
        </Col>
      </section>

      <section>
        <h2 className={cn(sectionTitle, 'mt-0 mb-1')}>
          {t('notifications.section.other', 'Other updates')}
        </h2>
        <DestinationHeader />
        <Col className="divide-line border-line divide-y border-b">
          {otherNotificationTypes.map(renderOption)}
          {/* Master switch: its own card so it doesn't read as just another "other update". The toggles
              still line up with the columns above, so it needs no repeated header. */}
          {/* Now the last row of this group: a card holding a single row was the page's third
              container for one switch. It is still last, and the only question about everything. */}
          {renderOption({
            type: 'opt_out_all',
            question: t('notifications.question.opt_out_all', 'Opt out of all notifications?'),
          })}
        </Col>
      </section>
    </Col>
  )
}

// Same grid template as every option row, so the labels sit exactly over their toggles.
const OPTION_GRID = 'grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-x-2'

const DestinationHeader = () => {
  const t = useT()
  return (
    <div className={cn(OPTION_GRID, 'border-line border-b py-2')}>
      <span />
      {SHOWN_NOTIFICATION_DESTINATION_TYPES.map((destinationType) => (
        <span
          key={destinationType}
          // Sentence case: these were tracked capitals, and "IN THE APP" wrapped to two lines.
          className="text-fg-muted text-center text-caption font-medium"
        >
          {t(
            `notifications.options.${destinationType}`,
            destinationType === 'email' ? 'By email' : 'In the app',
          )}
        </span>
      ))}
    </div>
  )
}

const NotificationOption = (props: {
  type: notification_preference
  question: string
  selected: notification_destination_types[]
  onUpdate: (selected: notification_destination_types[]) => void
  optOut: notification_destination_types[]
}) => {
  const {type, question, selected, onUpdate, optOut} = props
  const t = useT()

  const selectedValues = {
    email: selected?.includes('email'),
    browser: selected?.includes('browser'),
  } as Record<notification_destination_types, boolean>

  const setValue = async (checked: boolean, destinationType: notification_destination_types) => {
    const newDestinations = new Set(selected)
    if (checked) {
      newDestinations.add(destinationType)
    } else {
      newDestinations.delete(destinationType)
    }

    const result = Array.from(newDestinations)

    onUpdate(result)
    // One save per switch, sent at once, and the API changes that one medium of that one type alone:
    // two switches tapped quickly cannot overwrite each other. This went through a debounce that kept
    // only the last tap of a row, so "By email" then "In the app" within half a second saved the
    // second and dropped the first.
    api('update-notif-settings', {type, medium: destinationType, enabled: checked}).catch(() => {
      toast.error(
        t('settings.connection_preferences.update_failed', 'Failed to update preferences'),
      )
      // Not saved: back to what it was.
      onUpdate(selected)
    })
  }

  if (!selected) return

  return (
    <div className={cn(OPTION_GRID, 'py-3')}>
      <div className="text-fg-muted pr-2 text-small">{question}</div>
      {SHOWN_NOTIFICATION_DESTINATION_TYPES.map((destinationType) => (
        <div key={destinationType} className="flex justify-center">
          <SwitchSetting
            checked={selectedValues[destinationType]}
            onChange={(checked) => setValue(checked, destinationType)}
            disabled={optOut.includes(destinationType) && type !== 'opt_out_all'}
          />
        </div>
      ))}
    </div>
  )
}
