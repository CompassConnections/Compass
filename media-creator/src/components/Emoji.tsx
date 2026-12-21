// An emoji drawn as an image, so a slide looks the same whichever emoji font the rendering machine
// has. The artwork is Microsoft's Fluent Emoji ("Color" style, MIT), fetched into public/emoji by
// `npm run emoji` (scripts/fetch-emoji.mjs), which holds the list of names. A name missing from that
// list fails the render: `Img` cancels it when the file is not there.
import React from 'react'
import {Img, staticFile} from 'remotion'

/** "Pig face" -> "pig_face", as scripts/fetch-emoji.mjs names the files. */
const slug = (name: string) => name.toLowerCase().replace(/\s+/g, '_')

export const Emoji: React.FC<{
  /** The emoji's name in the Fluent repository, as listed in scripts/fetch-emoji.mjs. */
  name: string
  size: number
  /** Degrees. A few degrees of tilt make a row of emoji read as stickers and not as a table. */
  rotate?: number
  style?: React.CSSProperties
}> = ({name, size, rotate = 0, style}) => (
  <Img
    src={staticFile(`emoji/${slug(name)}.svg`)}
    alt=""
    style={{
      width: size,
      height: size,
      flexShrink: 0,
      transform: rotate ? `rotate(${rotate}deg)` : undefined,
      ...style,
    }}
  />
)
