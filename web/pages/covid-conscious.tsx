import {SpacePage} from 'web/components/spaces/space-page'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps('covid-conscious')

export default function CovidConsciousSpace({home}: {home: HomeData}) {
  return <SpacePage space="covid-conscious" home={home} />
}
