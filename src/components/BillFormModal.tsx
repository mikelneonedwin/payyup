import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Button, Field, Input, Select } from './ui'
import { AmountInput } from './AmountInput'
import { formatAmountInput, parseAmountInput } from '../lib/format'
import type { BillItem, BillKind, DebtStatus } from '../types'

type FormState = {
  name: string
  amount: string
  kind: BillKind
  debtStatus: DebtStatus
  note: string
  included: boolean
}

function toForm(bill?: BillItem | null): FormState {
  if (!bill) {
    return { name: '', amount: '', kind: 'one-off', debtStatus: 'active', note: '', included: true }
  }
  return {
    name: bill.name,
    amount: bill.amount ? formatAmountInput(String(bill.amount)) : '',
    kind: bill.kind,
    debtStatus: bill.debtStatus ?? 'active',
    note: bill.note ?? '',
    included: bill.included,
  }
}

export function BillFormModal({
  bill,
  currencySymbol,
  onClose,
  onSave,
}: {
  bill?: BillItem | null
  currencySymbol: string
  onClose: () => void
  onSave: (payload: Omit<BillItem, 'id' | 'createdAt'>) => void
}) {
  const [form, setForm] = useState<FormState>(() => toForm(bill))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return
    const amount = parseAmountInput(form.amount)
    onSave({
      name,
      amount,
      kind: form.kind,
      debtStatus: form.kind === 'debt' ? form.debtStatus : undefined,
      note: form.note.trim() || undefined,
      included: form.kind === 'debt' && form.debtStatus === 'deferred' ? false : form.included,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-sm font-medium">{bill ? 'Edit item' : 'Add item'}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Bills, one-off expenses, and debts all live here.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4 px-5 py-5">
          <Field label="Name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Square One workspace" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount" hint={`In ${currencySymbol}`}>
              <AmountInput value={form.amount} onValueChange={(amount) => setForm({ ...form, amount })} placeholder="0" />
            </Field>
            <Field label="Type">
              <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as BillKind })}>
                <option value="one-off">One-off</option>
                <option value="recurring">Recurring</option>
                <option value="debt">Debt / loan</option>
              </Select>
            </Field>
          </div>
          {form.kind === 'debt' && (
            <Field label="Debt status" hint="Deferred debts stay out of your allocation plan.">
              <Select value={form.debtStatus} onChange={(e) => setForm({ ...form, debtStatus: e.target.value as DebtStatus })}>
                <option value="active">Active, I want to clear it</option>
                <option value="deferred">Deferred, not pressured now</option>
              </Select>
            </Field>
          )}
          <Field label="Note" hint="Optional">
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Before salary loan" />
          </Field>
          {!(form.kind === 'debt' && form.debtStatus === 'deferred') && (
            <label className="flex items-center gap-3 text-sm text-[var(--text-muted)]">
              <input
                type="checkbox"
                checked={form.included}
                onChange={(e) => setForm({ ...form, included: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--border-input)] accent-[var(--accent)]"
              />
              Include in current allocation plan
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit">{bill ? 'Save changes' : 'Add item'}</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
