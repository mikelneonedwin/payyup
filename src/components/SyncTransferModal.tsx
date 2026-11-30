import { useMemo, useState } from 'react'
import { ArrowRight, Check, GitMerge, RefreshCw, X } from 'lucide-react'
import { Badge, Button } from './ui'
import { formatMoney } from '../lib/format'
import {
  applyMergeSelection,
  createInitialMergeChoices,
  diffFinanceState,
  type MergeChoices,
} from '../lib/sync'
import { cn } from '../lib/cn'
import type { FinanceState } from '../types'

export function SyncTransferModal({
  localState,
  incomingState,
  error,
  onReplace,
  onMerge,
  onClose,
}: {
  localState: FinanceState
  incomingState: FinanceState | null
  error?: string | null
  onReplace: (next: FinanceState) => void
  onMerge: (next: FinanceState) => void
  onClose: () => void
}) {
  const [step, setStep] = useState<'choose' | 'merge'>('choose')

  const diff = useMemo(
    () => (incomingState ? diffFinanceState(localState, incomingState) : null),
    [localState, incomingState],
  )

  const [choices, setChoices] = useState<MergeChoices>(() =>
    diff ? createInitialMergeChoices(diff, localState, incomingState ?? undefined) : {
      settingsUseIncoming: {},
      billConflictChoice: {},
      includeNewBills: {},
      keepLocalOnlyBills: {},
      wishlistConflictChoice: {},
      includeNewWishlist: {},
      keepLocalOnlyWishlist: {},
    },
  )

  const selectAllIncoming = () => {
    if (!diff) return
    setChoices({
      settingsUseIncoming: Object.fromEntries(diff.settingsDiffs.map((s) => [s.key, true])),
      billConflictChoice: Object.fromEntries(diff.billConflicts.map((c) => [c.id, 'incoming'])),
      includeNewBills: Object.fromEntries(diff.newBills.map((b) => [b.id, true])),
      keepLocalOnlyBills: Object.fromEntries(diff.localOnlyBills.map((b) => [b.id, true])),
      wishlistConflictChoice: Object.fromEntries(diff.wishlistConflicts.map((c) => [c.id, 'incoming'])),
      includeNewWishlist: Object.fromEntries(diff.newWishlist.map((w) => [w.id, true])),
      keepLocalOnlyWishlist: Object.fromEntries(diff.localOnlyWishlist.map((w) => [w.id, true])),
    })
  }

  const keepAllMine = () => {
    if (!diff) return
    setChoices({
      settingsUseIncoming: Object.fromEntries(diff.settingsDiffs.map((s) => [s.key, false])),
      billConflictChoice: Object.fromEntries(diff.billConflicts.map((c) => [c.id, 'local'])),
      includeNewBills: Object.fromEntries(diff.newBills.map((b) => [b.id, false])),
      keepLocalOnlyBills: Object.fromEntries(diff.localOnlyBills.map((b) => [b.id, true])),
      wishlistConflictChoice: Object.fromEntries(diff.wishlistConflicts.map((c) => [c.id, 'local'])),
      includeNewWishlist: Object.fromEntries(diff.newWishlist.map((w) => [w.id, false])),
      keepLocalOnlyWishlist: Object.fromEntries(diff.localOnlyWishlist.map((w) => [w.id, true])),
    })
  }

  const unchangedCount = diff ? diff.unchangedBillsCount + diff.unchangedWishlistCount : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-sm font-medium">
              {error ? 'Invalid sync link' : step === 'choose' ? 'Data transfer detected' : 'Review & merge changes'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {error
                ? 'Could not read the data from this link.'
                : step === 'choose'
                  ? 'A sync link was opened. Choose whether to merge it with your current data or replace your data.'
                  : 'Items with identical values are ignored. Pick what to keep or update below.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error || !incomingState || !diff ? (
          <div className="space-y-4 px-5 py-5">
            <p className="text-sm text-[var(--text-muted)]">
              {error || 'The sync parameter in this URL appears incomplete or corrupted.'}
            </p>
            <div className="flex justify-end">
              <Button variant="secondary" onClick={onClose}>Close</Button>
            </div>
          </div>
        ) : step === 'choose' ? (
          <div className="space-y-5 px-5 py-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-faint)]">Incoming snapshot</div>
              <div className="mt-2 grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Income ({incomingState.settings.periodLabel})</div>
                  <div className="font-medium tabular-nums">
                    {formatMoney(incomingState.settings.monthlyIncome || 0, incomingState.settings.currencySymbol || '₦')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Bills</div>
                  <div className="font-medium tabular-nums">{incomingState.bills.length} items</div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-muted)]">Wishlist</div>
                  <div className="font-medium tabular-nums">{incomingState.wishlist.length} items</div>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setStep('merge')}
                className="flex flex-col items-start rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left transition-colors hover:border-[var(--text)] hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center gap-2 text-sm font-medium">
                  <GitMerge className="h-4 w-4" /> Merge data
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Compare against your current device by ID, review differences, and choose which updates or new items to apply.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onReplace(incomingState)}
                className="flex flex-col items-start rounded-xl border border-red-200 bg-[var(--bg)] p-4 text-left transition-colors hover:border-red-400 hover:bg-red-50/40 dark:border-red-900/50 dark:hover:bg-red-950/20"
              >
                <div className="flex items-center gap-2 text-sm font-medium text-red-600 dark:text-red-400">
                  <RefreshCw className="h-4 w-4" /> Replace my data
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Overwrite all local bills, wishlist items, and settings on this device with the incoming data.
                </p>
              </button>
            </div>

            <div className="flex justify-end">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
            </div>
          </div>
        ) : !diff.hasChanges ? (
          <div className="space-y-4 px-5 py-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--success)]">
              <Check className="h-4 w-4" /> Everything is already up to date
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              All {unchangedCount} matching items and settings have identical values on both devices.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setStep('choose')}>Back</Button>
              <Button onClick={onClose}>Done</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-2.5">
              <span className="text-xs text-[var(--text-muted)]">
                {unchangedCount > 0 ? `${unchangedCount} identical item${unchangedCount === 1 ? '' : 's'} ignored.` : 'Review differences below.'}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="ghost" className="px-2.5 py-1 text-xs" onClick={keepAllMine}>Keep all mine</Button>
                <Button variant="secondary" className="px-2.5 py-1 text-xs" onClick={selectAllIncoming}>Use all incoming</Button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {diff.billConflicts.length > 0 && (
                <Section title={`Bill updates (${diff.billConflicts.length})`} description="Same bill ID, different values. Pick which version to keep.">
                  {diff.billConflicts.map((c) => {
                    const choice = choices.billConflictChoice[c.id] ?? 'incoming'
                    return (
                      <div key={c.id} className="rounded-xl border border-[var(--border)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-medium">{c.incoming.name}</div>
                          <ChoiceToggle
                            value={choice}
                            onChange={(next) =>
                              setChoices((prev) => ({
                                ...prev,
                                billConflictChoice: { ...prev.billConflictChoice, [c.id]: next },
                              }))
                            }
                          />
                        </div>
                        <div className="mt-2.5 space-y-1.5">
                          {c.changes.map((ch) => (
                            <div key={ch.field} className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="w-24 shrink-0 text-[var(--text-faint)]">{ch.label}</span>
                              <span className={cn('rounded px-1.5 py-0.5', choice === 'local' ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]' : 'text-[var(--text-muted)] line-through')}>
                                {ch.localDisplay}
                              </span>
                              <ArrowRight className="h-3 w-3 text-[var(--text-faint)]" />
                              <span className={cn('rounded px-1.5 py-0.5', choice === 'incoming' ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]' : 'text-[var(--text-muted)]')}>
                                {ch.incomingDisplay}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </Section>
              )}

              {diff.newBills.length > 0 && (
                <Section title={`New incoming bills (${diff.newBills.length})`} description="Bills from the link that do not exist on this device.">
                  {diff.newBills.map((b) => {
                    const checked = choices.includeNewBills[b.id] !== false
                    return (
                      <label key={b.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5 hover:bg-[var(--bg-subtle)]">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setChoices((prev) => ({
                                ...prev,
                                includeNewBills: { ...prev.includeNewBills, [b.id]: e.target.checked },
                              }))
                            }
                            className="h-4 w-4 rounded border-[var(--border-input)] accent-[var(--accent)]"
                          />
                          <div>
                            <div className="text-sm font-medium">{b.name}</div>
                            <div className="text-xs text-[var(--text-faint)]">{b.kind}</div>
                          </div>
                        </div>
                        <div className="text-sm font-medium tabular-nums">
                          {formatMoney(b.amount || 0, incomingState.settings.currencySymbol || '₦')}
                        </div>
                      </label>
                    )
                  })}
                </Section>
              )}

              {diff.localOnlyBills.length > 0 && (
                <Section title={`Only on this device (${diff.localOnlyBills.length})`} description="Uncheck any bill you want to remove.">
                  {diff.localOnlyBills.map((b) => {
                    const checked = choices.keepLocalOnlyBills[b.id] !== false
                    return (
                      <label key={b.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5 hover:bg-[var(--bg-subtle)]">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setChoices((prev) => ({
                                ...prev,
                                keepLocalOnlyBills: { ...prev.keepLocalOnlyBills, [b.id]: e.target.checked },
                              }))
                            }
                            className="h-4 w-4 rounded border-[var(--border-input)] accent-[var(--accent)]"
                          />
                          <div>
                            <div className="flex items-center gap-2 text-sm font-medium">
                              <span>{b.name}</span>
                              <Badge tone="muted">Local only</Badge>
                            </div>
                            <div className="text-xs text-[var(--text-faint)]">{b.kind}</div>
                          </div>
                        </div>
                        <div className="text-sm font-medium tabular-nums">
                          {formatMoney(b.amount || 0, localState.settings.currencySymbol || '₦')}
                        </div>
                      </label>
                    )
                  })}
                </Section>
              )}

              {diff.wishlistConflicts.length > 0 && (
                <Section title={`Wishlist updates (${diff.wishlistConflicts.length})`} description="Same wishlist ID, different values.">
                  {diff.wishlistConflicts.map((c) => {
                    const choice = choices.wishlistConflictChoice[c.id] ?? 'incoming'
                    return (
                      <div key={c.id} className="rounded-xl border border-[var(--border)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-medium">{c.incoming.name}</div>
                          <ChoiceToggle
                            value={choice}
                            onChange={(next) =>
                              setChoices((prev) => ({
                                ...prev,
                                wishlistConflictChoice: { ...prev.wishlistConflictChoice, [c.id]: next },
                              }))
                            }
                          />
                        </div>
                        <div className="mt-2.5 space-y-1.5">
                          {c.changes.map((ch) => (
                            <div key={ch.field} className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="w-24 shrink-0 text-[var(--text-faint)]">{ch.label}</span>
                              <span className={cn('rounded px-1.5 py-0.5', choice === 'local' ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]' : 'text-[var(--text-muted)] line-through')}>
                                {ch.localDisplay}
                              </span>
                              <ArrowRight className="h-3 w-3 text-[var(--text-faint)]" />
                              <span className={cn('rounded px-1.5 py-0.5', choice === 'incoming' ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]' : 'text-[var(--text-muted)]')}>
                                {ch.incomingDisplay}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </Section>
              )}

              {diff.newWishlist.length > 0 && (
                <Section title={`New incoming wishlist (${diff.newWishlist.length})`} description="Wishlist items from the link that do not exist on this device.">
                  {diff.newWishlist.map((w) => {
                    const checked = choices.includeNewWishlist[w.id] !== false
                    return (
                      <label key={w.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5 hover:bg-[var(--bg-subtle)]">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setChoices((prev) => ({
                                ...prev,
                                includeNewWishlist: { ...prev.includeNewWishlist, [w.id]: e.target.checked },
                              }))
                            }
                            className="h-4 w-4 rounded border-[var(--border-input)] accent-[var(--accent)]"
                          />
                          <div className="text-sm font-medium">{w.name}</div>
                        </div>
                        <div className="text-sm font-medium tabular-nums">{formatMoney(w.amount || 0, w.currency)}</div>
                      </label>
                    )
                  })}
                </Section>
              )}

              {diff.localOnlyWishlist.length > 0 && (
                <Section title={`Wishlist only on this device (${diff.localOnlyWishlist.length})`} description="Uncheck any item you want to remove.">
                  {diff.localOnlyWishlist.map((w) => {
                    const checked = choices.keepLocalOnlyWishlist[w.id] !== false
                    return (
                      <label key={w.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5 hover:bg-[var(--bg-subtle)]">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setChoices((prev) => ({
                                ...prev,
                                keepLocalOnlyWishlist: { ...prev.keepLocalOnlyWishlist, [w.id]: e.target.checked },
                              }))
                            }
                            className="h-4 w-4 rounded border-[var(--border-input)] accent-[var(--accent)]"
                          />
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <span>{w.name}</span>
                            <Badge tone="muted">Local only</Badge>
                          </div>
                        </div>
                        <div className="text-sm font-medium tabular-nums">{formatMoney(w.amount || 0, w.currency)}</div>
                      </label>
                    )
                  })}
                </Section>
              )}

              {diff.settingsDiffs.length > 0 && (
                <Section title={`Settings (${diff.settingsDiffs.length})`} description="Pick which settings to keep or update.">
                  {diff.settingsDiffs.map((s) => {
                    const useIncoming = choices.settingsUseIncoming[s.key] !== false
                    return (
                      <div key={s.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5">
                        <div className="space-y-1">
                          <div className="text-xs font-medium text-[var(--text-muted)]">{s.label}</div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className={cn('rounded px-1.5 py-0.5', !useIncoming ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]' : 'text-[var(--text-muted)] line-through')}>
                              {s.localDisplay}
                            </span>
                            <ArrowRight className="h-3 w-3 text-[var(--text-faint)]" />
                            <span className={cn('rounded px-1.5 py-0.5', useIncoming ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]' : 'text-[var(--text-muted)]')}>
                              {s.incomingDisplay}
                            </span>
                          </div>
                        </div>
                        <ChoiceToggle
                          value={useIncoming ? 'incoming' : 'local'}
                          onChange={(next) =>
                            setChoices((prev) => ({
                              ...prev,
                              settingsUseIncoming: { ...prev.settingsUseIncoming, [s.key]: next === 'incoming' },
                            }))
                          }
                        />
                      </div>
                    )
                  })}
                </Section>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-4">
              <Button variant="ghost" onClick={() => setStep('choose')}>Back</Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button
                  onClick={() => {
                    const merged = applyMergeSelection(localState, incomingState, diff, choices)
                    onMerge(merged)
                  }}
                >
                  Apply merge
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{title}</h3>
        <p className="text-xs text-[var(--text-faint)]">{description}</p>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function ChoiceToggle({
  value,
  onChange,
}: {
  value: 'local' | 'incoming'
  onChange: (next: 'local' | 'incoming') => void
}) {
  return (
    <div className="inline-flex rounded-lg border border-[var(--border-input)] bg-[var(--bg-subtle)] p-0.5 text-xs">
      <button
        type="button"
        onClick={() => onChange('local')}
        className={cn(
          'rounded-md px-2.5 py-1 font-medium transition-colors',
          value === 'local' ? 'bg-[var(--bg)] text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text)]',
        )}
      >
        Keep mine
      </button>
      <button
        type="button"
        onClick={() => onChange('incoming')}
        className={cn(
          'rounded-md px-2.5 py-1 font-medium transition-colors',
          value === 'incoming' ? 'bg-[var(--bg)] text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text)]',
        )}
      >
        Use incoming
      </button>
    </div>
  )
}
