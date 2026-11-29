import {SpacePage} from 'web/components/spaces/space-page'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps('vegan')

export default function VeganSpace({home}: {home: HomeData}) {
  return <SpacePage space="vegan" home={home} />
}
