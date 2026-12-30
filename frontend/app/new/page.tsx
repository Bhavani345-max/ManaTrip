import { requireSession } from "../session";
import Planner from "../planner";
export default async function NewTrip() {
  await requireSession("/new");
  return <Planner />;
}
