import {DOMAIN} from 'common/envs/constants'
import {type User} from 'common/user'
import {EmailShell, Heading, LetterButton, LetterParagraph, Muted, Quote} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {jamesUser, mockUser} from './functions/mock'

interface ProposalCommentEmailProps {
  fromUser: User
  toUser: User
  proposalId: number
  proposalTitle: string
  commentText: string
  // 'for' | 'against' | 'question' | undefined — shown as a short label above the quote so the
  // reader can tell a counter-argument from a supportive note before opening anything.
  stance?: string
  unsubscribeUrl: string
  email?: string
  locale?: string
}

export const ProposalCommentEmail = ({
  fromUser,
  toUser,
  proposalId,
  proposalTitle,
  commentText,
  stance,
  unsubscribeUrl,
  email,
  locale,
}: ProposalCommentEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)

  const proposalUrl = `https://${DOMAIN}/vote/${proposalId}`

  const stanceLabel =
    stance === 'against'
      ? t('email.proposal_comment.stance_against', 'Argument against')
      : stance === 'for'
        ? t('email.proposal_comment.stance_for', 'Argument for')
        : stance === 'both'
          ? t('email.proposal_comment.stance_both', 'Cuts both ways')
          : stance === 'question'
            ? t('email.proposal_comment.stance_question', 'Question')
            : stance === 'answer'
              ? t('email.proposal_comment.stance_answer', 'Answer')
              : undefined

  return (
    <EmailShell
      preview={t('email.proposal_comment.preview', 'New discussion on "{proposalTitle}"', {
        proposalTitle,
      })}
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      {/* Who did what, then which proposal, then what they said: three lines that each add one thing.
          It used to be a "New discussion" badge, a greeting, and a lead carrying all three facts in
          one sentence. */}
      <Heading>
        {t(
          'email.proposal_comment.heading',
          '{fromUserName} commented on a proposal you voted on',
          {fromUserName: fromUser.name},
        )}
      </Heading>

      {/* The title in the weight of a name: it is the thing the comment is about. */}
      <LetterParagraph style={{fontWeight: 600}}>{proposalTitle}</LetterParagraph>

      {/* The stance and the comment are one block, not two: the label is the quote's caption, so it sits
          on the rule rather than in a box of its own. This is the double box that used to be here — a
          bordered quote card inside a bordered container — collapsed into a single quoted passage. */}
      <Quote label={stanceLabel}>“{commentText}”</Quote>

      <LetterButton href={proposalUrl} style={{margin: '0'}}>
        {t('email.proposal_comment.viewButton', 'Read the discussion')}
      </LetterButton>

      <Muted>
        {t(
          'email.proposal_comment.change_vote',
          'You can change your vote at any time while voting is open.',
        )}
      </Muted>
    </EmailShell>
  )
}

ProposalCommentEmail.PreviewProps = {
  fromUser: jamesUser,
  toUser: mockUser,
  proposalId: 12,
  proposalTitle: 'Add the ability to rate other members',
  commentText:
    'Worth weighing the downside: a public rating turns every first conversation into a performance, and the people most likely to be rated badly are the ones already least confident about reaching out.',
  stance: 'against',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
  email: 'someone@gmail.com',
} as ProposalCommentEmailProps

export default ProposalCommentEmail
