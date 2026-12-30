"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Search, Compass, Route } from "lucide-react";
import "./explore.css";
const TravelMap = dynamic(() => import("./map"), { ssr: false });
export type Place = {
  name: string;
  lat: number;
  lon: number;
  id?: number;
  description?: string;
};
export type Road = {
  km: number;
  minutes: number;
  via: string;
  line: [number, number][];
};
const coords = (p: Place) => p.lat + "," + p.lon;
const empty: Place[] = [];
function useLookup<T>(params: string) {
  const [state, set] = useState<{ params: string; data?: T; error?: string }>({
    params: "",
  });
  const [retry, again] = useState(0);
  useEffect(() => {
    if (!params) return;
    const controller = new AbortController();
    fetch("/api/explore?" + params, { signal: controller.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!controller.signal.aborted)
          set(r.ok ? { params, data } : { params, error: data.error });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          set({ params, error: "Could not connect." });
      });
    return () => controller.abort();
  }, [params, retry]);
  const { data, error } =
    state.params === params ? state : { data: undefined, error: undefined };
  return {
    data,
    status:
      params && !data ? (
        error ? (
          <p role="alert">
            {error}{" "}
            <button
              className="action"
              onClick={() => {
                set({ params: "" });
                again(retry + 1);
              }}
            >
              Retry
            </button>
          </p>
        ) : (
          <p role="status" className="muted">
            Searching…
          </p>
        )
      ) : null,
  };
}
function Finder({
  label,
  value,
  choose,
}: {
  label: string;
  value?: Place;
  choose: (p?: Place) => void;
}) {
  const [input, type] = useState(""),
    [query, search] = useState("");
  const { data, status } = useLookup<Place[]>(
    query ? "q=" + encodeURIComponent(query) : "",
  );
  if (value)
    return (
      <div>
        <b className="text-sm">{label}</b>
        <button
          className="choice"
          onClick={() => {
            choose();
            search("");
          }}
        >
          {value.name}
          <span className="accent">Change</span>
        </button>
      </div>
    );
  return (
    <div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search(input.trim());
        }}
      >
        <label className="grow">
          {label}
          <input
            required
            maxLength={120}
            placeholder="City or landmark"
            value={input}
            onChange={(e) => {
              type(e.target.value);
              search("");
            }}
          />
        </label>
        <button aria-label={"Search " + label} className="w-12 shrink-0">
          <Search size={18} />
        </button>
      </form>
      {status}
      {data?.length === 0 && (
        <p>No matches. Try adding the state or country.</p>
      )}
      {data?.map((p, i) => (
        <button className="choice" key={i} onClick={() => choose(p)}>
          {p.name}
        </button>
      ))}
    </div>
  );
}
function Costs({ road, start, end }: { road: Road; start: Place; end: Place }) {
  const [people, count] = useState("2"),
    [fare, ticket] = useState(String(Math.ceil(road.km * 2))),
    [rate, change] = useState("8");
  const cars = Math.ceil(+people / 4);
  const bus = Math.round(+fare * +people * 100) / 100,
    car = Math.round(+rate * road.km * cars * 100) / 100;
  const valid =
    +people >= 1 &&
    +people <= 100 &&
    Number.isInteger(+people) &&
    +fare > 0 &&
    +rate > 0;
  const url =
    "https://www.google.com/maps/dir/?api=1&origin=" +
    coords(start) +
    "&destination=" +
    coords(end) +
    "&travelmode=";
  return (
    <section className="panel space-y-4">
      <h2>Compare one-way costs</h2>
      <p className="muted text-sm">
        Sample rates in ₹. Bus fare starts at ₹2/km per person. Replace it with
        a local quote. Allowing four travellers per car, excluding tolls and
        parking.
      </p>
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ["Travellers", people, count],
            ["Bus / person", fare, ticket],
            ["Car / km", rate, change],
          ] as const
        ).map(([label, v, set]) => (
          <label key={label}>
            {label}
            <input
              type="number"
              min={label === "Travellers" ? 1 : 0.01}
              step={label === "Travellers" ? 1 : 0.01}
              value={v}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        ))}
      </div>
      {valid ? (
        <>
          <div className="flex justify-between">
            <b>Public bus · ₹{+bus.toFixed(2)}</b>
            <b>
              {cars === 1 ? "Private car" : cars + " cars"} · ₹{car}
            </b>
          </div>
          <p className="accent font-semibold">
            {bus === car
              ? "Same estimated cost"
              : (bus < car ? "Bus" : "Car") +
                " saves ₹" +
                +Math.abs(bus - car).toFixed(2) +
                " for the group"}
          </p>
        </>
      ) : (
        <p role="alert">Enter 1–100 travellers and positive rates.</p>
      )}
      <p className="muted text-sm">
        Check transit availability and transfers before choosing. A car gives
        you more flexibility for stops.
      </p>
      <div className="flex flex-wrap gap-4">
        <a
          className="action"
          href={url + "transit"}
          target="_blank"
          rel="noreferrer"
        >
          Check public transport ↗
        </a>
        <a
          className="action"
          href={url + "driving"}
          target="_blank"
          rel="noreferrer"
        >
          Driving directions ↗
        </a>
      </div>
    </section>
  );
}
export default function Explorer() {
  const [start, setStart] = useState<Place>(),
    [city, setCity] = useState<Place>(),
    [spot, setSpot] = useState<Place>(),
    [interest, apply] = useState("");
  const end = spot || city;
  const sights = useLookup<{ spots: Place[]; ranking: string }>(
    city
      ? "to=" + coords(city) + "&interest=" + encodeURIComponent(interest)
      : "",
  );
  const route = useLookup<Road>(
    start && end ? "from=" + coords(start) + "&to=" + coords(end) : "",
  );
  const road = route.data,
    spots = sights.data?.spots || empty;
  return (
    <div className="explorer space-y-6">
      <div>
        <div className="eyebrow accent mb-2">
          <Compass size={17} />
          Explore
        </div>
        <h1>Where are you headed?</h1>
      </div>
      <div className="grid gap-5 lg:grid-cols-[360px_1fr] items-start">
        <div className="space-y-5">
          <section className="panel space-y-5">
            <Finder
              label="A · Starting point"
              value={start}
              choose={setStart}
            />
            <Finder
              label="B · Destination"
              value={city}
              choose={(p) => {
                setCity(p);
                setSpot(undefined);
                apply("");
              }}
            />
            {spot && (
              <div>
                Routing to <b>{spot.name}</b>
                <button className="action" onClick={() => setSpot(undefined)}>
                  Back to destination
                </button>
              </div>
            )}
            {!city ? (
              <p className="muted text-sm">
                Find a destination to explore nearby sights. Add a starting
                point for driving distance and costs.
              </p>
            ) : (
              <form
                key={coords(city)}
                onSubmit={(e) => {
                  e.preventDefault();
                  apply(
                    String(
                      new FormData(e.currentTarget).get("interest"),
                    ).trim(),
                  );
                  setSpot(undefined);
                }}
              >
                <label>
                  What interests you?
                  <input
                    name="interest"
                    maxLength={180}
                    placeholder="History, temples, lakes…"
                  />
                </label>
                <p className="muted text-xs">
                  When enabled, NVIDIA ranks sights using these preferences.
                  Leave out personal details.
                </p>
                <button>Rank nearby sights</button>
              </form>
            )}
          </section>
          {city && (
            <section className="panel space-y-3">
              <h2>Top sights within 10 km</h2>
              {sights.status}
              {sights.data && (
                <p className="muted text-xs">
                  {sights.data.ranking} · Wikipedia landmarks
                </p>
              )}
              {sights.data && !spots.length && (
                <p>No landmarks found nearby.</p>
              )}
              {spots.map((s, i) => (
                <div key={s.id}>
                  <button className="choice" onClick={() => setSpot(s)}>
                    {i + 1}. {s.name}
                  </button>
                  <a
                    className="muted text-xs hover:underline"
                    target="_blank"
                    rel="noreferrer"
                    href={"https://en.wikipedia.org/?curid=" + s.id}
                  >
                    {s.description || "Wikipedia"} ↗
                  </a>
                </div>
              ))}
            </section>
          )}
        </div>
        <div className="space-y-4 min-w-0 lg:sticky lg:top-4">
          <TravelMap
            start={start}
            end={end}
            road={road}
            spots={spot ? empty : spots}
            choose={setSpot}
          />
          {route.status}
          {road && start && end && (
            <>
              <div className="panel flex gap-4 items-center">
                <Route className="accent shrink-0" />
                <div>
                  <h2>
                    {road.km.toFixed(1)} km ·{" "}
                    {Math.floor(road.minutes / 60) || ""}
                    {road.minutes >= 60 ? " h " : ""}
                    {road.minutes % 60} min
                  </h2>
                  <p className="muted text-sm">
                    Driving to {end.name}
                    {road.via ? " via " + road.via : ""} · OSRM estimate without
                    traffic
                  </p>
                </div>
              </div>
              <Costs
                key={coords(start) + ":" + coords(end)}
                start={start}
                end={end}
                road={road}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
