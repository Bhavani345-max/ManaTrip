import { useState, useRef, type FormEvent } from "react";
import { ChartPie, Pencil, X } from "lucide-react";
import { money, parseAmount, request } from "../../api";
import { categories, names, rupees, type DashboardProps } from "./categories";

export function Budgets({ trip, update }: DashboardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const configured = Object.keys(trip.allocations).length > 0;
  const allocated = names.reduce(
    (sum, c) => sum + (trip.allocations[c] ?? 0),
    0,
  );
  const allocations: Record<string, number> = {};
  const errors: Record<string, string> = {};
  for (const name of names) {
    if (!draft[name]?.trim()) continue;
    try {
      allocations[name] = parseAmount(draft[name]);
    } catch (e) {
      errors[name] = (e as Error).message;
    }
  }
  const total = Object.values(allocations).reduce((sum, n) => sum + n, 0);
  const available = trip.budget_paise - total;
  const invalid = available < 0 || Object.keys(errors).length > 0;
  function open() {
    setDraft(
      Object.fromEntries(
        names.map((name) => {
          const amount = trip.allocations[name];
          return [name, amount ? rupees(amount) : ""];
        }),
      ),
    );
    setError("");
    dialog.current?.showModal();
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (invalid || busy) return;
    setBusy(true);
    setError("");
    try {
      update(
        await request("/" + trip.id + "/allocations", { allocations }, "PUT"),
        total ? "Category budgets saved" : "Category budgets cleared",
      );
      dialog.current?.close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel mt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <div>
          <h2 className="flex gap-2 items-center">
            <ChartPie size={21} className="accent" />
            Category budgets
          </h2>
          {configured && (
            <p className="muted text-sm mt-1">
              {money(allocated)} allocated ·{" "}
              {money(trip.budget_paise - allocated)} available to allocate
            </p>
          )}
        </div>
        <button className="plain" onClick={open}>
          <Pencil size={16} />
          {configured ? "Edit budgets" : "Set category budgets"}
        </button>
      </div>
      {(configured || trip.expenses.length > 0) && (
        <div className="plans">
          {names.map((name) => {
            const { Icon, tone } = categories[name];
            const spent = trip.expenses.reduce(
              (sum, e) => sum + (e.category === name ? e.amount_paise : 0),
              0,
            );
            const limit = trip.allocations[name];
            if (!configured && !spent) return null;
            const left = (limit ?? 0) - spent;
            return (
              <div key={name} className="plan">
                <div className="flex items-center gap-2 font-semibold">
                  <span className={"avatar " + tone}>
                    <Icon size={17} />
                  </span>
                  {name}
                </div>
                <p>
                  <strong>{money(spent)}</strong>
                  <span className="muted">
                    {limit ? " / " + money(limit) : " spent"}
                  </span>
                </p>
                {limit ? (
                  <>
                    <div className="track" aria-hidden>
                      <div
                        style={{
                          width: Math.min(100, (spent / limit) * 100) + "%",
                          background: left < 0 ? "var(--danger)" : undefined,
                        }}
                      />
                    </div>
                    <strong className={left < 0 ? "danger" : "accent"}>
                      {left === 0
                        ? "At budget"
                        : money(Math.abs(left)) +
                          (left < 0 ? " over" : " left")}
                    </strong>
                  </>
                ) : (
                  configured && <span className="muted">No budget set</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <dialog
        className="sheet"
        ref={dialog}
        aria-labelledby="budget-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={save}>
          <div className="flex items-center justify-between">
            <h2 id="budget-title">Category budgets</h2>
            <button
              type="button"
              className="theme"
              aria-label="Close"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <p className="muted text-sm">
            Enter amounts in rupees. Leave a field blank to remove its budget
            and keep the expenses.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {names.map((name) => (
              <div key={name}>
                <label>
                  {name} (₹)
                  <input
                    inputMode="decimal"
                    disabled={busy}
                    placeholder="Optional"
                    value={draft[name] ?? ""}
                    onChange={(e) =>
                      setDraft({ ...draft, [name]: e.target.value })
                    }
                    aria-invalid={!!errors[name]}
                    aria-describedby={errors[name] ? name : undefined}
                  />
                </label>
                {errors[name] && (
                  <p className="text-sm" role="alert" id={name}>
                    {errors[name]}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="money-summary" aria-live="polite">
            <div>
              Allocated<strong>{money(total)}</strong>
            </div>
            <div>
              Available to allocate
              <strong>{money(Math.max(0, available))}</strong>
            </div>
          </div>
          {available < 0 && (
            <p role="alert">
              Reduce allocations by {money(-available)} to fit the trip budget.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex gap-4">
            <button
              type="button"
              className="plain"
              disabled={busy}
              onClick={() => setDraft({})}
            >
              Clear all
            </button>
            <button className="flex-1" disabled={invalid || busy}>
              {busy ? "Saving…" : "Save budgets"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
