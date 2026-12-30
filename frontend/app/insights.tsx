"use client";
import { useState } from "react";
import { Lightbulb, Printer, Sheet, MessageCircle } from "lucide-react";
import { money, type Trip } from "./api";
import { date } from "./library";
import { names } from "./trips/[id]/categories";
import "./insights.css";
const colors = ["#108577", "#e9a34c", "#6684ce", "#c36b84"];
function breakdown(t: Trip) {
  return names.map((name, i) => ({
    name,
    color: colors[i],
    spent: t.expenses.reduce(
      (s, e) => s + (e.category === name ? e.amount_paise : 0),
      0,
    ),
    limit: t.allocations[name],
  }));
}
export function localDay(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function Totals({ trip: t }: { trip: Trip }) {
  return (
    <div className="totals">
      {(
        [
          ["Total budget", t.budget_paise],
          ["Spent", t.spent_paise],
          [
            t.remaining_paise < 0 ? "Over budget" : "Remaining",
            Math.abs(t.remaining_paise),
          ],
        ] as const
      ).map(([title, value]) => (
        <div key={title}>
          <small>{title}</small>
          <b className={title === "Over budget" ? "danger" : ""}>
            {money(value)}
          </b>
        </div>
      ))}
    </div>
  );
}
export function Analytics({ trip: t }: { trip: Trip }) {
  const [category, filter] = useState("");
  const today = localDay();
  const days = Math.max(
    0,
    1 +
      (Date.parse(t.end_date) -
        Date.parse(today < t.start_date ? t.start_date : today)) /
        86400000,
  );
  const people = t.planned_members || t.members.length;
  const groups = breakdown(t);
  let edge = 0;
  const stops = groups
    .map((g) => {
      const left = edge;
      edge += (100 * g.spent) / (t.spent_paise || 1);
      return g.color + " " + left + "% " + edge + "%";
    })
    .join(",");
  const daily = new Map<string, number>();
  for (const e of t.expenses) {
    if (category && e.category !== category) continue;
    const day = e.spent_on || "Undated";
    daily.set(day, (daily.get(day) || 0) + e.amount_paise);
  }
  const rows = [...daily].sort(([a], [b]) => a.localeCompare(b));
  const max = rows.reduce((s, [, n]) => Math.max(n, s), 1);
  const selected = groups.find((g) => g.name === category);
  return (
    <div className="insights">
      <section className="panel">
        <h2>{t.name}</h2>
        <p className="text-sm muted mt-2">
          {date(t.start_date)} – {date(t.end_date)}
        </p>
        <Totals trip={t} />
        <div className="advice">
          <Lightbulb size={20} />
          <div>
            {t.remaining_paise < 0 ? (
              <b>Spending exceeds the budget by {money(-t.remaining_paise)}.</b>
            ) : !days ? (
              <b>Trip finished with {money(t.remaining_paise)} left.</b>
            ) : (
              <b>
                {money(Math.floor(t.remaining_paise / days))} per day available
                for the group · {days} {days === 1 ? "day" : "days"}{" "}
                {today < t.start_date ? "planned" : "left including today"}
              </b>
            )}
            {people > 0 && (
              <p>
                Average spend per person is{" "}
                {money(Math.round(t.spent_paise / people))} across {people}{" "}
                {t.planned_members ? "planned travellers" : "members"}.
              </p>
            )}
            {groups.map((g) =>
              g.limit !== undefined && g.spent > g.limit ? (
                <p className="danger" key={g.name}>
                  {g.name} is {money(g.spent - g.limit)} over its allocation.
                </p>
              ) : null,
            )}
          </div>
        </div>
      </section>
      <div className="chartPair">
        <section className="panel">
          <h2>Spending by category</h2>
          <p className="muted text-sm mt-2">
            Select a category to filter the daily chart.
          </p>
          <div
            className="ring"
            style={{
              background: t.spent_paise
                ? "conic-gradient(" + stops + ")"
                : "var(--line)",
            }}
          >
            <div>
              <b>{Math.round((100 * t.spent_paise) / t.budget_paise)}%</b>
              <small>of budget</small>
            </div>
          </div>
          {groups.map((g) => (
            <button
              key={g.name}
              className="legend"
              aria-pressed={category === g.name}
              onClick={() => filter(category === g.name ? "" : g.name)}
            >
              <i style={{ background: g.color }} />
              {g.name}
              <span className="ml-auto">{money(g.spent)}</span>
            </button>
          ))}
        </section>
        <section className="panel">
          <h2>Daily spending</h2>
          <p className="muted text-sm mt-2">
            {category || "All categories"} ·{" "}
            {money(selected?.spent ?? t.spent_paise)}
          </p>
          {category && (
            <button className="plain" onClick={() => filter("")}>
              Show all categories
            </button>
          )}
          <div className="bars">
            {rows.map(([day, value]) => (
              <div key={day}>
                <div className="flex justify-between gap-2 text-sm">
                  <span>{day === "Undated" ? day : date(day)}</span>
                  <b>{money(value)}</b>
                </div>
                <div className="track mt-2">
                  <div
                    style={{
                      width: (value / max) * 100 + "%",
                      background: selected?.color,
                    }}
                  />
                </div>
              </div>
            ))}
            {!rows.length && (
              <div className="empty">No expenses for this selection.</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
async function excel(t: Trip) {
  const { default: write } = await import("write-excel-file/browser");
  const head = (...cells: string[]) =>
    cells.map((value) => ({
      value,
      fontWeight: "bold" as const,
      backgroundColor: "#10594F",
      color: "#FFFFFF",
    }));
  const cash = (paise: number) => ({ value: paise / 100, format: "#,##0.00" });
  const columns = [{ width: 24 }, { width: 34 }, { width: 22 }, { width: 22 }];
  await write([
    {
      sheet: "Trip",
      columns,
      data: [
        head("ManaTrip Budget", t.name),
        ["Start", t.start_date],
        ["End", t.end_date],
        ["Budget (INR)", cash(t.budget_paise)],
        ["Spent (INR)", cash(t.spent_paise)],
        ["Remaining (INR)", cash(t.remaining_paise)],
        ["Group fund given", cash(t.members_given_paise)],
        [],
        head("Category", "Spent (INR)", "Allocated (INR)"),
        ...breakdown(t).map((g) => [
          g.name,
          cash(g.spent),
          g.limit === undefined ? null : cash(g.limit),
        ]),
      ],
    },
    {
      sheet: "Expenses",
      columns,
      data: [
        head("Date", "Expense", "Category", "Amount (INR)"),
        ...t.expenses.map((e) => [
          e.spent_on || "Undated",
          e.name,
          e.category,
          cash(e.amount_paise),
        ]),
      ],
    },
    {
      sheet: "Group",
      columns,
      data: [
        head("Member", "Given (INR)", "Spent (INR)"),
        ...t.members.map((m, i) => [
          "Member " + (i + 1),
          cash(m.given_paise),
          cash(m.spent_paise),
        ]),
        ["Unassigned", null, cash(t.unassigned_paise)],
      ],
    },
  ]).toFile("ManaTrip-" + t.start_date + ".xlsx");
}
export function Report({ trip: t }: { trip: Trip }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const message = [
    "ManaTrip · " + t.name,
    date(t.start_date) + " – " + date(t.end_date),
    "Budget " + money(t.budget_paise),
    "Spent " + money(t.spent_paise),
    (t.remaining_paise < 0 ? "Over budget " : "Remaining ") +
      money(Math.abs(t.remaining_paise)),
  ].join("\n");
  return (
    <div className="report">
      <section className="panel noPrint">
        <h2>Export trip report</h2>
        <p className="muted text-sm my-3">
          Includes expense descriptions and anonymous member totals. Check
          descriptions for private details before sharing.
        </p>
        <div className="flex gap-3 flex-wrap">
          <button onClick={() => window.print()}>
            <Printer size={17} />
            Print / Save PDF
          </button>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(false);
              try {
                await excel(t);
              } catch {
                setError(true);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Sheet size={17} />
            {busy ? "Preparing…" : "Download Excel"}
          </button>
        </div>
        {error && (
          <p role="alert">
            Could not create the workbook. Try again or print the report.
          </p>
        )}
        <details className="mt-5">
          <summary className="accent cursor-pointer font-semibold">
            Preview WhatsApp summary
          </summary>
          <p className="whitespace-pre-line my-4 text-sm">{message}</p>
          <a
            href={"https://wa.me/?text=" + encodeURIComponent(message)}
            target="_blank"
            rel="noreferrer"
            className="action"
          >
            <MessageCircle size={18} />
            Open WhatsApp
          </a>
        </details>
      </section>
      <article className="panel">
        <div className="eyebrow accent">ManaTrip · Trip report</div>
        <h2>{t.name}</h2>
        <p className="muted mt-2 text-sm">
          {date(t.start_date)} – {date(t.end_date)}
        </p>
        <Totals trip={t} />
        <h3>Category breakdown</h3>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Allocated</th>
              <th>Spent</th>
            </tr>
          </thead>
          <tbody>
            {breakdown(t).map((g) => (
              <tr key={g.name}>
                <td>{g.name}</td>
                <td>{g.limit === undefined ? "—" : money(g.limit)}</td>
                <td>{money(g.spent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Group contributions · {money(t.members_given_paise)}</h3>
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Given</th>
              <th>Spent</th>
            </tr>
          </thead>
          <tbody>
            {t.members.map((m, i) => (
              <tr key={m.id}>
                <td>Member {i + 1}</td>
                <td>{money(m.given_paise)}</td>
                <td>{money(m.spent_paise)}</td>
              </tr>
            ))}
            <tr>
              <td>Unassigned</td>
              <td>—</td>
              <td>{money(t.unassigned_paise)}</td>
            </tr>
          </tbody>
        </table>
        <h3>Expenses · {t.expenses.length}</h3>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Expense</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {t.expenses.map((e) => (
              <tr key={e.id}>
                <td>{e.spent_on ? date(e.spent_on) : "Undated"}</td>
                <td>
                  {e.name}
                  <small className="muted block">{e.category}</small>
                </td>
                <td>{money(e.amount_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </div>
  );
}
