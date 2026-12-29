import { TrainFront, BedDouble, Utensils, ShoppingBag } from "lucide-react";
import type { Trip } from "../../api";

export const categories = {
  Transport: { Icon: TrainFront, tone: "" },
  Stay: { Icon: BedDouble, tone: "tone2" },
  Food: { Icon: Utensils, tone: "tone1" },
  Other: { Icon: ShoppingBag, tone: "tone3" },
};
export const names = Object.keys(categories) as (keyof typeof categories)[];
export type DashboardProps = {
  trip: Trip;
  update: (result: Trip, message: string) => void;
};
export function rupees(paise: number) {
  return (
    String(Math.floor(paise / 100)) +
    (paise % 100 ? "." + String(paise % 100).padStart(2, "0") : "")
  );
}
