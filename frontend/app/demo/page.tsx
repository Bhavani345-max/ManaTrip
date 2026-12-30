"use client";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { RotateCcw, Plus } from "lucide-react";
import { type Trip, parseAmount, money } from "../api";
import { names } from "../trips/[id]/categories";
import { Analytics, Report, localDay } from "../insights";
import "../explore/explore.css";
const MapView = dynamic(() => import("../explore/map"), { ssr: false });
function sample(): Trip {
  const expenses = (
    [
      ["Train tickets", "Transport", 5200, -2],
      ["Beachside stay", "Stay", 7800, -2],
      ["Dinner", "Food", 1650, -1],
      ["Scooter rentals", "Transport", 1200, -1],
      ["Museum tickets", "Other", 800, 0],
      ["Lunch", "Food", 1350, 0],
    ] as const
  ).map(([name, category, amount, offset], id) => ({
    name,
    id,
    category,
    amount_paise: amount * 100,
    spent_on: localDay(offset),
    member_id: (id % 4) + 1,
  }));
  const members = ["Anu", "Kiran", "Ravi", "Sara"].map((name, i) => ({
    name,
    id: i + 1,
    age: null,
    place: null,
    phone: null,
    email: null,
    aadhaar_last4: null,
    given_paise: 500000,
    spent_paise: expenses.reduce(
      (s, e) => s + (e.member_id === i + 1 ? e.amount_paise : 0),
      0,
    ),
  }));
  const spent = expenses.reduce((s, e) => s + e.amount_paise, 0);
  return {
    id: 0,
    name: "Goa getaway",
    planned_members: 4,
    private: false,
    members,
    contributions: [],
    members_given_paise: 2000000,
    members_spent_paise: spent,
    unassigned_paise: 0,
    start_date: localDay(-2),
    end_date: localDay(2),
    budget_paise: 3000000,
    spent_paise: spent,
    remaining_paise: 3000000 - spent,
    allocations: {
      Transport: 800000,
      Food: 650000,
      Stay: 1200000,
      Other: 350000,
    },
    expenses,
  };
}
const destination = { lat: 15.4909, lon: 73.8278, name: "Panaji, Goa" };
export default function Demo() {
  const [trip, set] = useState<Trip>(),
    [tab, show] = useState("Overview"),
    [notice, say] = useState("");
  useEffect(() => set(sample()), []);
  if (!trip) return <p role="status">Loading sample trip…</p>;
  return (
    <div className="demo">
      <div className="noPrint">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h1>Interactive demo</h1>
          <button
            className="plain"
            onClick={() => {
              set(sample());
              say("");
              show("Overview");
            }}
          >
            <RotateCcw size={15} />
            Reset demo
          </button>
        </div>
        <p className="muted mt-2">
          Try a five-day trip for four. Sample changes disappear on refresh.
        </p>
        <div className="demoTabs">
          {["Overview", "Expenses", "Map", "Reports"].map((n) => (
            <button key={n} aria-pressed={tab === n} onClick={() => show(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      {tab === "Overview" && <Analytics trip={trip} />}
      {tab === "Expenses" && (
        <section className="panel">
          <h2>Add a sample expense</h2>
          <form
            className="my-5"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              try {
                const name = String(data.get("name")).trim();
                if (!name) throw Error("Enter an expense name.");
                const amount = parseAmount(String(data.get("amount")));
                const entry = {
                  id: trip.expenses.length,
                  name,
                  category: String(data.get("category")),
                  amount_paise: amount,
                  member_id: null,
                  spent_on: localDay(),
                };
                set({
                  ...trip,
                  spent_paise: trip.spent_paise + amount,
                  remaining_paise: trip.remaining_paise - amount,
                  unassigned_paise: trip.unassigned_paise + amount,
                  expenses: [entry, ...trip.expenses],
                });
                say(
                  "Added " +
                    money(amount) +
                    ". Check Overview for updated totals.",
                );
                e.currentTarget.reset();
              } catch (e) {
                say((e as Error).message);
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <label>
                Expense name
                <input name="name" required maxLength={80} placeholder="Taxi" />
              </label>
              <label>
                Category
                <select name="category">
                  {names.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Amount (₹)
                <input
                  name="amount"
                  required
                  inputMode="decimal"
                  maxLength={10}
                  placeholder="500"
                />
              </label>
            </div>
            <button>
              <Plus size={18} />
              Add expense
            </button>
          </form>
          <p role="status" className="accent mb-4">
            {notice}
          </p>
          {trip.expenses.map((e) => (
            <div
              className="flex justify-between py-3 gap-2 border-t border-[var(--line)]"
              key={e.id}
            >
              <div className="wrap-anywhere">
                {e.name}
                <small className="block muted">{e.category}</small>
              </div>
              <b>{money(e.amount_paise)}</b>
            </div>
          ))}
        </section>
      )}
      {tab === "Map" && (
        <div className="explorer">
          <h2 className="mb-4">Panaji, Goa</h2>
          <MapView end={destination} />
        </div>
      )}
      {tab === "Reports" && <Report trip={trip} />}
    </div>
  );
}
