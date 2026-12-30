import { signedIn } from "../../session";

async function json(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "ManaTripBudget/1.0 (travel planner)" },
    redirect: "error",
    ...options,
  });
  if (!response.ok) throw Error("Provider unavailable");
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
  /\b(monument|fort|castle|temple|shrine|mosque|church|cathedral|museum|palace|garden|gardens|park|lake|waterfall|falls|beach|memorial|heritage|market|bazaar|landmark|gallery|zoo|aquarium|viewpoint|tomb|ruins|archaeological|tourist attraction|monastery|tower|sanctuary|caves?|basilica|mausoleum|stepwell|gurdwara|masjid)\b/i;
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
  const data = await json("https://en.wikipedia.org/w/api.php?" + params);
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
    .slice(0, 30);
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
        return { spots: ordered.slice(0, 8), ranking: "NVIDIA Nemotron" };
    } catch {
      /* Keep the local ordering if inference fails. */
    }
    return {
      spots: spots.slice(0, 8),
      ranking: "Local ranking · NVIDIA unavailable",
    };
  }
  return { spots: spots.slice(0, 8), ranking: "Local ranking" };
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
  try {
    if (!(await signedIn()))
      return reply({ error: "Sign in again to explore." }, 401);
    if (q && q.length <= 120) {
      const { features } = await json(
        "https://photon.komoot.io/api/?limit=6&q=" + encodeURIComponent(q),
      );
      const places = (features as Feature[]).map(
        ({
          properties: s,
          geometry: {
            coordinates: [lon, lat],
          },
        }: Feature) => ({
          lat,
          lon,
          name: [
            ...new Set([s.name, s.city, s.state, s.country].filter(Boolean)),
          ].join(", "),
        }),
      );
      return reply(
        places.filter(
          (place, i) =>
            place.name &&
            places.findIndex((other) => other.name === place.name) === i,
        ),
      );
    }
    if (point(to) && !from && interest.length <= 180)
      return reply(await nearby(to, interest));
    if (point(to) && point(from) && from !== to) {
      const xy = (s: string) => s.split(",").reverse().join(",");
      const data = await json(
        "https://router.project-osrm.org/route/v1/driving/" +
          xy(from) +
          ";" +
          xy(to) +
          "?overview=simplified&geometries=geojson&steps=true",
      );
      const route = data.routes?.[0];
      if (
        !route?.distance ||
        data.waypoints.some((w: { distance: number }) => w.distance > 2000)
      )
        return reply(
          { error: "No nearby driving route. Try another road or landmark." },
          422,
        );
      return reply({
        km: route.distance / 1000,
        minutes: Math.ceil(route.duration / 60),
        via: route.legs[0].summary,
        line: route.geometry.coordinates.map(([x, y]: number[]) => [y, x]),
      });
    }
    return reply({ error: "Choose two different locations." }, 400);
  } catch {
    return reply({ error: "Service unavailable. Please try again." }, 503);
  }
}
