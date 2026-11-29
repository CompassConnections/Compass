import {HomePage} from 'web/components/home/home'
import {Col} from 'web/components/layout/col'
import {PageBase} from 'web/components/page-base'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps()

/** The visitor's home page at its own address, for a signed-in member who wants to see it. */
export default function Home({home}: {home: HomeData}) {
  return (
    <PageBase trackPageView={'home'} className={'col-span-10'}>
      <Col className="items-center">
        {/* No top padding on a phone, where the hero's photo starts at the top edge, as on `/`. */}
        <Col className={'w-full rounded-detail px-3 pb-4 sm:px-6 sm:pt-4'}>
          <HomePage home={home} />
        </Col>
      </Col>
    </PageBase>
  )
}
