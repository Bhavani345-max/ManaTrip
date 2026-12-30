export type Place = {
  lat: number;
  lon: number;
  name: string;
  id?: number;
  description?: string;
};
export type Road = { km: number; minutes: number; line: [number, number][] };
export const coords = (p: Place) => p.lat + "," + p.lon;
