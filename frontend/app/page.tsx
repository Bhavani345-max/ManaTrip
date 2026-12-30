import { requireSession } from "./session";
import Overview from "./overview";
export default async function Home() {
  await requireSession("/");
  return <Overview />;
}
