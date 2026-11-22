import {PencilIcon} from '@heroicons/react/24/outline'
import {JSONContent} from '@tiptap/core'
import {Profile} from 'common/profiles/profile'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Content} from 'web/components/widgets/editor'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {BIO_PARAGRAPH_SPACING, BIO_TEXT_SIZE, EditableBio} from './editable-bio'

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
      className={cn('grow whitespace-pre-line rounded-field leading-relaxed', !edit && 'px-0 py-2')}
    >
      <Row className="w-full">
        {!edit && profile.bio && (
          <Col className="flex w-full grow" data-testid="profile-bio">
            <Content
              className={cn('w-full', BIO_PARAGRAPH_SPACING, BIO_TEXT_SIZE)}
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
