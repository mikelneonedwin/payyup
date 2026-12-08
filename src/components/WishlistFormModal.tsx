import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Button, Field, Input, Select } from './ui'
import { AmountInput } from './AmountInput'
import { formatAmountInput, parseAmountInput } from '../lib/format'
import type { CurrencyCode, WishlistItem, WishlistPriceType } from '../types'

type FormState = {
  name: string
  priceType: WishlistPriceType
  amount: string
  amountMax: string
  currency: CurrencyCode
  estimateMinNgn: string
  estimateMaxNgn: string
  note: string
  included: boolean
}

function toForm(item?: WishlistItem | null): FormState {
  if (!item) {
    return {
      name: '',
      priceType: 'fixed',
      amount: '',
      amountMax: '',
      currency: 'NGN',
      estimateMinNgn: '',
      estimateMaxNgn: '',
      note: '',
      included: false,
    }
  }
  return {
    name: item.name,
    priceType: item.priceType,
    amount: item.amount ? formatAmountInput(String(item.amount)) : '',
    amountMax: item.amountMax ? formatAmountInput(String(item.amountMax)) : '',
    currency: item.currency,
    estimateMinNgn: item.estimateMinNgn != null ? formatAmountInput(String(item.estimateMinNgn)) : '',
    estimateMaxNgn: item.estimateMaxNgn != null ? formatAmountInput(String(item.estimateMaxNgn)) : '',
    note: item.note ?? '',
    included: item.included,
  }
}

export function WishlistFormModal({
  item,
  onClose,
  onSave,
}: {
  item?: WishlistItem | null
  onClose: () => void
  onSave: (payload: Omit<WishlistItem, 'id' | 'createdAt'>) => void
}) {
  const [form, setForm] = useState<FormState>(() => toForm(item))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return
    const amount = parseAmountInput(form.amount)
    const amountMax = form.priceType === 'range' ? Math.max(amount, parseAmountInput(form.amountMax) || amount) : undefined
    const isForeign = form.currency !== 'NGN'
    onSave({
      name,
      priceType: form.priceType,
      amount,
      amountMax,
      currency: form.currency,
      estimateMinNgn: isForeign && form.estimateMinNgn ? parseAmountInput(form.estimateMinNgn) : undefined,
      estimateMaxNgn: isForeign && form.estimateMaxNgn ? parseAmountInput(form.estimateMaxNgn) : undefined,
      note: form.note.trim() || undefined,
      acquired: item?.acquired ?? false,
      included: item?.acquired ? false : form.included,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-sm font-medium">{item ? 'Edit wish' : 'Add wish'}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">Fixed price or a range, in naira or another currency.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4 px-5 py-5">
          <Field label="Name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. AI subscription" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price type">
              <Select value={form.priceType} onChange={(e) => setForm({ ...form, priceType: e.target.value as WishlistPriceType })}>
                <option value="fixed">Fixed price</option>
                <option value="range">Price range</option>
              </Select>
            </Field>
            <Field label="Currency">
              <Select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}>
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={form.priceType === 'range' ? 'Min price' : 'Price'}>
              <AmountInput value={form.amount} onValueChange={(amount) => setForm({ ...form, amount })} placeholder="0" />
            </Field>
            {form.priceType === 'range' && (
              <Field label="Max price">
                <AmountInput value={form.amountMax} onValueChange={(amountMax) => setForm({ ...form, amountMax })} placeholder="0" />
              </Field>
            )}
          </div>
          {form.currency !== 'NGN' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estimate min (₦)" hint="Optional naira estimate">
                <AmountInput value={form.estimateMinNgn} onValueChange={(estimateMinNgn) => setForm({ ...form, estimateMinNgn })} placeholder="15,000" />
              </Field>
              <Field label="Estimate max (₦)" hint="Optional naira estimate">
                <AmountInput value={form.estimateMaxNgn} onValueChange={(estimateMaxNgn) => setForm({ ...form, estimateMaxNgn })} placeholder="20,000" />
              </Field>
            </div>
          )}
          <Field label="Note" hint="Optional">
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. $10 plan" />
          </Field>
          {!item?.acquired && (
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
            <Button type="submit">{item ? 'Save changes' : 'Add wish'}</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
