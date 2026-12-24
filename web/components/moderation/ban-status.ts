import {BanReason, HoldCause, isPermanentBan} from 'common/moderation/ban'

/**
 * What the moderator's bar says of a banned or held account (`BannedUserModBar`): which of the two it
 * is, why, and what the member has been told.
 *
 * `banReason` alone cannot say it: `under_review` is stored for a hold a moderator placed, a signup
 * from a listed VPN network, members' reports and a photo verification that is waited for
 * (`holdReasonOfCause`). The cause tells them apart, and comes from `get-ban-status`.
 *
 * English only, like the bar: moderators work in English.
 */
export type BanStatus = {
  /** The bar's title: a ban for good, or a hold that somebody or something can lift. */
  title: string
  /** Why, in one sentence. */
  why: string
  /** What the member has been told, so the moderator knows which promise is running. */
  told: string
  permanent: boolean
}

const TOLD_REVIEW =
  'They are told we are reviewing and will restore the account if it looks genuine, so decide before that promise goes stale.'

const HOLD_BY_CAUSE: Record<HoldCause, {why: string; told?: string}> = {
  conversation_limit: {why: 'Automatic: started too many conversations in a short time.'},
  duplicate_opener: {why: 'Automatic: sent the same first message to several members.'},
  opener_looks: {
    why: "Automatic: the review of a first message read it as mostly about the recipient's looks.",
  },
  opener_review: {
    why: 'Automatic: the review of a first message saw a scam pattern.',
    told: 'They are told the account is on hold and under review, without the scam pattern being named.',
  },
  reports: {why: 'Automatic: reported by members who received a message from this account.'},
  signup_review: {
    why: 'Automatic, at signup: the account was created from a listed VPN network. Nothing else is held against it.',
    told: 'A quiet hold: they see no notice until they try to write or post, and are then told that some new accounts are checked by hand first.',
  },
  photo_verification: {
    why: 'A moderator asked them to verify their main photo with a live selfie.',
    told: 'They see the request. The hold lifts by itself when they pass; unban here only to drop it.',
  },
}

export function banStatus(
  reason: BanReason | null | undefined,
  cause: HoldCause | null | undefined,
  placedBy?: {name: string} | null,
): BanStatus {
  if (isPermanentBan(reason)) {
    return {
      title: 'Banned for good',
      why: 'Confirmed scam, spam or harassment.',
      told: 'They are told the account is permanently closed, with no review promised.',
      permanent: true,
    }
  }

  if (cause) {
    const {why, told} = HOLD_BY_CAUSE[cause]
    const title =
      cause === 'signup_review'
        ? 'On hold since signup (VPN)'
        : cause === 'photo_verification'
          ? 'On hold until the photo is verified'
          : cause === 'reports'
            ? 'On hold after reports'
            : 'On hold'
    return {
      title,
      why:
        cause === 'photo_verification' && placedBy
          ? `${placedBy.name} asked them to verify their main photo with a live selfie.`
          : why,
      told: told ?? TOLD_REVIEW,
      permanent: false,
    }
  }

  // No cause recorded: a hold placed by hand, or one from before causes were kept.
  return {
    title: reason ? 'On hold' : 'Banned',
    why:
      reason === 'under_review'
        ? 'Held for review by a moderator.'
        : reason === 'auto_rate_limit'
          ? 'Automatic: started too many conversations in a short time.'
          : 'No reason recorded: a signup from a banned device or network, or a ban from before reasons were kept.',
    // A ban without a reason is the full lockout (`canBrowseWhileBanned`), with the general wording.
    told: reason
      ? TOLD_REVIEW
      : 'They are locked out of the site, and told the account is suspended.',
    permanent: false,
  }
}
