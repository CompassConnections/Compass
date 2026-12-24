import {Image} from '@tiptap/extension-image'
import {isOwnMediaSrc} from 'common/util/rich-text-media'
import {useState} from 'react'
import {MediaModal} from 'web/components/media-modal'
import {cn} from 'web/lib/util/cn'

// In the editor too, only a picture we host is drawn (`isOwnMediaSrc`): a draft or a text written
// before pictures hosted elsewhere were taken out on write (`contentSchema`) can still hold one, and
// drawing it is a request to its host. The node is taken out when the text is saved.
export const BasicImage = Image.extend({
  renderReact: (attrs: any) =>
    isOwnMediaSrc(attrs.src) ? <img loading="lazy" {...attrs} alt={attrs.alt ?? ''} /> : null,
})

export const DisplayImage = Image.extend({
  renderReact: (attrs: any) => (isOwnMediaSrc(attrs.src) ? <ExpandingImage {...attrs} /> : null),
})

export const MediumDisplayImage = Image.extend({
  renderReact: (attrs: any) =>
    isOwnMediaSrc(attrs.src) ? <ExpandingImage size={'md'} {...attrs} /> : null,
})

function ExpandingImage(props: {src: string; alt?: string; title?: string; size?: 'md'}) {
  const [expanded, setExpanded] = useState(false)
  const {size, alt, ...rest} = props

  return (
    <>
      <img
        loading="lazy"
        alt={alt ?? ''}
        {...rest}
        onClick={() => setExpanded(true)}
        className={cn('cursor-pointer object-contain', size === 'md' ? 'max-h-100' : 'h-32')}
        height={size === 'md' ? 400 : 128}
      />
      <MediaModal url={rest.src} open={expanded} setOpen={setExpanded} />
    </>
  )
}
