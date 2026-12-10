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
  parentId: string
}

function getDefaultIncluded(parentId: string, groups: WishlistItem[]) {
  const parentGroup = groups.find((group) => group.id === parentId && group.isGroup)
  return parentGroup?.included ?? Boolean(parentId)
}

function toForm({ item, parentId, groups }: { item?: WishlistItem | null; parentId?: string; groups: WishlistItem[] }): FormState {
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
      included: getDefaultIncluded(parentId ?? '', groups),
      parentId: parentId ?? '',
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
    parentId: item.parentId ?? '',
  }
}

export function WishlistFormModal({
  item,
  parentId,
  groups = [],
  onClose,
  onSave,
}: {
  item?: WishlistItem | null
  parentId?: string
  groups?: WishlistItem[]
  onClose: () => void
  onSave: (payload: Omit<WishlistItem, 'id' | 'createdAt'>) => void
}) {
  const [form, setForm] = useState<FormState>(() => toForm({ item, parentId, groups }))
  const isGroup = Boolean(item?.isGroup)
  const availableGroups = groups.filter((g) => g.isGroup && g.id !== item?.id)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return
    const amount = isGroup ? 0 : parseAmountInput(form.amount)
    const amountMax = !isGroup && form.priceType === 'range' ? Math.max(amount, parseAmountInput(form.amountMax) || amount) : undefined
    const isForeign = form.currency !== 'NGN'
    onSave({
      name,
      priceType: isGroup ? 'fixed' : form.priceType,
      amount,
      amountMax,
      currency: form.currency,
      estimateMinNgn: !isGroup && isForeign && form.estimateMinNgn ? parseAmountInput(form.estimateMinNgn) : undefined,
      estimateMaxNgn: !isGroup && isForeign && form.estimateMaxNgn ? parseAmountInput(form.estimateMaxNgn) : undefined,
      note: form.note.trim() || undefined,
      acquired: item?.acquired ?? false,
      included: item?.acquired ? false : form.included,
      parentId: item ? item.parentId : (form.parentId || undefined),
      isGroup: item?.isGroup,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-sm font-medium">{item ? (isGroup ? 'Edit group' : 'Edit wish') : 'Add wish'}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {isGroup ? 'Update the name for this wishlist group.' : 'Fixed price or a range, in naira or another currency.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4 px-5 py-5">
          <Field label="Name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={isGroup ? 'e.g. Gadgets' : 'e.g. AI subscription'} required />
          </Field>
          {!isGroup && (
            <>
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
            </>
          )}
          {!item && !parentId && !isGroup && availableGroups.length > 0 && (
            <Field label="Group label" hint="Optional">
              <Select
                value={form.parentId}
                onChange={(e) => {
                  const nextParentId = e.target.value
                  setForm({ ...form, parentId: nextParentId, included: getDefaultIncluded(nextParentId, groups) })
                }}
              >
                <option value="">None (top-level)</option>
                {availableGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </Field>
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
