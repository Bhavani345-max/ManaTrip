"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { type Trip, request } from "./api";
import { useTrips, remember } from "./library";
import { Analytics, Report } from "./insights";
export default function Review({
  section,
  initial,
}: {
  section: "analytics" | "reports";
  initial: number;
}) {
  const { trips, ready } = useTrips();
  const [choice, choose] = useState(initial),
    [trip, setTrip] = useState<Trip>(),
    [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const id = choice || trips[0]?.id;
  const report = section === "reports";
  useEffect(() => {
    if (!id) return;
    let current = true;
    setTrip(undefined);
    setError("");
    request("/" + id)
      .then((t) => {
        if (current) {
          remember(t);
          setTrip(t);
        }
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [id, attempt]);
  return (
    <div className="review">
      <div className="reviewHead noPrint">
        <h1>{report ? "Reports" : "Analytics"}</h1>
        {trips.length > 0 && (
          <label>
            Trip
            <select
              value={id}
              onChange={(e) => {
                choose(Number(e.target.value));
                setError("");
                setTrip(undefined);
                window.history.replaceState(
                  null,
                  "",
                  "/" + section + "?trip=" + e.target.value,
                );
              }}
            >
              {!trips.some((t) => t.id === id) && (
                <option value={id}>{trip?.name || "Selected trip"}</option>
              )}
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.start_date}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!id && ready ? (
        <div className="panel text-center space-y-4">
          <h2>No trips opened yet</h2>
          <p className="muted">
            Open a saved trip link or create your first trip to see your{" "}
            {section}.
          </p>
          <div className="flex flex-wrap gap-5 justify-center">
            <Link className="cta" href="/new">
              Create trip
            </Link>
            <Link className="action" href="/demo">
              Try demo <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      ) : error ? (
        <div className="panel">
          <p role="alert">{error}</p>
          <Link href={"/trips/" + id} className="action mr-5">
            Open trip
          </Link>
          <button className="plain" onClick={() => retry(attempt + 1)}>
            Retry
          </button>
        </div>
      ) : trip && trip.id === id ? (
        <>
          <div className="flex justify-between gap-4 mb-4 noPrint">
            <Link className="action" href={"/trips/" + id}>
              Open trip
            </Link>
            <Link
              className="action"
              href={(report ? "/analytics" : "/reports") + "?trip=" + id}
            >
              {report ? "View analytics" : "Export & share"}
              <ArrowRight size={16} />
            </Link>
          </div>
          {report ? <Report trip={trip} /> : <Analytics key={id} trip={trip} />}
        </>
      ) : (
        <p role="status">Loading trip…</p>
      )}
    </div>
  );
}
