import { useState, type FormEvent } from 'react'
import { CheckCircle2, Circle, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageHeader, Select } from '../components/ui'
import { AmountInput } from '../components/AmountInput'
import { formatAmountInput, formatMoney, parseAmountInput } from '../lib/format'
import { wishlistEstimateNgn } from '../lib/calc'
import { useFinance } from '../store/finance'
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
}

const emptyForm: FormState = {
  name: '',
  priceType: 'fixed',
  amount: '',
  amountMax: '',
  currency: 'NGN',
  estimateMinNgn: '',
  estimateMaxNgn: '',
  note: '',
}

function toForm(item: WishlistItem): FormState {
  return {
    name: item.name,
    priceType: item.priceType,
    amount: item.amount ? formatAmountInput(String(item.amount)) : '',
    amountMax: item.amountMax ? formatAmountInput(String(item.amountMax)) : '',
    currency: item.currency,
    estimateMinNgn: item.estimateMinNgn != null ? formatAmountInput(String(item.estimateMinNgn)) : '',
    estimateMaxNgn: item.estimateMaxNgn != null ? formatAmountInput(String(item.estimateMaxNgn)) : '',
    note: item.note ?? '',
  }
}

export function WishlistPage() {
  const { settings, wishlist, addWishlistItem, updateWishlistItem, removeWishlistItem } = useFinance()
  const sym = settings.currencySymbol || '₦'
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<WishlistItem | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)

  const openAdd = () => { setEditing(null); setForm(emptyForm); setOpen(true) }
  const openEdit = (item: WishlistItem) => { setEditing(item); setForm(toForm(item)); setOpen(true) }
  const close = () => { setOpen(false); setEditing(null) }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return
    const amount = parseAmountInput(form.amount)
    const amountMax = form.priceType === 'range' ? Math.max(amount, parseAmountInput(form.amountMax) || amount) : undefined
    const isForeign = form.currency !== 'NGN'
    const payload = {
      name,
      priceType: form.priceType,
      amount,
      amountMax,
      currency: form.currency,
      estimateMinNgn: isForeign && form.estimateMinNgn ? parseAmountInput(form.estimateMinNgn) : undefined,
      estimateMaxNgn: isForeign && form.estimateMaxNgn ? parseAmountInput(form.estimateMaxNgn) : undefined,
      note: form.note.trim() || undefined,
      acquired: editing?.acquired ?? false,
      included: editing?.included ?? false,
    }
    if (editing) updateWishlistItem(editing.id, payload)
    else addWishlistItem(payload)
    close()
  }

  const active = wishlist.filter((w) => !w.acquired)
  const acquired = wishlist.filter((w) => w.acquired)

  return (
    <div>
      <PageHeader
        eyebrow="Wants"
        title="Wishlist"
        description="Track things you want to buy. Use a fixed price or a naira range when the final cost is uncertain."
        action={<Button onClick={openAdd}><Plus className="h-4 w-4" /> Add wish</Button>}
      />

      <div className="space-y-6">
        <Card>
          <CardHeader title="Wishlist" description="Items you are considering or planning for." />
          {active.length === 0 ? (
            <Empty title="No wishlist items" description="Add something you want to buy or subscribe to." />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {active.map((item) => <WishlistRow key={item.id} item={item} sym={sym} onEdit={openEdit} onToggle={() => updateWishlistItem(item.id, { acquired: !item.acquired })} onTogglePlan={() => updateWishlistItem(item.id, { included: !item.included })} onDelete={() => removeWishlistItem(item.id)} />)}
            </div>
          )}
        </Card>

        {acquired.length > 0 && (
          <Card>
            <CardHeader title="Acquired" description="Things you've already gotten." />
            <div className="divide-y divide-[var(--border-subtle)]">
              {acquired.map((item) => <WishlistRow key={item.id} item={item} sym={sym} onEdit={openEdit} onToggle={() => updateWishlistItem(item.id, { acquired: !item.acquired })} onTogglePlan={() => updateWishlistItem(item.id, { included: !item.included })} onDelete={() => removeWishlistItem(item.id)} />)}
            </div>
          </Card>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" onClick={close}>
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div>
                <h2 className="text-sm font-medium">{editing ? 'Edit wish' : 'Add wish'}</h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">Fixed price or a range, in naira or another currency.</p>
              </div>
              <button type="button" onClick={close} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)]" aria-label="Close"><X className="h-4 w-4" /></button>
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
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={close}>Cancel</Button>
                <Button type="submit">{editing ? 'Save changes' : 'Add wish'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function WishlistRow({
  item, sym, onEdit, onToggle, onTogglePlan, onDelete,
}: {
  item: WishlistItem
  sym: string
  onEdit: (item: WishlistItem) => void
  onToggle: () => void
  onTogglePlan: () => void
  onDelete: () => void
}) {
  const est = wishlistEstimateNgn(item)
  const foreign = item.currency !== 'NGN'
  const nativePrice = item.priceType === 'range'
    ? `${item.currency} ${item.amount}–${item.amountMax ?? item.amount}`
    : `${item.currency} ${item.amount}`
  const planned = item.included && !item.acquired
  return (
    <div className="flex items-start gap-4 px-5 py-4 sm:items-center">
      <button type="button" onClick={onToggle} className="mt-0.5 shrink-0 text-[var(--text-faint)] hover:text-[var(--text)] sm:mt-0" aria-label={item.acquired ? `Mark ${item.name} as not acquired` : `Mark ${item.name} as acquired`}>
        {item.acquired ? <CheckCircle2 className="h-5 w-5 text-[var(--success)]" /> : <Circle className="h-5 w-5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-sm font-medium ${item.acquired ? 'text-[var(--text-muted)] line-through' : ''}`}>{item.name}</span>
          <Badge tone={item.acquired ? 'good' : 'default'}>{item.acquired ? 'Acquired' : item.priceType === 'range' ? 'Range' : 'Fixed'}</Badge>
          {foreign && <Badge tone="muted">{item.currency}</Badge>}
          {planned && <Badge tone="good">In plan</Badge>}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-faint)]">
          <span className="tabular-nums text-[var(--text-muted)]">
            {foreign ? nativePrice : formatMoney(item.amount || 0, sym)}
            {foreign && est && <span className="text-[var(--text-faint)]"> · {formatMoney(est.min, sym)}–{formatMoney(est.max, sym)}</span>}
            {!foreign && item.priceType === 'range' && <span> – {formatMoney(item.amountMax ?? item.amount, sym)}</span>}
          </span>
          {item.note && <span>{item.note}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={planned}
          aria-label={`Include ${item.name} in plan`}
          onClick={onTogglePlan}
          disabled={item.acquired}
          className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors disabled:opacity-40 ${planned ? 'border-[var(--text)] bg-[var(--text)]' : 'border-[var(--border-input)] bg-[var(--bg-muted)]'}`}
        >
          <span className={`block h-[18px] w-[18px] rounded-full shadow-sm transition-transform ${planned ? 'translate-x-5 bg-[var(--bg)]' : 'translate-x-0 bg-white ring-1 ring-black/15 dark:bg-neutral-300 dark:ring-0'}`} />
        </button>
        <button type="button" onClick={() => onEdit(item)} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]" aria-label={`Edit ${item.name}`}><Pencil className="h-4 w-4" /></button>
        <button type="button" onClick={onDelete} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400" aria-label={`Delete ${item.name}`}><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  )
}
