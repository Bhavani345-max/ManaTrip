"use client";
import { Library, useTrips } from "./library";
import Link from "next/link";
import {
  ArrowRight,
  Wallet,
  Receipt,
  Compass,
  Map,
  ChartNoAxesCombined,
  FileText,
} from "lucide-react";
import { money } from "./api";
export default function Overview() {
  const history = useTrips();
  const { trips, ready } = history;
  if (!ready) return <p role="status">Loading dashboard?</p>;
  const budget = trips.reduce((s, t) => s + t.budget_paise, 0);
  const spent = trips.reduce((s, t) => s + t.spent_paise, 0);
  return (
    <div className="overview">
      <div className="scenic">
        <div className="eyebrow">
          <Compass size={16} />
          Travel dashboard
        </div>
        <h1>{trips.length ? "Welcome back" : "Where to next?"}</h1>
        <p>
          {trips.length
            ? "Pick up your latest trip or plan another getaway."
            : "Start with a destination and a budget."}
        </p>
        <Link
          className="lightLink"
          href={trips.length ? "/trips/" + trips[0].id : "/new"}
        >
          {trips.length ? "Continue latest trip" : "Plan your first trip"}
          <ArrowRight size={17} />
        </Link>
      </div>
      <div className="stats">
        {(
          [
            ["Saved trips", trips.length, Map],
            ["Total budget", money(budget), Wallet],
            ["Total spent", money(spent), Receipt],
          ] as const
        ).map(([name, n, Icon]) => (
          <div className="panel" key={name}>
            <span>
              <Icon size={21} />
            </span>
            <div>
              <small>{name}</small>
              <strong>{n}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="muted text-xs mt-2">
        Based on the last viewed balances in this browser.
      </div>
      <Library limit={3} history={history} />
      <h2 className="mt-8 mb-4">Quick actions</h2>
      <div className="shortcuts">
        {(
          [
            ["/explore", "Explore", "Find routes and sights", Compass],
            [
              "/analytics",
              "Analytics",
              "Review your spending",
              ChartNoAxesCombined,
            ],
            ["/reports", "Reports", "Export or share a summary", FileText],
          ] as const
        ).map(([href, title, description, Icon]) => (
          <Link href={href} className="panel" key={href}>
            <Icon size={21} className="accent" />
            <div>
              <b>{title}</b>
              <small>{description}</small>
            </div>
            <ArrowRight className="ml-auto" size={16} />
          </Link>
        ))}
      </div>
    </div>
  );
}
