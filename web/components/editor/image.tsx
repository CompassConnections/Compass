import {Image} from '@tiptap/extension-image'
import {useState} from 'react'
import {MediaModal} from 'web/components/media-modal'
import {cn} from 'web/lib/util/cn'

export const BasicImage = Image.extend({
  renderReact: (attrs: any) => <img loading="lazy" {...attrs} alt={attrs.alt ?? ''} />,
})

export const DisplayImage = Image.extend({
  renderReact: (attrs: any) => <ExpandingImage {...attrs} />,
})

export const MediumDisplayImage = Image.extend({
  renderReact: (attrs: any) => <ExpandingImage size={'md'} {...attrs} />,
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
