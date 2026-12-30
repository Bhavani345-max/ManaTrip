import { test, expect } from "@playwright/test";
import { discover } from "../app/api/explore/discover";
import { searchable, words } from "../app/explore/sights";

test("Goa beaches remain available even when both providers are offline", async () => {
  const offline = async () => {
    throw Error("unavailable");
  };
  const { spots, partial } = await discover(
    offline,
    "15.3004543,74.0855134",
    "Goa",
    80,
    "",
  );
  expect(partial).toBe(true);
  expect(spots.map((p) => p.name)).toEqual(
    expect.arrayContaining([
      "Calangute Beach",
      "Baga Beach",
      "Palolem Beach",
      "Anjuna Beach",
    ]),
  );
  expect(
    spots.every((p) =>
      words("beaches").every((w) => searchable(p).includes(w)),
    ),
  ).toBe(true);
  expect(
    spots.every((p) => p.source.startsWith("https://www.openstreetmap.org/")),
  ).toBe(true);
});
test("a regional guide and map supply outlying sights and keep them within the chosen range", async () => {
  const fetch = async (url: string) => {
    const u = new URL(url);
    if (u.hostname === "overpass-api.de")
      return {
        elements: [
          {
            id: 77,
            type: "way",
            center: { lat: 0, lon: 0.5 },
            tags: { name: "Sunset Bay", natural: "beach" },
          },
          {
            id: 78,
            type: "node",
            lat: 0,
            lon: 2,
            tags: { name: "Distant Beach", natural: "beach" },
          },
        ],
      };
    const local = Array.from({ length: 12 }, (_, i) => ({
      title: "Museum " + i,
      pageid: i + 1,
      length: 10000,
      coordinates: [{ lat: 0, lon: 0.01 }],
    }));
    const pages =
      u.searchParams.get("generator") === "links"
        ? [
            local[0],
            {
              title: "Coastal Fort",
              pageid: 50,
              coordinates: [{ lat: 0, lon: 0.36 }],
            },
          ]
        : local;
    return { query: { pages } };
  };
  const region = await discover(fetch, "0,0", "Example", 80, "");
  expect(region.spots).toHaveLength(14);
  expect(region.spots.slice(0, 8).map((p) => p.name)).toEqual(
    expect.arrayContaining(["Sunset Bay", "Coastal Fort"]),
  );
  expect(region.spots.some((p) => p.name === "Distant Beach")).toBe(false);
  const small = await discover(fetch, "0,0", "Example", 10, "");
  expect(small.spots).toHaveLength(12);
  expect(small.spots.every((p) => p.group === "Culture")).toBe(true);
});
