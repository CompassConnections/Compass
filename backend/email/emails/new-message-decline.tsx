import React from 'react'

import {jamesProfile, jamesUser, mockUser} from './functions/mock'
import {NewMessageEmail, type NewMessageEmailProps} from './new-message'

// The decline stage of the new-message email, in a file of its own so the preview server shows it
// (see new-message-ongoing.tsx). Nothing sends this component: `sendNewMessageEmail` renders
// `NewMessageEmail` with `stage` set.
const NewMessageDeclineEmail = (props: NewMessageEmailProps) => (
  <NewMessageEmail {...props} stage="decline" />
)

NewMessageDeclineEmail.PreviewProps = {
  fromUser: jamesUser,
  fromUserProfile: jamesProfile,
  toUser: mockUser,
  channelId: 1,
  email: 'someone@gmail.com',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
  // locale: 'fr',
} as NewMessageEmailProps

export default NewMessageDeclineEmail
