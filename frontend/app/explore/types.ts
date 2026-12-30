export type Place = {
  lat: number;
  lon: number;
  name: string;
  regional?: boolean;
  needsChoice?: boolean;
  group?: string;
  source?: string;
  description?: string;
};
export type Road = { km: number; minutes: number; line: [number, number][] };
export const coords = (p: Place) => p.lat + "," + p.lon;
