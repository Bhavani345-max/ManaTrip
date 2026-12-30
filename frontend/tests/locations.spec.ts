import { test, expect } from "@playwright/test";
import { locations } from "../app/api/explore/locations";
const genoa = {
  name: "Genoa",
  admin1: "Liguria",
  country: "Italy",
  latitude: 44.40478,
  longitude: 8.94439,
};
const geocoder = async (url: string) => {
  if (url.includes("photon")) throw Error("offline");
  return {
    results: [
      genoa,
      {
        name: "Goa",
        country: "Philippines",
        latitude: 13.6978,
        longitude: 123.4892,
      },
    ],
  };
};
test("Goa defaults to the Indian state even if Genoa is returned first", async () => {
  for (const q of ["goa", "GOA", "Goa, India", "goa india"]) {
    const hits = await locations(q, geocoder);
    expect(hits[0]).toMatchObject({
      name: "Goa, India",
      regional: true,
      lat: 15.3004543,
      lon: 74.0855134,
    });
    expect(hits.some((p) => p.name.includes("Genoa"))).toBe(false);
  }
  expect((await locations("Genoa", geocoder))[0].name).toBe(
    "Genoa, Liguria, Italy",
  );
});
test("Hyderabad and Goa still resolve if geocoding is offline", async () => {
  const offline = async () => {
    throw Error("offline");
  };
  expect((await locations("Hyderabad", offline))[0].name).toBe(
    "Hyderabad, Telangana, India",
  );
  expect((await locations("Goa", offline))[0].name).toBe("Goa, India");
});
test("an exact result beats a fuzzy first hit and fuzzy-only results require confirmation", async () => {
  const search = async () => ({
    results: [
      genoa,
      { name: "Agra", country: "India", latitude: 27.18, longitude: 78.01 },
    ],
  });
  expect((await locations("Agra", search))[0].name).toBe("Agra, India");
  expect((await locations("Genoo", geocoder))[0].needsChoice).toBe(true);
  const photonOnly = async (url: string) => {
    if (!url.includes("photon")) throw Error("offline");
    return {
      features: [
        {
          geometry: { coordinates: [78.01, 27.18] },
          properties: { name: "Agra", country: "India" },
        },
      ],
    };
  };
  expect((await locations("Agra", photonOnly))[0].name).toBe("Agra, India");
});
