import {
  useState,
  useImperativeHandle,
  useRef,
  type Ref,
  type FormEvent,
} from "react";
import { Pencil, Trash2, ReceiptText, Plus } from "lucide-react";
import { type Trip, money, parseAmount, request } from "../../api";
import { date } from "../../library";
import { categories, names, rupees, type DashboardProps } from "./categories";

type Expense = Trip["expenses"][number];

export function Expenses({
  trip,
  update,
  defaultDate,
  add,
}: DashboardProps & { defaultDate: string; add: Ref<() => void> }) {
  const [editing, setEditing] = useState<Expense>();
  const [removing, setRemoving] = useState<Expense>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const path = "/" + trip.id + "/expenses";
  function jump(item?: Expense) {
    if (!busy && item?.id !== editing?.id) {
      setEditing(item);
      setErrors({});
    }
    function focusForm() {
      form.current?.querySelector("input")?.focus({ preventScroll: true });
      form.current?.parentElement?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    }
    if (item?.id === editing?.id) focusForm();
    else requestAnimationFrame(focusForm);
  }
  useImperativeHandle(add, () => () => jump());
  function field(key: string) {
    return {
      "aria-invalid": !!errors[key],
      "aria-describedby": errors[key] ? "error-" + key : undefined,
    };
  }
  function feedback(key: string) {
    return (
      errors[key] && (
        <span className="block text-sm mt-1" id={"error-" + key} role="alert">
          {errors[key]}
        </span>
      )
    );
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget;
    const data = new FormData(element);
    const name = String(data.get("name")).trim();
    const spent_on = String(data.get("when"));
    const problems: Record<string, string> = {};
    if (!name) problems.name = "Enter an expense name.";
    let amount_paise = 0;
    try {
      amount_paise = parseAmount(String(data.get("amount")));
    } catch (e) {
      problems.amount = (e as Error).message;
    }
    if (!spent_on || spent_on < trip.start_date || spent_on > trip.end_date)
      problems.when = "Choose a date within the trip.";
    if (trip.members.length && !data.get("payer"))
      problems.payer = "Choose a payer or Unassigned.";
    setErrors(problems);
    const first = Object.keys(problems)[0];
    if (first) {
      (element.elements.namedItem(first) as HTMLElement)?.focus();
      return;
    }
    setBusy(true);
    try {
      const result = await request(
        editing ? path + "/" + editing.id : path,
        {
          name,
          amount_paise,
          category: data.get("category"),
          spent_on,
          member_id: Number(data.get("payer")) || null,
        },
        editing ? "PUT" : "POST",
      );
      update(
        result,
        money(amount_paise) + (editing ? " expense updated" : " expense saved"),
      );
      element.reset();
      setEditing(undefined);
    } catch (e) {
      setErrors({ save: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!removing || busy) return;
    setBusy(true);
    try {
      update(
        await request(path + "/" + removing.id, undefined, "DELETE"),
        "Expense deleted",
      );
      if (editing?.id === removing.id) {
        setEditing(undefined);
        setErrors({});
      }
      confirm.current?.close();
    } catch (e) {
      setDeleteError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ledger mt-5 grid gap-5 items-start">
      <section className="panel scroll-mt-4" id="expense">
        <h2 className="mb-5">{editing ? "Edit expense" : "Add expense"}</h2>
        <form key={editing?.id ?? "new"} ref={form} noValidate onSubmit={save}>
          <label>
            Expense name
            <input
              required
              name="name"
              defaultValue={editing?.name}
              placeholder="e.g. Train tickets"
              {...field("name")}
            />
            {feedback("name")}
          </label>
          <label>
            Amount (₹)
            <input
              name="amount"
              required
              inputMode="decimal"
              defaultValue={editing ? rupees(editing.amount_paise) : ""}
              placeholder="0.00"
              {...field("amount")}
            />
            {feedback("amount")}
          </label>
          <div className="expense-pair">
            <label>
              Category
              <select name="category" defaultValue={editing?.category}>
                {names.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Expense date
              <input
                type="date"
                name="when"
                min={trip.start_date}
                max={trip.end_date}
                required
                defaultValue={editing?.spent_on ?? defaultDate}
                {...field("when")}
              />
              {feedback("when")}
            </label>
          </div>
          {trip.members.length > 0 && (
            <label>
              Paid by
              <select
                name="payer"
                defaultValue={editing ? (editing.member_id ?? 0) : ""}
                required
                {...field("payer")}
              >
                <option value="" disabled>
                  Choose a member
                </option>
                {trip.members.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
                <option value="0">Unassigned</option>
              </select>
              {feedback("payer")}
            </label>
          )}
          {feedback("save")}
          <div className="flex gap-4">
            {editing && (
              <button
                type="button"
                className="plain"
                disabled={busy}
                onClick={() => jump()}
              >
                Cancel
              </button>
            )}
            <button disabled={busy} className="flex-1">
              {!editing && <Plus size={18} />}
              {busy ? "Saving…" : editing ? "Save changes" : "Save expense"}
            </button>
          </div>
        </form>
      </section>
      <section className="panel">
        <h2 className="flex gap-2 items-center">
          Expenses <span className="count">{trip.expenses.length}</span>
        </h2>
        {!trip.expenses.length ? (
          <div className="empty mt-5 flex-col py-10">
            <ReceiptText className="accent" size={30} />
            <strong className="text-base text-(--ink)">No expenses yet</strong>
            <p>Add your first expense to see it here.</p>
          </div>
        ) : (
          <ul className="mt-3">
            {[...trip.expenses].reverse().map((item) => {
              const { Icon, tone } =
                categories[item.category as keyof typeof categories];
              const payer = trip.members.find((m) => m.id === item.member_id);
              return (
                <li key={item.id} className="expense-row">
                  <span className={"avatar " + tone}>
                    <Icon size={20} />
                  </span>
                  <div>
                    <strong>{item.name}</strong>
                    <p className="muted text-sm">{item.category}</p>
                  </div>
                  <strong className="text-right">
                    {money(item.amount_paise)}
                  </strong>
                  <p className="col-start-2 muted text-sm">
                    {[
                      item.spent_on ? date(item.spent_on) : null,
                      payer?.name ??
                        (trip.members.length ? "Unassigned" : null),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="flex justify-end">
                    <button
                      className="plain"
                      disabled={busy}
                      aria-label={"Edit " + item.name}
                      onClick={() => jump(item)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="plain"
                      disabled={busy}
                      aria-label={"Delete " + item.name}
                      onClick={() => {
                        setRemoving(item);
                        setDeleteError("");
                        confirm.current?.showModal();
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <dialog
          ref={confirm}
          className="sheet"
          aria-labelledby="delete-title"
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <h2 id="delete-title">Delete expense?</h2>
          <p className="my-5 wrap-anywhere">
            Remove {removing?.name} ({money(removing?.amount_paise ?? 0)}) from
            this trip? This cannot be undone.
          </p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <div className="flex justify-end gap-5">
            <button
              className="plain"
              disabled={busy}
              onClick={() => confirm.current?.close()}
            >
              Cancel
            </button>
            <button
              className="compact bg-[#af3924]"
              disabled={busy}
              onClick={remove}
            >
              Delete expense
            </button>
          </div>
        </dialog>
      </section>
    </div>
  );
}
