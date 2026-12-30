"use client";
import dynamic from "next/dynamic";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpDown,
  Compass,
  Search,
  Route,
  Clock3,
  MapPin,
  ArrowUpRight,
  Landmark,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";
import { direct, words, searchable, groups } from "./sights";
import Costs from "./costs";
import "./explore.css";
const TravelMap = dynamic(() => import("./map"), {
  ssr: false,
  loading: () => <div className="panel">Loading map…</div>,
});
import { coords, type Place, type Road } from "./types";
const short = (p: Place) => p.name.split(",")[0];
const km = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 1 }) + " km";
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again.";
async function lookup<T>(
  data: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch("/api/explore?" + new URLSearchParams(data), {
    signal,
  });
  const result = await r.json().catch(() => null);
  if (!r.ok || !result)
    throw Error(result?.error || "Could not connect. Please try again.");
  return result;
}
async function resolvePlace(q: string) {
  const pair = q.split(",").map((v) => v.trim());
  if (pair.length === 2 && pair.every((v) => /^-?\d+(\.\d+)?$/.test(v))) {
    const [lat, lon] = pair.map(Number);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180)
      throw Error("Check latitude (±90) and longitude (±180).");
    return [{ lat, lon, name: q }];
  }
  const places = await lookup<Place[]>({ q });
  if (!places.length)
    throw Error("No match for “" + q + "”. Add a state or country.");
  return places;
}
type Result = { partial: boolean; spots: Place[]; ranking: string };
function Sights({ city, choose }: { city: Place; choose: (p: Place) => void }) {
  const [radius, setRadius] = useState(city.regional ? 80 : 30),
    [count, show] = useState(12);
  const destination = /^-?\d/.test(city.name) ? "" : short(city);
  const [filter, setFilter] = useState(""),
    [data, setData] = useState<Result>(),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const [ranked, setRanked] = useState<Result>(),
    [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    const c = new AbortController();
    setError("");
    lookup<Result>(
      { to: coords(city), destination, radius: String(radius) },
      c.signal,
    )
      .then(setData)
      .catch((e) => {
        if (!c.signal.aborted) setError(message(e));
      });
    return () => {
      c.abort();
      request.current?.abort();
    };
  }, [city, retry, destination, radius]);
  async function rank() {
    if (!filter.trim() || busy) return;
    const c = (request.current = new AbortController());
    setBusy(true);
    try {
      const r = await lookup<Result>(
        {
          to: coords(city),
          destination,
          radius: String(radius),
          interest: filter.trim(),
        },
        c.signal,
      );
      if (!c.signal.aborted) setRanked(r);
    } catch {
      if (!c.signal.aborted)
        setRanked({ partial: true, spots: [], ranking: "Ranking unavailable" });
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  const tokens = words(filter);
  const category = Object.keys(groups).find(
    (g) => g.toLowerCase() === filter.trim().toLowerCase(),
  );
  const pool = data?.spots ?? [];
  const matches = pool.filter((p) =>
    category
      ? p.group === category
      : tokens.every((w) => searchable(p).includes(w)),
  );
  // Reranking only covers the first 30 candidates. Keep other matches accessible.
  const boosted =
    ranked?.ranking === "NVIDIA Nemotron"
      ? ranked.spots.filter((p) => !category || p.group === category)
      : [];
  const results = boosted.length
    ? [
        ...boosted,
        ...matches.filter((p) => !boosted.some((b) => b.source === p.source)),
      ]
    : matches;
  const list = results.slice(0, count);
  function changeFilter(text: string) {
    request.current?.abort();
    setBusy(false);
    setRanked(undefined);
    show(12);
    setFilter(text);
  }
  function changeRadius(next: number) {
    changeFilter(filter);
    setData(undefined);
    setRadius(next);
  }
  return (
    <section className="panel sights">
      <div className="flex items-center gap-3">
        <Landmark className="accent" />
        <h2>Tourist spots near {short(city)}</h2>
      </div>
      <div className="range">
        <span>{data ? results.length + " sights" : "Search radius"}</span>
        <select
          aria-label="Search radius"
          value={radius}
          onChange={(e) => changeRadius(Number(e.target.value))}
        >
          {[10, 30, 80].map((n) => (
            <option key={n} value={n}>
              Within {n} km
            </option>
          ))}
        </select>
      </div>
      <p className="muted text-xs">
        Straight-line distances · Wikipedia &amp; OpenStreetMap
      </p>
      {data?.partial && (
        <p className="muted text-xs mt-1">
          Some sources are unavailable. Results may be limited.
        </p>
      )}
      <form
        className="spotSearch"
        onSubmit={(e) => {
          e.preventDefault();
          rank();
        }}
      >
        <Search size={18} />
        <input
          aria-label="Search tourist spots"
          type="search"
          maxLength={180}
          value={filter}
          placeholder="Search beaches, temples, museums…"
          onChange={(e) => changeFilter(e.target.value)}
        />
      </form>
      {data && (
        <div className="filters">
          {[
            "All",
            ...new Set(
              data.spots.map((p) => p.group).filter((g): g is string => !!g),
            ),
          ].map((g) => (
            <button
              key={g}
              aria-pressed={filter === (g === "All" ? "" : g)}
              onClick={() => changeFilter(g === "All" ? "" : g)}
            >
              {g}
            </button>
          ))}
        </div>
      )}
      {filter.trim() && data && (
        <div className="mb-4 text-xs muted">
          <button className="action" onClick={rank} disabled={busy}>
            {busy ? "Ranking…" : "Rank by preference with NVIDIA"}{" "}
            <ArrowRight size={15} />
          </button>
          <p>
            {ranked?.ranking ||
              "Sends your search and candidate sights to NVIDIA."}
          </p>
        </div>
      )}
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="action" onClick={() => setRetry(retry + 1)}>
            Retry
          </button>
        </p>
      ) : !data ? (
        <p role="status">Finding nearby sights…</p>
      ) : !list.length ? (
        <div className="text-sm">
          No matches within {radius} km.
          {radius < 80 ? (
            <button className="action" onClick={() => changeRadius(80)}>
              Search within 80 km <ArrowRight size={15} />
            </button>
          ) : (
            " Try a different search or a more specific destination."
          )}
        </div>
      ) : (
        list.map((p, i) => (
          <div className="spotRow" key={p.source}>
            <button title="Show on map" onClick={() => choose(p)}>
              <span>{i + 1}</span>
              <div>
                <b>{p.name}</b>
                <small>
                  {km(direct(city, p))} from destination ·{" "}
                  {p.description || "Landmark"}
                </small>
              </div>
            </button>
            <a
              className="action"
              aria-label={"Read about " + p.name}
              href={p.source}
              target="_blank"
              rel="noreferrer"
            >
              <ArrowUpRight size={18} />
            </a>
          </div>
        ))
      )}
      {list.length < results.length && (
        <button className="action mt-3" onClick={() => show(count + 12)}>
          Show more sights ({results.length - list.length} left)
        </button>
      )}
    </section>
  );
}
export default function Explorer() {
  const [fields, setFields] = useState(["", ""]),
    [results, setResults] = useState<Place[][]>([[], []]),
    [spot, setSpot] = useState<Place>();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [attempt, retry] = useState(0);
  const [road, setRoad] = useState<Road>(),
    [issue, setIssue] = useState("");
  const start = results[0][0]?.needsChoice ? undefined : results[0][0],
    city = results[1][0]?.needsChoice ? undefined : results[1][0],
    end = spot || city;
  function reset() {
    setRoad(undefined);
    setIssue("");
    setError("");
    setSpot(undefined);
  }
  async function search() {
    if (pending || !fields[1].trim()) return;
    setPending(true);
    reset();
    try {
      const [a, b] = await Promise.all(
        fields.map((s, i) =>
          !s.trim()
            ? []
            : results[i].length
              ? results[i]
              : resolvePlace(s.trim()),
        ),
      );
      setResults([a, b]);
      retry((n) => n + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      setPending(false);
    }
  }
  useEffect(() => {
    if (!start || !end) return;
    const c = new AbortController();
    setRoad(undefined);
    setIssue("");
    lookup<Road>({ from: coords(start), to: coords(end) }, c.signal)
      .then((r) => {
        if (!c.signal.aborted) setRoad(r);
      })
      .catch((e) => {
        if (!c.signal.aborted) setIssue(message(e));
      });
    return () => c.abort();
  }, [start, end, attempt]);
  function focus(p?: Place) {
    if (window.matchMedia("(max-width:850px)").matches)
      document.querySelector(".mapBox")?.scrollIntoView({ block: "center" });
    setSpot(p);
    setRoad(undefined);
    setIssue("");
    retry((n) => n + 1);
  }
  return (
    <div className="explorer">
      <div className="eyebrow accent">
        <Compass size={17} />
        Explore
      </div>
      <h1 className="mt-1 mb-6">Plan your route</h1>
      <div className="journey">
        <section className="panel routeBox">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
          >
            <div className="locations">
              {["From", "To"].map((title, i) => (
                <div key={title} className="location">
                  <label>
                    <span className="letter">{i ? "B" : "A"}</span>
                    {title}
                    <input
                      disabled={pending}
                      aria-label={title}
                      placeholder={
                        i ? "Destination" : "Starting point (optional)"
                      }
                      required={i === 1}
                      maxLength={120}
                      value={fields[i]}
                      onChange={(e) => {
                        reset();
                        setFields(
                          fields.map((v, j) => (i === j ? e.target.value : v)),
                        );
                        setResults(results.map((v, j) => (i === j ? [] : v)));
                      }}
                    />
                  </label>
                  {results[i].length > 0 && (
                    <select
                      aria-label={title + " match"}
                      disabled={pending}
                      value={results[i][0].needsChoice ? "" : "0"}
                      onChange={(e) => {
                        const item = results[i][+e.target.value];
                        reset();
                        setResults(
                          results.map((v, j) =>
                            j === i
                              ? [
                                  { ...item, needsChoice: false },
                                  ...v.filter((p) => p !== item),
                                ]
                              : v,
                          ),
                        );
                        setFields(
                          fields.map((v, j) => (i === j ? item.name : v)),
                        );
                        retry((n) => n + 1);
                      }}
                    >
                      {results[i][0].needsChoice && (
                        <option value="" disabled>
                          Choose a suggested place
                        </option>
                      )}
                      {results[i].map((p, k) => (
                        <option key={k} value={k}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
              <button
                className="swap"
                disabled={pending}
                aria-label="Swap locations"
                type="button"
                onClick={() => {
                  reset();
                  setFields([...fields].reverse());
                  setResults([...results].reverse());
                  retry((n) => n + 1);
                }}
              >
                <ArrowUpDown size={17} />
              </button>
            </div>
            <button disabled={pending || !fields[1].trim()}>
              {pending ? (
                <LoaderCircle className="animate-spin" size={18} />
              ) : (
                <Search size={18} />
              )}
              {pending
                ? "Finding places…"
                : fields[0].trim()
                  ? "Search route"
                  : "Search destination"}
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {results.some((list) => list[0]?.needsChoice) && (
            <p role="status" className="mt-3 text-sm">
              No exact match. Select a suggestion above or add the state and
              country.
            </p>
          )}
          {spot && city && (
            <div className="mt-3">
              <b>{spot.name}</b>{" "}
              <button className="action" onClick={() => focus()}>
                Back to {short(city)}
              </button>
            </div>
          )}
          <div className="metrics" aria-live="polite">
            <div>
              <span>
                <Route size={15} />
                {issue ? "Straight line" : "Road distance"}
              </span>
              <strong>
                {road
                  ? km(road.km)
                  : issue && start && end
                    ? km(direct(start, end))
                    : "—"}
              </strong>
            </div>
            <div>
              <span>
                <Clock3 size={15} />
                Drive time
              </span>
              <strong>
                {road
                  ? (road.minutes >= 60
                      ? Math.floor(road.minutes / 60) + " h "
                      : "") +
                    (road.minutes % 60) +
                    " min"
                  : "—"}
              </strong>
            </div>
          </div>
          <div className="muted text-xs mt-3">
            {issue ? (
              <p role="alert">
                {issue}{" "}
                <button className="action" onClick={() => focus(spot)}>
                  Retry
                </button>
              </p>
            ) : road ? (
              "OSRM estimate without live traffic"
            ) : start && end ? (
              "Calculating your route…"
            ) : city ? (
              "Add a starting point for road distance."
            ) : (
              "Enter a city, landmark or latitude, longitude."
            )}
          </div>
        </section>
        <TravelMap start={start} end={end} road={road} />
        {city && <Sights key={coords(city)} city={city} choose={focus} />}
      </div>
      {city ? (
        <div className="details">
          {road && start && end && (
            <Costs
              key={coords(start) + ":" + coords(end)}
              start={start}
              end={end}
              road={road}
            />
          )}
        </div>
      ) : (
        <p className="muted flex items-center gap-2 text-sm mt-5">
          <MapPin size={17} />
          Search a destination to discover nearby tourist spots.
        </p>
      )}
      <footer className="muted text-xs mt-5">
        Place data from{" "}
        <a className="underline" href="https://open-meteo.com/">
          Open-Meteo
        </a>
        , GeoNames and OpenStreetMap contributors
      </footer>
    </div>
  );
}
