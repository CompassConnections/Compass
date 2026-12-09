import {Profile} from 'common/profiles/profile'
import {User} from 'common/user'
import {useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {SHARE_CTA_BUTTON_CLASS} from 'web/components/widgets/share-cta-button'
import {ShareProfileButton} from 'web/components/widgets/share-profile-button'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {ProfileCardViewer} from './profile-card-viewer'

// export const PhotosModal = (props: {
//   open: boolean
//   setOpen: (open: boolean) => void
//   photos: string[]
// }) => {
//   const {open, setOpen, photos} = props
//   const [index, setIndex] = useState(0)
//   useEffect(() => {
//     if (!open) setTimeout(() => setIndex(0), 100)
//   }, [open])
//   return (
//     <Modal open={open} size={'xl'} setOpen={setOpen}>
//       <Col className={MODAL_CLASS}>
//         <Image
//           src={photos[index]}
//           width={500}
//           height={700}
//           alt={`preview ${index}`}
//           className="h-full w-full rounded-xs object-cover"
//         />
//         <Row className={'gap-2'}>
//           <Button onClick={() => setIndex(index - 1)} disabled={index === 0}>
//             Previous
//           </Button>
//           <Button onClick={() => setIndex(index + 1)} disabled={index === photos.length - 1}>
//             Next
//           </Button>
//         </Row>
//       </Col>
//     </Modal>
//   )
// }
//
// export const ExpandablePhoto = (props: {src: string; width?: number; height?: number}) => {
//   const {src, width = 1000, height = 1000} = props
//   const [open, setOpen] = useState<boolean>(false)
//   return (
//     <div className="">
//       <Image
//         src={src}
//         width={width}
//         height={height}
//         alt=""
//         className="cursor-pointer object-cover rounded-2xl"
//         onClick={() => setOpen(true)}
//       />
//       <Modal open={open} setOpen={setOpen} size={'xl'}>
//         <Image src={src} width={1000} height={1000} alt="" className={'rounded-2xl'} />
//       </Modal>
//     </div>
//   )
// }

export const ViewProfileCardButton = (props: {
  user: User
  profile: Profile
  width?: number
  height?: number
}) => {
  const {user, profile, width, height} = props
  const [open, setOpen] = useState<boolean>(false)
  const t = useT()
  if (!user || !profile) return
  return (
    <>
      <button onClick={() => setOpen(true)} className={cn(buttonClass('sm', 'quiet'), 'gap-1.5')}>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="size-icon-xs hidden sm:block"
        >
          <rect x="2.5" y="5" width="15" height="11" rx="2" />
          <path d="M2.5 9h15" />
        </svg>
        {t('share_profile.view_profile_card', 'Card')}
      </button>
      <ProfileCardModal
        user={user}
        profile={profile}
        width={width}
        height={height}
        open={open}
        setOpen={setOpen}
      />
    </>
  )
}

/**
 * The profile card, with its share button, in a modal. Opened by `ViewProfileCardButton`, and from
 * the menu of the profile panel beside a chat, which has no Card button of its own.
 */
export const ProfileCardModal = (props: {
  user: User
  profile: Profile
  width?: number
  height?: number
  open: boolean
  setOpen: (open: boolean) => void
}) => {
  const {user, profile, width, height, open, setOpen} = props
  // Whether the card is one's own, and so whether the share speaks of the profile as theirs, is
  // read by `ShareProfileButton` itself, as is the share link with its `?referrer=`.
  return (
    <>
      <Modal open={open} setOpen={setOpen} size={'lg'} className={''}>
        <Col className="gap-4 bg-page/75 rounded-card justify-center">
          <ProfileCardViewer user={user} profile={profile} width={width} height={height} />
          {/* One primary share action rather than the former X / LinkedIn / share trio: the OS share
              sheet already covers every destination those two buttons hard-coded, so the row was three
              controls competing to be the same thing. Same CTA styling as the /about closing block.
              (2026-11-29: that block is gone; the CTA look is `ShareCompassButton`'s, on /referrals.)
              (2026-12-09: the button opens the panel the profile header's Share opens, instead of
              going straight to the OS sheet or, on desktop, copying the link without a word of what
              else was on offer. One share action per profile, the same from the header and from the
              card. The phone sheet rises from the bottom, where the button is.) */}
          <div className="flex justify-center pb-4">
            <ShareProfileButton
              username={user.username}
              triggerClassName={SHARE_CTA_BUTTON_CLASS}
              mobileSheet="bottom"
            />
          </div>
        </Col>
      </Modal>
    </>
  )
}
