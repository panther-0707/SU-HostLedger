"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { EXPENSE_CATEGORIES } from "@/lib/mtd/mtd";
import { addExpense, removeExpense, type ExpenseFormState } from "./actions";

export function ExpenseForm({ properties, defaultDate }: { properties: { id: string; name: string }[]; defaultDate: string }) {
  const [state, action, pending] = useActionState<ExpenseFormState, FormData>(addExpense, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
      {state.error && (
        <div className="sm:col-span-2 lg:col-span-6">
          <FormMessage tone="error">{state.error}</FormMessage>
        </div>
      )}
      <Field label="Date" htmlFor="exp-date">
        <Input id="exp-date" name="date" type="date" defaultValue={defaultDate} required />
      </Field>
      <Field label="Category" htmlFor="exp-cat">
        <Select id="exp-cat" name="category" defaultValue="cleaning">
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="What for" htmlFor="exp-desc" className="lg:col-span-2">
        <Input id="exp-desc" name="description" placeholder="e.g. Changeover clean, 3 stays" />
      </Field>
      <Field label="Amount (£)" htmlFor="exp-amount">
        <Input id="exp-amount" name="amount" inputMode="decimal" required placeholder="45.00" />
      </Field>
      <Field label="Property" htmlFor="exp-prop">
        <Select id="exp-prop" name="propertyId" defaultValue="">
          <option value="">All / shared</option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="sm:col-span-2 lg:col-span-6">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}

export function DeleteExpense({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="text-[0.8125rem] font-semibold text-postbox hover:underline disabled:opacity-50"
      disabled={pending}
      onClick={() => start(() => removeExpense(id))}
    >
      {pending ? "Removing…" : "Remove"}
    </button>
  );
}
