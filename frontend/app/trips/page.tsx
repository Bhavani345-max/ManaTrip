import { requireSession } from "../session";
import { TripsPage } from "../library";
export default async function Trips() {
  await requireSession("/trips");
  return <TripsPage />;
}
