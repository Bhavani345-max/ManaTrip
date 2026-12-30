import { requireSession } from "../session";
import Review from "../review";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string }>;
}) {
  const { trip } = await searchParams;
  const id = typeof trip === "string" && /^\d+$/.test(trip) ? Number(trip) : 0;
  await requireSession("/reports" + (id ? "?trip=" + id : ""));
  return <Review section="reports" key={id} initial={id} />;
}
