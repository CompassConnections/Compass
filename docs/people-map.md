# Map view in People search (draft plan)

**Status: draft for Martin to edit. Nothing here is built.**

From the feature vote: see members on a map, preview a card on hover, click through to the profile,
and show distance-from-you in search results.

---

## 1. Decisions to confirm

| Question      | Proposal                                                                              |
| ------------- | ------------------------------------------------------------------------------------- |
| Renderer      | MapLibre GL JS (open source, vector tiles, WebGL)                                     |
| Basemap tiles | OpenStreetMap data as one self-hosted PMTiles file (Protomaps), zoom capped around 10 |
| Pins          | One per city with a count, never one per person                                       |
| Who appears   | Only members whose location the viewer is allowed to see                              |
| Order of work | Distance on cards, then the map, then search-as-you-move                              |

Open points:

- Where the PMTiles file lives (Firebase Storage, a GCS bucket, or a CDN). It needs HTTP range requests.
- Whether to prototype on OpenFreeMap first. It is free and needs no key, but it is a third party that
  sees viewer IPs, so it would have to be named on the privacy page if it shipped.
- Whether signed-out visitors get the map at all.

## 2. Why these choices

- **Self-hosted tiles**: a tile host learns each viewer's IP and the area they look at. The privacy page
  names every third party, and hosting the file ourselves adds none. There is no API key and no
  per-load billing; the cost is storage and bandwidth.
- **Zoom cap**: locations are city centroids, so street-level zoom adds nothing and the capped file is a
  small fraction of the full planet.
- **City pins**: `city_latitude`/`city_longitude` are the same for everyone in a city. A pin per person
  would stack or need fake jitter, which implies a precision we do not have. City-level points also
  rule out locating someone by trilateration, the flaw Tinder and Grindr both had.
- **MapLibre over Leaflet**: one vector style can follow the Compass palette and dark mode, and
  clustering is built in. The price is a few hundred KB, so it is loaded only when the map opens.

## 3. Distance on cards (first, independent of the map)

- `get-profiles` returns a distance per profile when the viewer has a location and the other member's
  location is visible to the viewer. Otherwise it is absent.
- The card shows "Same city" or a rounded distance, in km or miles following the existing
  `measurementSystem` setting.
- Add "distance" as a sort option.
- Note: SQL has `calculate_earth_distance_km`, while the radius filter in `get-profiles` uses a
  69-miles-per-degree approximation. Pick one for the displayed value; the haversine function is the
  accurate one.

## 4. Map view

**API.** One new endpoint (working name `get-profile-map`), taking the same filters as `get-profiles`
and returning city aggregates in a single grouped query:

```ts
type CityPin = {
  geodb_city_id: string
  city: string
  lat: number
  lon: number
  count: number
}
// returns CityPin[]
```

No pagination: the result is one row per city. Opening a pin calls the existing `get-profiles`, narrowed
to that city, so cards and redaction stay in one place.

**Visibility.** Location is one visibility field covering six columns
(`common/src/profiles/visibility.ts`). The aggregate query must apply the same rule as the profile
redaction: a member whose location the viewer may not see is not counted and contributes no
coordinates. This is enforced in the API, not in the component. See
[`profile-visibility.md`](profile-visibility.md).

**Web.**

- A List | Map toggle on the people page. Desktop: list and map side by side, hovering a card
  highlights its city pin. Mobile: full-width map, tapping a pin opens the cards in a bottom sheet
  (there is no hover on touch).
- The map component is loaded with `dynamic()`, as `WorldHeatmap` is on `/stats`.
- Pins are clustered by MapLibre when zoomed out.
- Required attribution: "© OpenStreetMap contributors" and Protomaps, shown on the map.
- Fonts and sprite files for the style are hosted alongside the tiles, not fetched from a third party.
- Works in the Android and iOS webviews (WebGL); to be checked on a real device.

**Database.** No schema change and no PostGIS. The existing btree index on
`(city_latitude, city_longitude)` covers bounding-box queries at the current member count.

## 5. Search as I move the map (later)

A "Search this area" button that sets a bounding-box filter from the visible map, re-running both the
aggregate and the list. It needs a `bbox` filter in `get-profiles` and has to coexist with the "Living"
location state described in [`filters.md`](filters.md).

## 6. Not in scope

- Exact or live positions, or anything finer than the city.
- Maps of where members grew up or were born.
- A map on public pages such as `/stats`, which already has the country heatmap.

## 7. Checks before shipping

- Unit test for the aggregate query: a member with hidden location is absent for a viewer who may not
  see it, present for one who may.
- A signed-out request returns only locations set to "Everyone".
- `ui-check` on the people page in list and map modes, light and dark, desktop and mobile widths.
- Privacy page updated if any third-party host is used.
