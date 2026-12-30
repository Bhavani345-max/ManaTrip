import { useState } from "react";
import { coords, type Place, type Road } from "./types";
export default function Costs({
  road,
  start,
  end,
}: {
  road: Road;
  start: Place;
  end: Place;
}) {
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
