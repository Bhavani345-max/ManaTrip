"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, MapPin, Compass } from "lucide-react";
import Link from "next/link";
import { money, type Trip } from "./api";

export type Summary = Omit<
  Trip,
  | "expenses"
  | "allocations"
  | "members"
  | "members_spent_paise"
  | "unassigned_paise"
  | "contributions"
  | "members_given_paise"
>;
function saved(): Summary[] {
  try {
    const entries = JSON.parse(localStorage.getItem("mana.trips") || "[]");
    return Array.isArray(entries) ? entries : [];
  } catch {
    return [];
  }
}

export function remember(trip: Trip) {
  const {
    id,
    name,
    start_date,
    end_date,
    budget_paise,
    spent_paise,
    remaining_paise,
  } = trip;
  const summary = {
    planned_members: trip.planned_members,
    private: trip.private,
    id,
    name,
    start_date,
    end_date,
    budget_paise,
    spent_paise,
    remaining_paise,
  };
  try {
    localStorage.setItem(
      "mana.trips",
      JSON.stringify([summary, ...saved().filter((t) => t.id !== id)]),
    );
  } catch {
    /* The trip URL still works without browser storage. */
  }
}

export function date(value: string) {
  return new Date(value + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function useTrips() {
  const [trips, setTrips] = useState<Summary[]>([]);
  const [ready, setReady] = useState(false);
  const [local, setLocal] = useState(false);
  useEffect(() => {
    let current = true;
    const update = async () => {
      if (process.env.NODE_ENV === "development") {
        try {
          const response = await fetch("/api/trips", { cache: "no-store" });
          if (response.ok) {
            const data = await response.json();
            if (current) {
              setTrips([...saved().filter((t) => t.private), ...data]);
              setReady(true);
              setLocal(true);
            }
            return;
          }
        } catch {
          /* Use last viewed balances offline. */
        }
      }
      if (current) {
        setReady(true);
        setLocal(false);
        setTrips(saved());
      }
    };
    update();
    window.addEventListener("storage", update);
    return () => {
      current = false;
      window.removeEventListener("storage", update);
    };
  }, []);
  return { trips, local, ready };
}
export function TripsPage() {
  const history = useTrips();
  return <Library history={history} />;
}
export function Library({
  limit,
  history,
}: {
  limit?: number;
  history: ReturnType<typeof useTrips>;
}) {
  const { trips, local } = history;
  return (
    <section id="trips" className={limit ? "mt-7 scroll-mt-6" : ""}>
      {limit ? (
        <div className="flex justify-between">
          <h2>Recent trips</h2>
          <Link href="/trips" className="action">
            View all <ArrowUpRight size={16} />
          </Link>
        </div>
      ) : (
        <h1>My trips</h1>
      )}
      {limit ? (
        <div className="h-4" />
      ) : (
        <p className="muted text-sm mt-1 mb-5">
          {local
            ? "Private trips opened here and older trips from your local database."
            : "Trips opened in this browser, with their last viewed balances."}
        </p>
      )}
      {trips.length ? (
        <div className="tripGrid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trips.slice(0, limit).map((t) => (
            <Link
              className="panel trip-card"
              key={t.id}
              href={"/trips/" + t.id}
            >
              <div className="flex gap-2 items-center font-bold text-lg">
                <MapPin className="accent shrink-0" size={18} />
                <span className="wrap-anywhere">{t.name}</span>
                <ArrowUpRight className="ml-auto shrink-0" size={18} />
              </div>
              <p className="muted text-sm my-3">
                {date(t.start_date)} – {date(t.end_date)}
                {t.planned_members && (
                  <span className="block mt-1">
                    {t.planned_members}{" "}
                    {t.planned_members === 1 ? "member" : "members"} planned
                  </span>
                )}
              </p>
              <div className="track">
                <div
                  style={{
                    width:
                      Math.min(100, (t.spent_paise / t.budget_paise) * 100) +
                      "%",
                  }}
                />
              </div>
              <p
                className={
                  "mt-3 text-sm " +
                  (t.remaining_paise < 0 ? "danger" : "accent")
                }
              >
                <b>{money(Math.abs(t.remaining_paise))}</b>{" "}
                {t.remaining_paise < 0 ? "over budget" : "left"}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty">
          <Compass size={22} />
          <span>
            <Link className="action" href="/new">
              Create a trip
            </Link>{" "}
            or open a saved trip link to see it here.
          </span>
        </div>
      )}
    </section>
  );
}
