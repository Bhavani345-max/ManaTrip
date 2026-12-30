"use client";
import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Group, Unlock } from "../../group";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Plus, CheckCircle2 } from "lucide-react";
import { type Trip, request, money } from "../../api";
import { date, remember } from "../../library";

import { Budgets } from "./budgets";
import { Expenses } from "./expenses";
import "./dashboard.css";

export default function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const [trip, setTrip] = useState<Trip>();
  const [failure, setFailure] = useState("");
  const add = useRef<() => void>(null);
  const [notice, setNotice] = useState("");
  function update(result: Trip) {
    setTrip(result);
    setFailure("");
    remember(result);
  }
  useEffect(() => {
    let current = true;
    setTrip(undefined);
    setFailure("");
    request("/" + encodeURIComponent(id))
      .then((result) => {
        if (current) {
          setTrip(result);
          remember(result);
        }
      })
      .catch((e) => {
        if (current) setFailure(e.message);
      });
    return () => {
      current = false;
    };
  }, [id]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  function saved(result: Trip, message: string) {
    update(result);
    setNotice(message);
  }
  if (failure.includes("private")) return <Unlock id={id} onOpen={update} />;
  if (failure)
    return (
      <section className="panel">
        <p role="alert">{failure}</p>
        <Link className="underline" href="/trips">
          Back to my trips
        </Link>
      </section>
    );
  if (!trip) return <p role="status">Loading trip…</p>;
  const over = trip.remaining_paise < 0;
  const percent = (100 * trip.spent_paise) / trip.budget_paise;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const defaultDate =
    today < trip.start_date
      ? trip.start_date
      : today > trip.end_date
        ? trip.end_date
        : today;
  return (
    <div className="dashboard" key={id}>
      <div className="flex items-center justify-between mb-4">
        <Link href="/trips" className="action">
          <ArrowLeft size={17} /> My trips
        </Link>

        <Link className="action" href={"/analytics?trip=" + id}>
          View analytics
        </Link>
      </div>
      <section className="summary">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="wrap-anywhere">{trip.name}</h1>
            <p className="mt-3 flex gap-2 items-center text-sm text-teal-50">
              <CalendarDays size={16} />
              {date(trip.start_date)} – {date(trip.end_date)}
            </p>
          </div>
          <button className="jump" onClick={() => add.current?.()}>
            <Plus size={19} />
            Add expense
          </button>
        </div>
        <dl aria-live="polite" className={over ? "over" : ""}>
          {[
            ["Total budget", trip.budget_paise],
            ["Spent", trip.spent_paise],
            [
              over ? "Over budget" : "Remaining",
              Math.abs(trip.remaining_paise),
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{money(Number(value))}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-3 items-center text-sm font-semibold">
          <div className="flex-1 min-w-16 rounded-full h-2 bg-white/20 overflow-hidden">
            <div
              className={
                "h-full transition-all " +
                (over ? "bg-orange-300" : "bg-teal-300")
              }
              style={{ width: Math.min(100, percent) + "%" }}
            />
          </div>
          {over ? (
            <span className="text-orange-200">
              {money(-trip.remaining_paise)} over budget
            </span>
          ) : trip.remaining_paise === 0 ? (
            "At budget"
          ) : (
            Math.floor(percent * 10) / 10 + "% used"
          )}
        </div>
      </section>
      <div className="flex gap-4 justify-end mt-3">
        <Link className="action" href={"/reports?trip=" + id}>
          Reports & sharing
        </Link>
      </div>
      <Budgets trip={trip} update={saved} />
      <Group trip={trip} defaultDate={defaultDate} update={saved} />
      <Expenses
        trip={trip}
        defaultDate={defaultDate}
        update={saved}
        add={add}
      />
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {notice}
        </div>
      )}
    </div>
  );
}
