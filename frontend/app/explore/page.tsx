import { requireSession } from "../session";
import Explorer from "./explorer";
export default async function Explore() {
  await requireSession("/explore");
  return <Explorer />;
}
