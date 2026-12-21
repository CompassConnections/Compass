import {toUserAPIResponse} from 'common/api/user-types'
import {isReservedUsername, MIN_USERNAME_LENGTH} from 'common/envs/constants'
import {debug} from 'common/logger'
import {cleanDisplayName, cleanUsername, impersonatesStaff} from 'common/util/clean-username'
import {removeUndefinedProps} from 'common/util/object'
import {cloneDeep} from 'lodash'
import {updateUser} from 'shared/supabase/users'
import {getUser, getUserByUsername} from 'shared/utils'
import {broadcastUpdatedUser} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'

export const updateMe: APIHandler<'me/update'> = async (props, auth) => {
  const update = cloneDeep(props)

  const user = await getUser(auth.uid)
  if (!user) throw APIErrors.unauthorized('Your account was not found')

  if (update.name) {
    // Cleaning can empty the name outright (a name made only of emoji), and an account with no name
    // renders as a blank space everywhere it appears — say no rather than store that.
    const cleanedName = cleanDisplayName(update.name)
    if (!cleanedName) throw APIErrors.badRequest('Please use letters in your name', {field: 'name'})
    // Nobody but staff gets to be called staff: the admin badge is only worth reading if a name
    // can't claim the same thing in words right next to it.
    if (impersonatesStaff(cleanedName))
      throw APIErrors.badRequest('This name is reserved for Compass staff', {field: 'name'})
    update.name = cleanedName
  }

  if (update.username) {
    const cleanedUsername = cleanUsername(update.username)
    if (!cleanedUsername) throw APIErrors.badRequest('Invalid username')
    if (cleanedUsername.length < MIN_USERNAME_LENGTH)
      throw APIErrors.badRequest(`Username must be at least ${MIN_USERNAME_LENGTH} characters`, {
        field: 'username',
      })
    // Only for a username being taken, not one being kept: the profile form sends the current
    // username with every save, and the reserved names grow with each new page. A member whose
    // username was reserved after they chose it must still be able to save their profile.
    const reservedName = isReservedUsername(cleanedUsername) && cleanedUsername !== user.username
    if (reservedName) throw APIErrors.forbidden('This username is reserved')
    const otherUserExists = await getUserByUsername(cleanedUsername)
    if (otherUserExists && otherUserExists.id !== auth.uid)
      throw APIErrors.conflict('Username is already taken')
    update.username = cleanedUsername
  }

  debug({update})

  const {name, username, avatarUrl} = update

  // Any auth user can update their own data — parse and clean their data if we ever allow them to store in user.data
  // Do NOT allow them to update other user fields like "isBannedFromPosting"
  // const pg = createSupabaseDirectClient()
  // await updateUserData(pg, auth.uid, removeUndefinedProps(data))

  // Ensure clients listening on `user/{id}` (e.g. AuthContext via useWebsocketUser)
  // get notified about link-only changes as well.
  if (name || username || avatarUrl) {
    await updateUser(auth.uid, {name, username, avatarUrl})

    broadcastUpdatedUser(
      removeUndefinedProps({
        id: auth.uid,
        name,
        username,
        avatarUrl,
      }),
    )
  }

  return toUserAPIResponse({...user, ...update})
}
