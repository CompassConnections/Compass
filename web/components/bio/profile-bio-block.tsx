import {PencilIcon} from '@heroicons/react/24/outline'
import {JSONContent} from '@tiptap/core'
import {Profile} from 'common/profiles/profile'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Content} from 'web/components/widgets/editor'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {BIO_PARAGRAPH_SPACING, BIO_TEXT_COLOR, BIO_TEXT_SIZE, EditableBio} from './editable-bio'

export function BioBlock(props: {
  isCurrentUser: boolean
  profile: Profile
  refreshProfile: () => void
  edit: boolean
  setEdit: (edit: boolean) => void
}) {
  const {isCurrentUser, refreshProfile, profile, edit, setEdit} = props
  const t = useT()

  return (
    <Col
      // No padding of its own in the read view (it was `py-2` until 2026-12-05): with the first
      // paragraph's top margin it put the bio some 20px further from its heading than the text of
      // the sections under it (`ProfileSpaceSections`), and as much further from the next heading.
      className={cn('grow whitespace-pre-line rounded-field leading-relaxed', !edit && 'px-0')}
    >
      <Row className="w-full">
        {!edit && profile.bio && (
          <Col className="flex w-full grow" data-testid="profile-bio">
            <Content
              className={cn(
                'w-full',
                BIO_PARAGRAPH_SPACING,
                BIO_TEXT_SIZE,
                BIO_TEXT_COLOR,
                // The paragraph spacing is for between paragraphs: the first one starts where the
                // section's text starts, and the last one ends where it ends.
                '[&>*:first-child]:mt-0! [&>*:last-child]:mb-0!',
              )}
              content={profile.bio as JSONContent}
              footnotes
            />
          </Col>
        )}
        {edit && (
          <EditableBio
            profile={profile}
            onCancel={profile.bio ? () => setEdit(false) : undefined}
            onSave={() => {
              refreshProfile()
              setEdit(false)
            }}
          />
        )}
        {isCurrentUser && !edit && (
          <Tooltip
            text={t('more_options_user.edit_bio', 'Edit bio')}
            noTap
            testId="profile-bio-options"
            className={'h-fit'}
          >
            <button
              type="button"
              className="text-fg-subtle hover:text-fg flex cursor-pointer items-center transition-colors"
              aria-label={t('more_options_user.edit_bio', 'Edit bio')}
              onClick={() => setEdit(true)}
            >
              <PencilIcon className="size-icon" aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </Row>
    </Col>
  )
}
