import {APIHandler} from './helpers/endpoint'
import {pacedGeodbFetch, throwIfGeodbBusy} from './helpers/geodb'

const searchNearCityMain = async (cityId: string, radius: number) => {
  const endpoint = `/cities/${cityId}/nearbyCities?radius=${radius}&offset=0&sort=-population&limit=100`
  // In its turn: the provider takes one request a second (helpers/geodb.ts).
  return await pacedGeodbFetch(endpoint)
}

export const searchNearCity: APIHandler<'search-near-city'> = async (body) => {
  const {cityId, radius} = body
  const result = await searchNearCityMain(cityId, radius)
  throwIfGeodbBusy(result)
  return result
}

export const getNearbyCities = async (cityId: string, radius: number) => {
  const result = await searchNearCityMain(cityId, radius)
  const cityIds = (result.data.data as any[]).map((city) => city.id.toString() as string)
  return cityIds
}
