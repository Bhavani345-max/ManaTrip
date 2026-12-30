import { signedIn } from "../../session";

async function json(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "ManaTripBudget/1.0 (travel planner)" },
    redirect: "error",
    ...options,
  });
  if (!response.ok) {
    console.warn("Explore provider", new URL(url).hostname, response.status);
    throw Error("Provider unavailable");
  }
  return response.json();
}
type Article = {
  title: string;
  pageid: number;
  description?: string;
  length: number;
  coordinates?: { lat: number; lon: number }[];
};
const sight =
  /\b(ghats?|monument|fort|castle|temple|shrine|mosque|church|cathedral|museum|palace|garden|gardens|park|lake|waterfall|falls|beach|memorial|heritage|market|bazaar|landmark|gallery|zoo|aquarium|viewpoint|tomb|ruins|archaeological|tourist attraction|monastery|tower|sanctuary|caves?|basilica|mausoleum|stepwell|gurdwara|masjid)\b/i;
async function nearby(point: string, interest: string) {
  const params = new URLSearchParams({
    action: "query",
    generator: "geosearch",
    ggscoord: point.replace(",", "|"),
    ggsradius: "10000",
    ggslimit: "500",
    prop: "coordinates|description|info",
    colimit: "max",
    format: "json",
    formatversion: "2",
  });
  const data = await json("https://en.wikipedia.org/w/api.php?" + params, {
    next: { revalidate: 86400 },
  });
  if (data.error) throw Error();
  const articles: Article[] = data.query?.pages ?? [];
  const terms = interest
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2)
    .map((t) => t.replace(/s$/, ""));
  const spots = articles
    .flatMap(({ title, description = "", coordinates, length, pageid }) => {
      const pos = coordinates?.[0],
        text = title + " " + description;
      if (
        !pos ||
        !sight.test(text) ||
        /\b(station|hospital|school|university|college|airport|constituency|company|demolished)\b/i.test(
          text,
        )
      )
        return [];
      const matches = terms.filter((t) =>
        text.toLowerCase().includes(t),
      ).length;
      return [
        {
          name: title,
          description,
          id: pageid,
          lat: pos.lat,
          lon: pos.lon,
          score: matches * 1e6 + length,
        },
      ];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, interest ? 30 : 150);
  const key = process.env.NVIDIA_API_KEY;
  if (key && interest && spots.length > 1) {
    try {
      const model = "nvidia/nemotron-3.5-rerank-1b";
      const { rankings } = await json(
        "https://ai.api.nvidia.com/v1/retrieval/" + model + "/reranking",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            query: {
              text:
                "Top tourist attractions to visit. Travel preferences: " +
                interest,
            },
            passages: spots.map((s) => ({
              text: s.name + " — " + s.description,
            })),
            truncate: "END",
          }),
        },
      );
      const ordered = rankings.map(
        ({ index }: { index: number }) => spots[index],
      );
      if (
        ordered.length === spots.length &&
        !ordered.includes(undefined) &&
        new Set(ordered).size === spots.length
      )
        return { spots: ordered, ranking: "NVIDIA Nemotron" };
    } catch {
      /* Keep the local ordering if inference fails. */
    }
    return {
      spots: spots.slice(0, 30),
      ranking: "Local ranking · NVIDIA unavailable",
    };
  }
  return { spots, ranking: "Local ranking" };
}
function point(value: string) {
  const [lat, lon] = value.split(",").map(Number);
  return (
    /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(value) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}
type Feature = {
  geometry: { coordinates: number[] };
  properties: Record<string, string>;
};

type City = {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
};
const label = (...names: (string | undefined)[]) =>
  [...new Set(names.filter(Boolean))].join(", ");
async function locations(q: string) {
  const query = encodeURIComponent(q);
  const options = {
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 86400 },
  };
  const data = await json(
    "https://geocoding-api.open-meteo.com/v1/search?count=6&name=" + query,
    options,
  ).catch(() => null);
  const cities = ((data?.results ?? []) as City[])
    .map((c) => ({
      lat: c.latitude,
      lon: c.longitude,
      name: label(c.name, c.admin1, c.country),
    }))
    .filter(
      (p, i, list) => list.findIndex((other) => other.name === p.name) === i,
    );
  if (cities[0]?.name.split(",")[0].toLowerCase() === q.toLowerCase())
    return cities;
  try {
    const places = await photon(query);
    return places.length ? places : cities;
  } catch (e) {
    if (data) return cities;
    throw e;
  }
}
async function photon(query: string) {
  const { features } = await json(
    "https://photon.komoot.io/api/?limit=6&q=" + query,
    { signal: AbortSignal.timeout(5500), next: { revalidate: 86400 } },
  );
  return (features as Feature[])
    .map(
      ({
        properties: s,
        geometry: {
          coordinates: [lon, lat],
        },
      }) => ({ lat, lon, name: label(s.name, s.city, s.state, s.country) }),
    )
    .filter(
      (p, i, list) =>
        p.name && list.findIndex((other) => other.name === p.name) === i,
    );
}
async function directions(from: string, to: string) {
  const xy = (s: string) => s.split(",").reverse().join(",");
  const path =
    "/route/v1/driving/" +
    xy(from) +
    ";" +
    xy(to) +
    "?overview=simplified&geometries=geojson&steps=false";
  for (const host of [
    "https://router.project-osrm.org",
    "https://routing.openstreetmap.de/routed-car",
  ]) {
    try {
      const data = await json(host + path, {
        signal: AbortSignal.timeout(6500),
        next: { revalidate: 3600 },
      });
      const route = data.routes?.[0];
      if (
        !route?.distance ||
        data.waypoints.some((w: { distance: number }) => w.distance > 2000)
      )
        continue;
      return {
        km: route.distance / 1000,
        minutes: Math.ceil(route.duration / 60),
        line: route.geometry.coordinates.map(([x, y]: number[]) => [y, x]),
      };
    } catch {
      continue;
    }
  }
  throw Error("No route");
}
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const from = p.get("from") || "",
    to = p.get("to") || "",
    q = p.get("q")?.trim() || "",
    interest = p.get("interest") || "";
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  let error = "Could not verify your session. Check your connection.";
  try {
    if (!(await signedIn()))
      return reply({ error: "Sign in again to explore." }, 401);
    if (q && q.length <= 120) {
      error = "Place search is offline. Enter latitude, longitude instead.";
      return reply(await locations(q));
    }
    if (point(to) && !from && interest.length <= 180) {
      error = "Nearby sights could not be loaded. Try again shortly.";
      return reply(await nearby(to, interest));
    }
    if (point(to) && point(from) && from !== to) {
      error =
        "No driving route available. Try a nearby road or another destination.";
      return reply(await directions(from, to));
    }
    return reply({ error: "Choose two different locations." }, 400);
  } catch {
    return reply({ error }, 503);
  }
}
