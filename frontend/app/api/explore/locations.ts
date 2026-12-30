import type { Place } from "../../explore/types";
import { normalize } from "../../explore/sights";
type FetchJson = (
  url: string,
  options: RequestInit,
) => Promise<{ results?: City[]; features?: Feature[] }>;
type Feature = {
  geometry: { coordinates: number[] };
  properties: Record<string, string>;
};

type City = {
  name: string;
  admin1?: string;
  feature_code?: string;
  country?: string;
  latitude: number;
  longitude: number;
};
const label = (...names: (string | undefined)[]) =>
  [...new Set(names.filter(Boolean))].join(", ");
async function citiesFor(query: string, json: FetchJson) {
  const options = {
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 86400 },
  };
  const data = await json(
    "https://geocoding-api.open-meteo.com/v1/search?count=6&name=" + query,
    options,
  );
  const cities = (data.results ?? []).map((c) => ({
    regional: /^(ADM[12]|PCL.*|RGN)$/.test(c.feature_code || ""),
    lat: c.latitude,
    lon: c.longitude,
    name: label(c.name, c.admin1, c.country),
  }));
  return cities;
}
async function photon(query: string, json: FetchJson) {
  const regions = new Set([
    "state",
    "country",
    "region",
    "county",
    "province",
    "district",
    "island",
  ]);
  const { features } = await json(
    "https://photon.komoot.io/api/?limit=6&q=" + query,
    { signal: AbortSignal.timeout(5500), next: { revalidate: 86400 } },
  );
  return (features ?? []).map(
    ({
      properties: s,
      geometry: {
        coordinates: [lon, lat],
      },
    }) => ({
      lat,
      lon,
      regional: regions.has(s.type) || regions.has(s.osm_value),
      name: label(s.name, s.city, s.state, s.country),
    }),
  );
}
// OpenStreetMap relation 11251493 and GeoNames 1269843.
// Goa's state centre is absent from the city service even with a country filter.
const india: Place[] = [
  { name: "Goa, India", lat: 15.3004543, lon: 74.0855134, regional: true },
  { name: "Hyderabad, Telangana, India", lat: 17.38405, lon: 78.45636 },
];
function matches(p: Place, key: string) {
  const parts = p.name.split(",").map(normalize);
  return (
    parts[0] === key ||
    normalize(p.name) === key ||
    parts[0] + " " + parts.at(-1) === key
  );
}
export async function locations(q: string, json: FetchJson): Promise<Place[]> {
  const key = normalize(q);
  if (!key) return [];
  const query = encodeURIComponent(q);
  const pinned = india.find((p) => matches(p, key));
  const cities = await citiesFor(query, json).catch(() => null);
  const other =
    !pinned && !cities?.some((p) => matches(p, key))
      ? await photon(query, json).catch(() => null)
      : null;
  if (!pinned && !cities && !other) throw Error("Search unavailable");
  const all = [
    ...(pinned ? [pinned] : []),
    ...(other || []),
    ...(cities || []),
  ].filter(
    (p, i, list) =>
      p.name &&
      Number.isFinite(p.lat) &&
      Number.isFinite(p.lon) &&
      list.findIndex((x) => x.name === p.name) === i,
  );
  const exact = all.filter((p) => matches(p, key));
  if (exact.length) return exact;
  // Never plan a route or load sights for a fuzzy suggestion without a choice.
  return all.map((p) => ({ ...p, needsChoice: true }));
}
