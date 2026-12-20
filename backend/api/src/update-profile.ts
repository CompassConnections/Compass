import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {followMainPhotoOfRequiredMember, verifyAddedPhotos} from 'api/helpers/photo-verification'
import {assertCanJoinSpace} from 'api/helpers/spaces'
import {setProfileOptions} from 'api/update-options'
import {trimStrings} from 'common/parsing'
import {
  meetsSpaceRule,
  RULE_SPACE_SLUGS,
  type RuleSpaceSlug,
  SPACE_EXIT_CHOICE_CODE,
  SPACE_RULE_FIELD,
  SPACES,
} from 'common/spaces'
import {type Row} from 'common/supabase/utils'
import {tryCatch} from 'common/util/try-catch'
import {omit} from 'lodash'
import {recomputeCompatibilityScoresForUser} from 'shared/compatibility/compute-scores'
import {removePinnedUrlFromPhotoUrls} from 'shared/profiles/parse-photos'
import {getSpaceMemberships, removeSpaceMember, upsertSpaceMember} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {updateProfile, updateUser} from 'shared/supabase/users'
import {log} from 'shared/utils'

/**
 * Update Profile API Handler
 *
 * Updates an existing user's profile information in the database.
 * Performs validation and sanitization on input data before applying changes.
 *
 * Features:
 * - Trims whitespace from string fields
 * - Handles avatar/photo updates
 * - Updates related user data when profile photo changes
 * - Proper error handling with rollback support
 *
 * @param parsedBody - Profile data to update (validated against schema)
 * @param auth - Authenticated user information
 * @returns Updated profile data
 * @throws {APIError} 404 if profile doesn't exist, 500 for database errors
 */
export const updateProfileEndpoint: APIHandler<'update-profile'> = async (parsedBody, auth) => {
  trimStrings(parsedBody)
  const pg = createSupabaseDirectClient()

  const {data: existingProfile} = await tryCatch(
    pg.oneOrNone<Row<'profiles'>>('select * from profiles where user_id = $1', [auth.uid]),
  )

  if (!existingProfile) {
    throw APIErrors.notFound('Profile not found')
  }

  log('Updating profile', {userId: auth.uid, parsedBody})

  await removePinnedUrlFromPhotoUrls(parsedBody)

  if (parsedBody.pinned_url) {
    await updateUser(auth.uid, {avatarUrl: parsedBody.pinned_url})
  }

  // Interests, causes and work live in their own join tables, not on `profiles`, so they are split
  // off and written through `setProfileOptions` in the same transaction as the row. They used to be
  // separate `update-options` calls from the profile form, and since every one of those rebuilt the
  // compatibility cache after its response, one save ran the recompute four times in parallel.
  const {interests, causes, work, space_exit, space_join, ...writableFields} = parsedBody
  // Which photos are verified is for the API alone to write (docs/photo-verification.md). The
  // request schema has neither column, so they never get this far; dropped here as well, so that
  // the rule does not rest on the schema staying as it is.
  const profileFields = omit(writableFields, [
    'verified_photo_urls',
    'main_photo_verified_at',
  ]) as typeof writableFields

  // Spaces (docs/spaces.md). Three things a profile save can do to a membership (the third, joining
  // the Vegan space with the save that ticks vegan, is in the transaction below):
  //
  // "Only my spaces" needs a space. Without one the setting would hide the member from everyone, so
  // it is refused rather than stored.
  const memberships = await getSpaceMemberships(pg, auth.uid)
  if (profileFields.discoverable_outside_spaces === false && memberships.length === 0) {
    throw APIErrors.badRequest('Join a space before choosing to be found only in your spaces')
  }
  // Unticking vegan leaves the Vegan space (§4): the rule is the diet, so the membership cannot
  // outlive it. The form says so before saving. If the member is space-only and this is their last
  // space, the save must also say what happens next, and is refused until it does.
  //
  // The same for the Covid-conscious space and its tick (docs/covid-conscious-space.md §6). Only a
  // save that writes the field a rule reads can take the member out: one that leaves it alone says
  // nothing about it.
  const leftSpaces = RULE_SPACE_SLUGS.filter(
    (space) =>
      profileFields[SPACE_RULE_FIELD[space]] !== undefined &&
      !meetsSpaceRule(space, profileFields) &&
      memberships.some((m) => m.space === space),
  )
  const staysSpaceOnly =
    profileFields.discoverable_outside_spaces ?? existingProfile.discoverable_outside_spaces
  if (
    leftSpaces.length > 0 &&
    leftSpaces.length === memberships.length &&
    !staysSpaceOnly &&
    !space_exit
  ) {
    throw APIErrors.badRequest(
      `Choose what happens to your profile when you leave the ${SPACES[leftSpaces[0]].name}`,
      {
        context: SPACE_EXIT_CHOICE_CODE,
      },
    )
  }
  // "Only members with a verified main photo can write to me first" is for a member whose own
  // main photo is verified (docs/photo-verification.md §5.2): nobody asks of others what they have
  // not done. Turning it off is always allowed.
  if (
    profileFields.verified_photo_senders_only === true &&
    !existingProfile.main_photo_verified_at
  ) {
    throw APIErrors.badRequest(
      'Verify your main photo before asking it of the people who write to you',
    )
  }
  const joinedSpaces: RuleSpaceSlug[] = (
    space_join === undefined ? [] : Array.isArray(space_join) ? space_join : [space_join]
  ).filter((space) => !memberships.some((m) => m.space === space))

  const {data, error} = await tryCatch(
    pg.tx(async (tx) => {
      let updated = await updateProfile(auth.uid, profileFields, tx)
      for (const space of leftSpaces) {
        await removeSpaceMember(tx, {userId: auth.uid, space, exit: space_exit})
      }
      if (leftSpaces.length) {
        // The exit may have paused the profile or reopened it: return the row as it now stands.
        updated =
          (await tx.oneOrNone<Row<'profiles'>>('select * from profiles where user_id = $1', [
            auth.uid,
          ])) ?? updated
      }
      // Ticking vegan and joining the Vegan space in one save (§7.2), or ticking covid-conscious
      // and joining that space. The rule is read from the row this transaction just wrote. A member
      // who may not join (the answer was unticked after all, or a moderator removed them) keeps
      // their save and joins nothing.
      for (const space of joinedSpaces) {
        const mayJoin = await assertCanJoinSpace(tx, {userId: auth.uid, space, paths: []}).then(
          () => true,
          () => false,
        )
        if (mayJoin) await upsertSpaceMember(tx, {userId: auth.uid, space, source: 'invited'})
      }
      if (interests !== undefined)
        await setProfileOptions(tx, existingProfile.id, auth.uid, 'interests', interests)
      if (causes !== undefined)
        await setProfileOptions(tx, existingProfile.id, auth.uid, 'causes', causes)
      if (work !== undefined)
        await setProfileOptions(tx, existingProfile.id, auth.uid, 'work', work)
      return updated
    }),
  )

  if (error) {
    log('Error updating profile', error)
    throw APIErrors.internalServerError('Error updating profile')
  }

  // A verified member who added a photo, or made another one their main photo: the new photos are
  // compared with a verified one, so the marks follow without a second selfie
  // (docs/photo-verification.md). Before the response, since the row returned should carry them;
  // it does nothing, and asks the provider nothing, for anyone else.
  let result = data
  const photosSent =
    profileFields.pinned_url !== undefined || profileFields.photo_urls !== undefined
  if (photosSent && (await verifyAddedPhotos(pg, auth.uid))) {
    result =
      (await pg.oneOrNone<Row<'profiles'>>('select * from profiles where user_id = $1', [
        auth.uid,
      ])) ?? data
  }
  // A member a moderator asked to verify, who passed and now leaves their main photo unverified,
  // is held again and the moderators are told (docs/photo-verification.md §5.1). After the
  // comparison above, so a new main photo that matches a verified one changes nothing. Putting a
  // verified photo back lifts that hold.
  if (photosSent) await followMainPhotoOfRequiredMember(pg, auth.uid)

  // Most profile fields feed the compatibility score (common/profiles/compatibility-factors), so the
  // pair cache is rebuilt for this member after the response, as answering a prompt does.
  return {
    result,
    continue: async () => {
      await recomputeCompatibilityScoresForUser(auth.uid)
    },
  }
}
