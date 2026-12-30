import { requireSession } from "../session";
import Review from "../review";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string }>;
}) {
  const { trip } = await searchParams;
  const id = typeof trip === "string" && /^\d+$/.test(trip) ? Number(trip) : 0;
  await requireSession("/analytics" + (id ? "?trip=" + id : ""));
  return <Review section="analytics" key={id} initial={id} />;
}
