import { useEffect, useRef, useState } from 'react'
import { ArrowRightLeft, CheckCircle2, ChevronDown, ChevronRight, Circle, GripVertical, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Stat } from '../components/ui'
import { BillFormModal } from '../components/BillFormModal'
import { WishlistFormModal } from '../components/WishlistFormModal'
import { formatMoney } from '../lib/format'
import { isBillPlanned, plannedBillsTotal, plannedByKind, plannedWishlistTotalNgn, savingsAmount, wishlistPlannedAmountNgn } from '../lib/calc'
import { useFinance } from '../store/finance'
import { cn } from '../lib/cn'
import type { BillItem, BillKind, WishlistItem } from '../types'

const OPEN_GROUPS_KEY = 'payyup.dashboard.openGroups'

type GroupKey = BillKind | 'wishlist'

function loadOpenGroups(counts: Record<GroupKey, number>): Record<GroupKey, boolean> {
  const defaults: Record<GroupKey, boolean> = {
    recurring: counts.recurring > 0,
    'one-off': counts['one-off'] > 0,
    debt: counts.debt > 0,
    wishlist: counts.wishlist > 0,
  }
  try {
    const raw = localStorage.getItem(OPEN_GROUPS_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<Record<GroupKey, unknown>>
    return {
      recurring: typeof parsed.recurring === 'boolean' ? parsed.recurring : defaults.recurring,
      'one-off': typeof parsed['one-off'] === 'boolean' ? parsed['one-off'] : defaults['one-off'],
      debt: typeof parsed.debt === 'boolean' ? parsed.debt : defaults.debt,
      wishlist: typeof parsed.wishlist === 'boolean' ? parsed.wishlist : defaults.wishlist,
    }
  } catch {
    return defaults
  }
}

export function DashboardPage() {
  const {
    settings,
    bills,
    wishlist,
    addBill,
    updateBill,
    removeBill,
    clearBills,
    reorderBills,
    updateWishlistItem,
    removeWishlistItem,
    reorderWishlist,
    moveBillToWishlist,
    moveWishlistToBill,
  } = useFinance()
  const sym = settings.currencySymbol || '₦'
  const income = settings.monthlyIncome || 0
  const savingsEnabled = settings.savingsEnabled !== false
  const savings = savingsAmount({ version: 1, settings, bills, wishlist })
  const plannedTotal = plannedBillsTotal(bills)
  const plannedWishlist = plannedWishlistTotalNgn(wishlist)
  const byKind = plannedByKind(bills)
  const left = income - savings - plannedTotal - plannedWishlist
  const plannedBills = bills.filter(isBillPlanned)
  const deferredDebts = bills.filter((b) => b.kind === 'debt' && b.debtStatus === 'deferred')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [editing, setEditing] = useState<BillItem | null>(null)
  const [editingWishlist, setEditingWishlist] = useState<WishlistItem | null>(null)
  const [addingBill, setAddingBill] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<GroupKey, boolean>>(() =>
    loadOpenGroups({
      recurring: bills.filter((b) => b.kind === 'recurring').length,
      'one-off': bills.filter((b) => b.kind === 'one-off').length,
      debt: bills.filter((b) => b.kind === 'debt').length,
      wishlist: wishlist.length,
    }),
  )

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(openGroups))
    } catch {
      // Ignore storage errors
    }
  }, [openGroups])
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragKind, setDragKind] = useState<'bill' | 'wishlist' | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuFor) return
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuFor(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuFor(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuFor])

  return (
    <div>
      <PageHeader
        eyebrow={settings.periodLabel || 'Monthly'}
        title="Dashboard"
        description={
          savingsEnabled
            ? 'See what comes in, what needs to go out, and what is left for you after savings and planned bills.'
            : 'See what comes in, what needs to go out, and what is left for you after planned bills.'
        }
      />

      <div className={cn('grid gap-4 sm:grid-cols-2', savingsEnabled ? 'xl:grid-cols-4' : 'xl:grid-cols-3')}>
        <Stat label="Income" value={formatMoney(income, sym)} detail="Money coming in this period" />
        {savingsEnabled && (
          <Stat
            label="Savings target"
            value={formatMoney(savings, sym)}
            detail={settings.savingsType === 'percent' ? `${settings.savingsValue}% of income` : 'Fixed savings target'}
          />
        )}
        <Stat label="Planned out" value={formatMoney(plannedTotal + plannedWishlist, sym)} detail={`${plannedBills.length + wishlist.filter((w) => w.included && !w.acquired).length} item${plannedBills.length + wishlist.filter((w) => w.included && !w.acquired).length === 1 ? '' : 's'} in plan`} tone="warn" />
        <Stat
          label="Left for you"
          value={formatMoney(left, sym)}
          detail={left < 0 ? (savingsEnabled ? 'Over plan. Adjust bills or savings.' : 'Over plan. Adjust your bills.') : savingsEnabled ? 'After savings and planned bills' : 'After planned bills'}
          tone={left < 0 ? 'danger' : 'good'}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
        <Card>
          <CardHeader
            title="Allocation plan"
            description="Toggle what you intend to pay when money comes in. Drag items to reorder. Deferred debts stay out unless you activate them."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {bills.length > 0 && (
                  !confirmClear ? (
                    <Button variant="ghost" onClick={() => setConfirmClear(true)}>Clear</Button>
                  ) : (
                    <>
                      <Button
                        variant="danger"
                        onClick={() => {
                          clearBills()
                          setConfirmClear(false)
                        }}
                      >
                        Confirm clear
                      </Button>
                      <Button variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button>
                    </>
                  )
                )}
                <Button variant="secondary" onClick={() => setAddingBill(true)}><Plus className="h-4 w-4" /> Add item</Button>
              </div>
            }
          />
          {bills.length === 0 && wishlist.length === 0 ? (
            <Empty title="No items yet" description="Add bills, one-off expenses, debts, or wishlist items to start planning." />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {(
                [
                  { kind: 'recurring', label: 'Recurring', items: bills.filter((b) => b.kind === 'recurring'), total: byKind.recurring },
                  { kind: 'one-off', label: 'One-offs', items: bills.filter((b) => b.kind === 'one-off'), total: byKind.oneOff },
                  { kind: 'debt', label: 'Debts', items: bills.filter((b) => b.kind === 'debt'), total: byKind.debt },
                ] as const
              ).map((group) => {
                const isOpen = openGroups[group.kind]
                return (
                  <div key={group.kind}>
                    <button
                      type="button"
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.kind]: !prev[group.kind] }))}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 bg-[var(--bg-subtle)] px-5 py-3 text-left transition-colors hover:bg-[var(--bg-muted)]"
                    >
                      <div className="flex items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-[var(--text-faint)]" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-[var(--text-faint)]" />
                        )}
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {group.label}
                        </span>
                        <Badge tone="muted">{group.items.length}</Badge>
                      </div>
                      <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
                        {formatMoney(group.total, sym)}
                      </span>
                    </button>

                    {isOpen && (
                      group.items.length === 0 ? (
                        <div className="px-5 py-4 text-xs text-[var(--text-faint)]">
                          No {group.label.toLowerCase()} yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border-subtle)]">
                          {group.items.map((bill) => {
                            const planned = isBillPlanned(bill)
                            const deferred = bill.kind === 'debt' && bill.debtStatus === 'deferred'
                            return (
                              <div
                                key={bill.id}
                                className={cn(
                                  'group relative flex items-center gap-3 px-5 py-4 transition-colors',
                                  dragOverId === bill.id && dragId !== bill.id && 'bg-[var(--bg-subtle)]',
                                  dragId === bill.id && 'opacity-50',
                                )}
                                onContextMenu={(e) => {
                                  e.preventDefault()
                                  setMenuFor(bill.id)
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault()
                                  if (dragId && dragKind === 'bill') setDragOverId(bill.id)
                                }}
                                onDrop={(e) => {
                                  e.preventDefault()
                                  if (dragId && dragKind === 'bill') reorderBills(dragId, bill.id)
                                  setDragId(null)
                                  setDragKind(null)
                                  setDragOverId(null)
                                }}
                              >
                                <button
                                  type="button"
                                  draggable
                                  onDragStart={(e) => {
                                    setDragId(bill.id)
                                    setDragKind('bill')
                                    e.dataTransfer.effectAllowed = 'move'
                                    e.dataTransfer.setData('text/plain', bill.id)
                                  }}
                                  onDragEnd={() => {
                                    setDragId(null)
                                    setDragKind(null)
                                    setDragOverId(null)
                                  }}
                                  className="shrink-0 cursor-grab rounded p-1 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-muted)] active:cursor-grabbing"
                                  aria-label={`Drag to reorder ${bill.name}`}
                                  title="Drag to reorder"
                                >
                                  <GripVertical className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={planned}
                                  aria-label={`Include ${bill.name} in plan`}
                                  onClick={() => {
                                    if (deferred) {
                                      updateBill(bill.id, { debtStatus: 'active', included: true })
                                      return
                                    }
                                    updateBill(bill.id, { included: !bill.included })
                                  }}
                                  className={cn(
                                    'inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors',
                                    planned ? 'border-[var(--text)] bg-[var(--text)]' : 'border-[var(--border-input)] bg-[var(--bg-muted)]',
                                  )}
                                >
                                  <span
                                    className={cn(
                                      'block h-[18px] w-[18px] rounded-full shadow-sm transition-transform',
                                      planned
                                        ? 'translate-x-5 bg-[var(--bg)]'
                                        : 'translate-x-0 bg-white ring-1 ring-black/15 dark:bg-neutral-300 dark:ring-0',
                                    )}
                                  />
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={cn('text-sm font-medium', !planned && 'text-[var(--text-muted)]', bill.paid && 'text-[var(--text-muted)]')}>{bill.name}</span>
                                    {deferred && <Badge tone="muted">Deferred</Badge>}
                                    {bill.paid && <Badge tone="good">Paid</Badge>}
                                  </div>
                                  {bill.note && <div className="mt-0.5 text-xs text-[var(--text-faint)]">{bill.note}</div>}
                                </div>

                                <div className={cn('shrink-0 text-sm font-medium tabular-nums', !planned && 'text-[var(--text-faint)]')}>
                                  {formatMoney(bill.amount || 0, sym)}
                                </div>

                                <div className="relative shrink-0" ref={menuFor === bill.id ? menuRef : undefined}>
                                  <button
                                    type="button"
                                    onClick={() => setMenuFor(menuFor === bill.id ? null : bill.id)}
                                    className="rounded-lg p-1.5 text-[var(--text-faint)] opacity-100 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                                    aria-label={`Actions for ${bill.name}`}
                                    aria-haspopup="menu"
                                    aria-expanded={menuFor === bill.id}
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                  {menuFor === bill.id && (
                                    <div className="absolute right-0 top-full z-20 mt-1 min-w-[160px] rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 shadow-lg">
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        onClick={() => {
                                          setEditing(bill)
                                          setMenuFor(null)
                                        }}
                                      >
                                        <Pencil className="h-3.5 w-3.5" /> Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        onClick={() => {
                                          updateBill(bill.id, { paid: !bill.paid })
                                          setMenuFor(null)
                                        }}
                                      >
                                        {bill.paid ? <Circle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                                        {bill.paid ? 'Mark as unpaid' : 'Mark as paid'}
                                      </button>
                                      <div className="my-1 h-px bg-[var(--border-subtle)]" />
                                      <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]">
                                        Move to
                                      </div>
                                      {bill.kind !== 'recurring' && (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                          onClick={() => {
                                            updateBill(bill.id, { kind: 'recurring', debtStatus: undefined })
                                            setMenuFor(null)
                                          }}
                                        >
                                          <ArrowRightLeft className="h-3.5 w-3.5" /> Recurring
                                        </button>
                                      )}
                                      {bill.kind !== 'one-off' && (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                          onClick={() => {
                                            updateBill(bill.id, { kind: 'one-off', debtStatus: undefined })
                                            setMenuFor(null)
                                          }}
                                        >
                                          <ArrowRightLeft className="h-3.5 w-3.5" /> One-off
                                        </button>
                                      )}
                                      {bill.kind !== 'debt' && (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                          onClick={() => {
                                            updateBill(bill.id, { kind: 'debt', debtStatus: 'active' })
                                            setMenuFor(null)
                                          }}
                                        >
                                          <ArrowRightLeft className="h-3.5 w-3.5" /> Debt
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        onClick={() => {
                                          moveBillToWishlist(bill.id)
                                          setMenuFor(null)
                                        }}
                                      >
                                        <ArrowRightLeft className="h-3.5 w-3.5" /> Wishlist
                                      </button>
                                      <div className="my-1 h-px bg-[var(--border-subtle)]" />
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                                        onClick={() => {
                                          removeBill(bill.id)
                                          setMenuFor(null)
                                        }}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" /> Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )
                    )}
                  </div>
                )
              })}

              <div>
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, wishlist: !prev.wishlist }))}
                  aria-expanded={openGroups.wishlist}
                  className="flex w-full items-center justify-between gap-3 bg-[var(--bg-subtle)] px-5 py-3 text-left transition-colors hover:bg-[var(--bg-muted)]"
                >
                  <div className="flex items-center gap-2">
                    {openGroups.wishlist ? (
                      <ChevronDown className="h-4 w-4 text-[var(--text-faint)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--text-faint)]" />
                    )}
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Wishlist
                    </span>
                    <Badge tone="muted">{wishlist.length}</Badge>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
                    {formatMoney(plannedWishlist, sym)}
                  </span>
                </button>

                {openGroups.wishlist && (
                  wishlist.length === 0 ? (
                    <div className="px-5 py-4 text-xs text-[var(--text-faint)]">
                      No wishlist items yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {wishlist.map((item) => {
                        const planned = item.included && !item.acquired
                        const amountNgn = wishlistPlannedAmountNgn(item)
                        return (
                          <div
                            key={item.id}
                            className={cn(
                              'group relative flex items-center gap-3 px-5 py-4 transition-colors',
                              dragOverId === item.id && dragId !== item.id && 'bg-[var(--bg-subtle)]',
                              dragId === item.id && 'opacity-50',
                            )}
                            onContextMenu={(e) => {
                              e.preventDefault()
                              setMenuFor(item.id)
                            }}
                            onDragOver={(e) => {
                              e.preventDefault()
                              if (dragId && dragKind === 'wishlist') setDragOverId(item.id)
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              if (dragId && dragKind === 'wishlist') reorderWishlist(dragId, item.id)
                              setDragId(null)
                              setDragKind(null)
                              setDragOverId(null)
                            }}
                          >
                            <button
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                setDragId(item.id)
                                setDragKind('wishlist')
                                e.dataTransfer.effectAllowed = 'move'
                                e.dataTransfer.setData('text/plain', item.id)
                              }}
                              onDragEnd={() => {
                                setDragId(null)
                                setDragKind(null)
                                setDragOverId(null)
                              }}
                              className="shrink-0 cursor-grab rounded p-1 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-muted)] active:cursor-grabbing"
                              aria-label={`Drag to reorder ${item.name}`}
                              title="Drag to reorder"
                            >
                              <GripVertical className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={planned}
                              aria-label={`Include ${item.name} in plan`}
                              onClick={() => updateWishlistItem(item.id, { included: !item.included })}
                              disabled={item.acquired}
                              className={cn(
                                'inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors disabled:opacity-40',
                                planned ? 'border-[var(--text)] bg-[var(--text)]' : 'border-[var(--border-input)] bg-[var(--bg-muted)]',
                              )}
                            >
                              <span
                                className={cn(
                                  'block h-[18px] w-[18px] rounded-full shadow-sm transition-transform',
                                  planned
                                    ? 'translate-x-5 bg-[var(--bg)]'
                                    : 'translate-x-0 bg-white ring-1 ring-black/15 dark:bg-neutral-300 dark:ring-0',
                                )}
                              />
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={cn('text-sm font-medium', (!planned || item.acquired) && 'text-[var(--text-muted)]', item.acquired && 'line-through')}>{item.name}</span>
                                {item.acquired && <Badge tone="good">Acquired</Badge>}
                                {item.currency !== 'NGN' && <Badge tone="muted">{item.currency}</Badge>}
                              </div>
                              {item.note && <div className="mt-0.5 text-xs text-[var(--text-faint)]">{item.note}</div>}
                            </div>

                            <div className={cn('shrink-0 text-sm font-medium tabular-nums', !planned && 'text-[var(--text-faint)]')}>
                              {amountNgn > 0 ? formatMoney(amountNgn, sym) : item.currency !== 'NGN' ? `${item.currency} ${item.amount}` : formatMoney(item.amount, sym)}
                            </div>

                            <div className="relative shrink-0" ref={menuFor === item.id ? menuRef : undefined}>
                              <button
                                type="button"
                                onClick={() => setMenuFor(menuFor === item.id ? null : item.id)}
                                className="rounded-lg p-1.5 text-[var(--text-faint)] opacity-100 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                                aria-label={`Actions for ${item.name}`}
                                aria-haspopup="menu"
                                aria-expanded={menuFor === item.id}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                              {menuFor === item.id && (
                                <div className="absolute right-0 top-full z-20 mt-1 min-w-[160px] rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 shadow-lg">
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                    onClick={() => {
                                      setEditingWishlist(item)
                                      setMenuFor(null)
                                    }}
                                  >
                                    <Pencil className="h-3.5 w-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                    onClick={() => {
                                      updateWishlistItem(item.id, { acquired: !item.acquired })
                                      setMenuFor(null)
                                    }}
                                  >
                                    {item.acquired ? <Circle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                                    {item.acquired ? 'Mark as not acquired' : 'Mark as acquired'}
                                  </button>
                                  <div className="my-1 h-px bg-[var(--border-subtle)]" />
                                  <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]">
                                    Move to
                                  </div>
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                    onClick={() => {
                                      moveWishlistToBill(item.id, 'recurring')
                                      setMenuFor(null)
                                    }}
                                  >
                                    <ArrowRightLeft className="h-3.5 w-3.5" /> Recurring
                                  </button>
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                    onClick={() => {
                                      moveWishlistToBill(item.id, 'one-off')
                                      setMenuFor(null)
                                    }}
                                  >
                                    <ArrowRightLeft className="h-3.5 w-3.5" /> One-off
                                  </button>
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                    onClick={() => {
                                      moveWishlistToBill(item.id, 'debt')
                                      setMenuFor(null)
                                    }}
                                  >
                                    <ArrowRightLeft className="h-3.5 w-3.5" /> Debt
                                  </button>
                                  <div className="my-1 h-px bg-[var(--border-subtle)]" />
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                                    onClick={() => {
                                      removeWishlistItem(item.id)
                                      setMenuFor(null)
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" /> Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Breakdown" description="Where the planned money goes." />
            <div className="space-y-3 px-5 py-4 text-sm">
              <Row label="Recurring bills" value={formatMoney(byKind.recurring, sym)} />
              <Row label="One-off bills" value={formatMoney(byKind.oneOff, sym)} />
              <Row label="Active debts" value={formatMoney(byKind.debt, sym)} />
              <Row label="Wishlist" value={formatMoney(plannedWishlist, sym)} />
              {savingsEnabled && <Row label="Savings" value={formatMoney(savings, sym)} />}
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <Row label="Total planned" value={formatMoney(savings + plannedTotal + plannedWishlist, sym)} strong />
                <div className="mt-2">
                  <Row label="Left for you" value={formatMoney(left, sym)} strong tone={left < 0 ? 'danger' : 'good'} />
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Not in plan" description="Deferred debts kept out of your allocation." />
            <div className="px-5 py-4">
              {deferredDebts.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No deferred debts right now.</p>
              ) : (
                <div className="space-y-3">
                  {deferredDebts.map((d) => (
                    <div key={d.id} className="flex items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-medium text-[var(--text-muted)]">{d.name}</div>
                        <div className="text-xs text-[var(--text-faint)]">Deferred debt</div>
                      </div>
                      <div className="tabular-nums text-[var(--text-faint)]">{formatMoney(d.amount || 0, sym)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {editing && (
        <BillFormModal
          bill={editing}
          currencySymbol={sym}
          onClose={() => setEditing(null)}
          onSave={(payload) => {
            updateBill(editing.id, payload)
            setEditing(null)
          }}
        />
      )}
      {editingWishlist && (
        <WishlistFormModal
          item={editingWishlist}
          onClose={() => setEditingWishlist(null)}
          onSave={(payload) => {
            updateWishlistItem(editingWishlist.id, payload)
            setEditingWishlist(null)
          }}
        />
      )}
      {addingBill && (
        <BillFormModal
          currencySymbol={sym}
          onClose={() => setAddingBill(false)}
          onSave={(payload) => {
            addBill(payload)
            setAddingBill(false)
          }}
        />
      )}
    </div>
  )
}

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'good' | 'danger' }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={cn('text-[var(--text-muted)]', strong && 'font-medium text-[var(--text)]')}>{label}</span>
      <span
        className={cn(
          'tabular-nums',
          strong ? 'font-semibold text-[var(--text)]' : 'text-[var(--text)]',
          tone === 'good' && 'text-[var(--success)]',
          tone === 'danger' && 'text-[var(--danger)]',
        )}
      >
        {value}
      </span>
    </div>
  )
}
