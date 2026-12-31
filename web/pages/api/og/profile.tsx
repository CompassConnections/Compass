import {ImageResponse} from '@vercel/og'
import {ogProps} from 'common/profiles/og-image'
import {NextRequest} from 'next/server'
import {CARD_H, CARD_W, ProfileCardLayout} from 'web/components/og/profile-card'
import {classToTw} from 'web/components/og/utils'

type ImageResponseOptions = ConstructorParameters<typeof ImageResponse>[1]

export const config = {runtime: 'edge'}

// The layout is `ProfileCardLayout`, which the page draws too (`ProfileCardViewer`).
export const getCardOptions = async () => ({width: CARD_W, height: CARD_H})

export default async function handler(req: NextRequest) {
  try {
    const {searchParams} = new URL(req.url)
    const options = await getCardOptions()

    const cleanedEntries = Array.from(searchParams.entries()).map(([key, value]) => [
      key.replace(/^amp;/, ''),
      value,
    ])
    const ogProps = Object.fromEntries(cleanedEntries) as ogProps
    const image = ProfileCardLayout(ogProps)

    return new ImageResponse(classToTw(image), options as ImageResponseOptions)
  } catch (e: any) {
    console.error(`Failed to generate OG image for URL: ${req.url}`, e)
    return new Response('Failed to generate the image', {status: 500})
  }
}
