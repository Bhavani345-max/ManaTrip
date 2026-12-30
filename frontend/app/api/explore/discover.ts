import {
  category,
  direct,
  normalize,
  words,
  searchable,
} from "../../explore/sights";
import type { Place } from "../../explore/types";

type Article = {
  title: string;
  pageid?: number;
  description?: string;
  length?: number;
  coordinates?: { lat: number; lon: number }[];
};
type Element = {
  id: number;
  type: string;
  tags: Record<string, string>;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
};
type Point = { lat: number; lon: number };
type Candidate = Place & { score: number; group: string; source: string };
type FetchJson = (url: string, options?: RequestInit) => Promise<unknown>;

// A small fallback for missing beach coordinates in the Goa guide.
// © OpenStreetMap contributors, ODbL. Each item retains its source feature.
const coast: [string, string, number, number][] = [
  ["Baga Beach", "relation/6423947", 15.5575058, 73.7504905],
  ["Calangute Beach", "relation/6423948", 15.5423823, 73.7555215],
  ["Palolem Beach", "relation/8111859", 15.0086661, 74.0203046],
  ["Anjuna Beach", "way/128565248", 15.576145, 73.7398429],
  ["Colva Beach", "node/493623284", 15.2756507, 73.9137265],
  ["Candolim Beach", "way/397051478", 15.5178808, 73.7628995],
  ["Agonda Beach", "way/128594641", 15.0425829, 73.9852374],
  ["Miramar Beach", "way/89536042", 15.4765425, 73.8066337],
  ["Big Vagator Beach", "way/90307703", 15.6022668, 73.7334766],
];
const osm = "https://www.openstreetmap.org/";
async function wiki(fetchJson: FetchJson, params: Record<string, string>) {
  const query = new URLSearchParams({
    action: "query",
    prop: "coordinates|description|info",
    colimit: "max",
    format: "json",
    formatversion: "2",
    ...params,
  });
  const data = (await fetchJson("https://en.wikipedia.org/w/api.php?" + query, {
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(6500),
  })) as { error?: unknown; query?: { pages: Article[] } };
  if (data.error) throw Error("Wikipedia unavailable");
  return data.query?.pages ?? [];
}
async function overpass(fetchJson: FetchJson, around: string) {
  const query =
    '[out:json][timeout:8];(nwr["natural"="beach"]["name"]' +
    around +
    ';nwr["tourism"~"^(attraction|museum|viewpoint|zoo|aquarium|theme_park)$"]["name"]["wikidata"]' +
    around +
    ';nwr["natural"~"^(peak|cave_entrance|volcano)$"]["name"]["wikidata"]' +
    around +
    ';nwr["waterway"="waterfall"]["name"]' +
    around +
    ";);out center 600;";
  const data = (await fetchJson(
    "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query),
    {
      headers: {
        "User-Agent": "ManaTripBudget/1.0 (travel planner)",
        Accept: "application/json",
      },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(7500),
    },
  )) as { elements: Element[]; remark?: string };
  if (!data.elements || (data.remark && !data.elements.length))
    throw Error("Map search unavailable");
  return data.elements;
}
export async function discover(
  fetchJson: FetchJson,
  point: string,
  destination: string,
  radius: number,
  interest: string,
) {
  const [lat, lon] = point.split(",").map(Number),
    center = { lat, lon };
  const title = destination.replace(/[|\x00-\x1f]/g, "").trim();
  const [local, guide, map] = await Promise.allSettled([
    wiki(fetchJson, {
      generator: "geosearch",
      ggscoord: point.replace(",", "|"),
      ggsradius: String(Math.min(10000, radius * 1000)),
      ggslimit: "500",
    }),
    title
      ? wiki(fetchJson, {
          generator: "links",
          gplnamespace: "0",
          gpllimit: "max",
          // Mixing in the main city article can exhaust the link limit alphabetically.
          titles:
            "Tourism in " + title + "|List of tourist attractions in " + title,
        })
      : Promise.resolve([]),
    overpass(
      fetchJson,
      "(around:" + radius * 1000 + "," + lat + "," + lon + ")",
    ),
  ]);
  const linked = guide.status === "fulfilled" ? guide.value : [];
  const guideNames = new Set(
    linked.map((p) => normalize(p.title.split(",")[0])),
  );
  const candidates = new Map<string, Candidate>();
  const mapped = new Set(
    (map.status === "fulfilled" ? map.value : []).map(({ tags }) =>
      normalize(tags["name:en"] || tags.name),
    ),
  );
  const terms = words(interest);
  function add(
    p: Point,
    name: string,
    description: string,
    source: string,
    base: number,
    group = category(name, description),
  ) {
    const dist = direct(center, p);
    if (!group || !name || !Number.isFinite(dist) || dist > radius) return;
    const key = normalize(name);
    const baseName = normalize(name.split(",")[0]);
    const related =
      guideNames.has(baseName) ||
      guideNames.has(baseName.replace(/ beach$/, ""));
    const match = searchable({
      name,
      description,
      group,
      lat: p.lat,
      lon: p.lon,
    });
    const score =
      base +
      (/\b(UNESCO|world heritage|national monument)\b/i.test(description)
        ? 10
        : 0) +
      (related ? 30 : 0) +
      terms.filter((w) => match.includes(w)).length * 100 -
      (12 * dist) / radius;
    const old = candidates.get(key);
    if (!old || score > old.score)
      candidates.set(key, {
        name,
        lat: p.lat,
        lon: p.lon,
        description,
        source,
        group,
        score,
      });
  }
  for (const a of [
    ...(local.status === "fulfilled" ? local.value : []),
    ...linked,
  ]) {
    const pos = a.coordinates?.[0],
      desc = a.description ?? "";
    if (
      !pos ||
      !a.pageid ||
      normalize(a.title) === normalize(title) ||
      /\b(station|hospital|school|university|college|airport|constituency|company|demolished|film|railway line|district of|electoral|sports team|neighbou?rhood|suburb|residential area|stadium)\b/i.test(
        a.title + " " + desc,
      )
    )
      continue;
    add(
      pos,
      a.title,
      desc,
      "https://en.wikipedia.org/?curid=" + a.pageid,
      Math.min(50, Math.log2(1 + (a.length ?? 0) / 1000) * 7) +
        (mapped.has(normalize(a.title)) ? 15 : 0),
    );
  }
  if (map.status === "fulfilled")
    for (const feature of map.value) {
      const tags = feature.tags,
        pos = feature.center ?? { lat: feature.lat!, lon: feature.lon! };
      const name = tags["name:en"] || tags.name;
      const type = (
        tags.natural ||
        tags.waterway ||
        tags.tourism ||
        "attraction"
      ).replaceAll("_", " ");
      const desc = type[0].toUpperCase() + type.slice(1);
      add(
        pos,
        name,
        desc,
        osm + feature.type + "/" + feature.id,
        12 + (tags.wikidata ? 12 : 0) + (tags.wikipedia ? 14 : 0),
        category(name, desc) ?? "Landmarks",
      );
    }
  coast.forEach(([name, path, lat, lon], index) => {
    add({ lat, lon }, name, "Beach in Goa, India", osm + path, 61 - index * 3);
  });
  if (
    !candidates.size &&
    local.status === "rejected" &&
    map.status === "rejected"
  )
    throw Error("No data sources");
  const sorted = [...candidates.values()].sort((a, b) => b.score - a.score);
  // Give different kinds of places room on the first page.
  const first: Candidate[] = [],
    rest: Candidate[] = [];
  for (const item of sorted) {
    const max = 3;
    if (
      first.length < 12 &&
      first.filter((p) => p.group === item.group).length < max
    )
      first.push(item);
    else rest.push(item);
  }
  const spots = (interest ? sorted : [...first, ...rest]).map(
    ({ score, ...spot }) => spot,
  );
  return {
    spots,
    partial:
      local.status === "rejected" ||
      map.status === "rejected" ||
      guide.status === "rejected",
  };
}
