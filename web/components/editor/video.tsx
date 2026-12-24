import {isOwnMediaSrc} from 'common/util/rich-text-media'
import Video from 'common/util/tiptap-video'
import {useState} from 'react'
import {MediaModal} from 'web/components/media-modal'
import {firstFrameSrc, VideoThumbnail} from 'web/components/widgets/video-thumbnail'
import {cn} from 'web/lib/util/cn'

// As for pictures (`editor/image.tsx`): only a video we host is drawn, in the editor too.
export const BasicVideo = Video.extend({
  // Controls are their own play affordance here; the fragment is what keeps the frame behind them
  // from being blank.
  renderReact: (attrs: any) =>
    isOwnMediaSrc(attrs.src) ? (
      <video src={firstFrameSrc(attrs.src)} controls preload="metadata" />
    ) : null,
})

export const DisplayVideo = Video.extend({
  renderReact: (attrs: any) => (isOwnMediaSrc(attrs.src) ? <ExpandingVideo {...attrs} /> : null),
})

export const MediumDisplayVideo = Video.extend({
  renderReact: (attrs: any) =>
    isOwnMediaSrc(attrs.src) ? <ExpandingVideo size={'md'} {...attrs} /> : null,
})

function ExpandingVideo(props: {src: string; size?: 'md'}) {
  const [expanded, setExpanded] = useState(false)
  const {size, ...rest} = props

  return (
    <>
      <VideoThumbnail
        src={rest.src}
        onClick={() => setExpanded(true)}
        className={cn(size === 'md' ? 'max-h-100' : 'h-32')}
      />
      <MediaModal url={rest.src} open={expanded} setOpen={setExpanded} />
    </>
  )
}
