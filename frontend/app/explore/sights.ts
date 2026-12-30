import type { Place } from "./types";
export function direct(
  a: Pick<Place, "lat" | "lon">,
  b: Pick<Place, "lat" | "lon">,
) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export const groups = {
  Beaches: /\b(beach(es)?|seashore|seaside)\b/i,
  Nature:
    /\b(waterfalls?|falls|lakes?|parks?|gardens?|valley|wildlife|sanctuary|viewpoint|caves?|peak|hills?|mountain|forest|lagoon|island|canyon|glacier|riverfront|backwaters|reserve|zoo|aquarium)\b/i,
  Heritage:
    /\b(heritage|monument|fort|castle|palace|memorial|tomb|ruins|archaeological|ghats?|mausoleum|stepwell|citadel|pyramid|historic site)\b/i,
  "Sacred sites":
    /\b(temples?|mandir|shrine|mosque|church|cathedral|monastery|basilica|gurdwara|masjid|pagoda|stupa|abbey|synagogue)\b/i,
  Culture: /\b(museums?|gallery|theatre|theater|opera house|art centre)\b/i,
  Landmarks:
    /\b(market|bazaar|landmark|tourist attraction|tower|bridge|lighthouse|square|amusement park|promenade|waterfront|theme park|water park|statue|observatory|skyscraper)\b/i,
};
export function category(title: string, description: string) {
  for (const text of [title, description]) {
    for (const [key, pattern] of Object.entries(groups))
      if (pattern.test(text)) return key;
  }
}
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export function words(text: string) {
  return normalize(text)
    .split(" ")
    .filter(Boolean)
    .map((t) => t.replace(/ches$/, "ch").replace(/s$/, ""));
}
export function searchable(p: Place) {
  return normalize([p.name, p.description, p.group].join(" "));
}
