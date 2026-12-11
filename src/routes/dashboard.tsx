import { useEffect, useRef, useState } from 'react'
import { ArrowRightLeft, CheckCircle2, ChevronDown, ChevronRight, Circle, CornerDownRight, GripVertical, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageHeader } from '../components/ui'
import { BillFormModal } from '../components/BillFormModal'
import { WishlistFormModal } from '../components/WishlistFormModal'
import { formatMoney } from '../lib/format'
import { isBillPlanned, isPaidBillLeaf, plannedWishlistTotalNgn, savingsAmount, wishlistPlannedAmountNgn } from '../lib/calc'
import { useFinance } from '../store/finance'
import { cn } from '../lib/cn'
import type { BillItem, BillKind, WishlistItem } from '../types'

const OPEN_GROUPS_KEY = 'payyup.dashboard.openGroups'
const OPEN_LABELS_KEY = 'payyup.dashboard.openLabels'

type GroupKey = BillKind | 'wishlist' | 'paid'

function loadOpenLabels(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(OPEN_LABELS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'),
    )
  } catch {
    return {}
  }
}

function loadOpenGroups(counts: Record<GroupKey, number>): Record<GroupKey, boolean> {
  const defaults: Record<GroupKey, boolean> = {
    recurring: counts.recurring > 0,
    'one-off': counts['one-off'] > 0,
    debt: counts.debt > 0,
    wishlist: counts.wishlist > 0,
    paid: counts.paid > 0,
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
      paid: typeof parsed.paid === 'boolean' ? parsed.paid : defaults.paid,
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
    createBillGroup,
    updateBill,
    removeBill,
    clearBills,
    reorderBills,
    addWishlistItem,
    createWishlistGroup,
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
  const plannedWishlist = plannedWishlistTotalNgn(wishlist)
  const plannedBills = bills.filter((bill) => isBillPlanned(bill, bills))
  const pendingBills = plannedBills.filter((bill) => !bill.paid)
  const pendingBillsTotal = pendingBills.reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0)
  const pendingByKind = {
    recurring: pendingBills.filter((bill) => bill.kind === 'recurring').reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0),
    oneOff: pendingBills.filter((bill) => bill.kind === 'one-off').reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0),
    debt: pendingBills.filter((bill) => bill.kind === 'debt').reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0),
  }
  const unpaidBillItems = bills.filter((bill) => {
    if (bill.paid) return false
    const children = bills.filter((child) => child.parentId === bill.id)
    return children.length === 0 || children.some((child) => !child.paid)
  })
  const paidBillItems = bills.filter((bill) => isPaidBillLeaf(bill, bills))
  const acquiredWishlistItems = wishlist.filter((item) => item.acquired && !item.isGroup && !wishlist.some((child) => child.parentId === item.id))
  const paidItems = [
    ...paidBillItems.map((item) => ({ kind: 'bill' as const, item })),
    ...acquiredWishlistItems.map((item) => ({ kind: 'wishlist' as const, item })),
  ]
  const paidCategoryTotal = paidItems.reduce(
    (sum, paidItem) => sum + (paidItem.kind === 'bill'
      ? paidItem.item.amount || 0
      : wishlistPlannedAmountNgn(paidItem.item)),
    0,
  )
  const pendingTotal = pendingBillsTotal + plannedWishlist
  const takenOut = paidCategoryTotal + savings
  const inHand = income - takenOut
  const left = inHand - pendingTotal
  const wishlistItems = wishlist.filter((item) => {
    if (!item.isGroup) return !item.acquired
    const children = wishlist.filter((child) => child.parentId === item.id)
    return children.length === 0 || children.some((child) => !child.acquired)
  })
  const deferredDebts = bills.filter((b) => b.kind === 'debt' && b.debtStatus === 'deferred')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [editing, setEditing] = useState<BillItem | null>(null)
  const [editingWishlist, setEditingWishlist] = useState<WishlistItem | null>(null)
  const [addingBill, setAddingBill] = useState(false)
  const [addingSubItemFor, setAddingSubItemFor] = useState<BillItem | null>(null)
  const [addingSubItemForWishlist, setAddingSubItemForWishlist] = useState<WishlistItem | null>(null)
  const [groupPrompt, setGroupPrompt] = useState<{ dragId: string; targetId: string; kind: BillKind | 'wishlist' } | null>(null)
  const [groupLabel, setGroupLabel] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<GroupKey, boolean>>(() =>
    loadOpenGroups({
      recurring: bills.filter((b) => b.kind === 'recurring').length,
      'one-off': bills.filter((b) => b.kind === 'one-off').length,
      debt: bills.filter((b) => b.kind === 'debt').length,
      wishlist: wishlistItems.length,
      paid: paidItems.length,
    }),
  )
  const [openLabels, setOpenLabels] = useState<Record<string, boolean>>(loadOpenLabels)

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(openGroups))
    } catch {
      // Ignore storage errors
    }
  }, [openGroups])

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_LABELS_KEY, JSON.stringify(openLabels))
    } catch {
      // Ignore storage errors
    }
  }, [openLabels])
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragKind, setDragKind] = useState<'bill' | 'wishlist' | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [dragIndent, setDragIndent] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const setBillParent = (billId: string, nextParentId: string | undefined) => {
    const current = bills.find((b) => b.id === billId)
    if (!current || current.parentId === nextParentId) return
    updateBill(billId, { parentId: nextParentId })
  }

  const setWishlistParent = (itemId: string, nextParentId: string | undefined) => {
    const current = wishlist.find((w) => w.id === itemId)
    if (!current || current.parentId === nextParentId) return
    updateWishlistItem(itemId, { parentId: nextParentId })
  }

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
          {bills.length === 0 && wishlistItems.length === 0 && paidItems.length === 0 ? (
            <Empty title="No items yet" description="Add bills, one-off expenses, debts, or wishlist items to start planning." />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {(
                [
                  { kind: 'recurring', label: 'Recurring', items: unpaidBillItems.filter((bill) => bill.kind === 'recurring'), total: pendingByKind.recurring },
                  { kind: 'one-off', label: 'One-offs', items: unpaidBillItems.filter((bill) => bill.kind === 'one-off'), total: pendingByKind.oneOff },
                  { kind: 'debt', label: 'Debts', items: unpaidBillItems.filter((bill) => bill.kind === 'debt'), total: pendingByKind.debt },
                ] as const
              ).map((group) => {
                const isOpen = openGroups[group.kind]
                return (
                  <div key={group.kind}>
                    <button
                      type="button"
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.kind]: !prev[group.kind] }))}
                      onDragOver={(e) => {
                        if (dragId && dragKind === 'bill') e.preventDefault()
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragId && dragKind === 'bill') {
                          const draggedBill = bills.find((b) => b.id === dragId)
                          if (draggedBill?.parentId) {
                            setBillParent(dragId, undefined)
                          }
                        }
                        setDragId(null)
                        setDragKind(null)
                        setDragOverId(null)
                        setDragIndent(false)
                      }}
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
                          {(() => {
                            const topLevel = group.items.filter((b) => !b.parentId || !group.items.some((p) => p.id === b.parentId))
                            const orderedWithChildren = topLevel.flatMap((parent, idx) => {
                              const children = group.items.filter((b) => b.parentId === parent.id)
                              const prevParent = idx > 0 ? topLevel[idx - 1] : null
                              const labelOpen = openLabels[parent.id] === true
                              return [
                                { bill: parent, isChild: false, prevParent, children, labelOpen },
                                ...(labelOpen
                                  ? children.map((child) => ({ bill: child, isChild: true, prevParent: null, children: [] as BillItem[], labelOpen: true }))
                                  : []),
                              ]
                            })
                            return orderedWithChildren.map(({ bill, isChild, prevParent, children, labelOpen }) => {
                            const isGroup = Boolean(bill.isGroup) || (!isChild && children.length > 0)
                            const includedChildren = children.filter((c) => c.included && !(c.kind === 'debt' && c.debtStatus === 'deferred'))
                            const deferred = bill.kind === 'debt' && bill.debtStatus === 'deferred'
                            const planned = isGroup ? bill.included : (bill.included && !deferred)
                            const displayAmount = isGroup
                              ? includedChildren.reduce((sum, c) => sum + (c.amount || 0), 0)
                              : (bill.amount || 0)
                            return (
                              <div
                                key={bill.id}
                                className={cn(
                                  'group relative flex items-center gap-3 px-5 py-4 transition-colors',
                                  isChild && 'pl-12 bg-[var(--bg-subtle)]/35',
                                  dragOverId === bill.id && dragId !== bill.id && !dragIndent && 'bg-[var(--bg-subtle)]',
                                  dragOverId === bill.id && dragId !== bill.id && dragIndent && 'pl-12 border-l-2 border-[var(--text)] bg-[var(--bg-subtle)]',
                                  dragId === bill.id && 'opacity-50',
                                )}
                                onContextMenu={(e) => {
                                  e.preventDefault()
                                  setMenuFor(bill.id)
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault()
                                  if (dragId && dragKind === 'bill') {
                                    setDragOverId(bill.id)
                                    const rect = e.currentTarget.getBoundingClientRect()
                                    setDragIndent(e.clientX - rect.left > 64)
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault()
                                  if (dragId && dragKind === 'bill') {
                                    const draggedBill = bills.find((b) => b.id === dragId)
                                    const sameGroup =
                                      Boolean(draggedBill?.parentId) &&
                                      (bill.id === draggedBill?.parentId || bill.parentId === draggedBill?.parentId)

                                    if (draggedBill?.parentId && (!sameGroup || dragIndent)) {
                                      if (dragIndent && !sameGroup && (bill.isGroup || bill.parentId)) {
                                        setBillParent(dragId, bill.isGroup ? bill.id : bill.parentId)
                                      } else {
                                        setBillParent(dragId, undefined)
                                      }
                                      if (dragId !== bill.id) reorderBills(dragId, bill.id)
                                    } else if (dragId !== bill.id) {
                                      if (dragIndent && !draggedBill?.isGroup) {
                                        if (bill.isGroup || bill.parentId) {
                                          const targetParentId = bill.isGroup ? bill.id : bill.parentId
                                          setBillParent(dragId, targetParentId)
                                          bills
                                            .filter((b) => b.parentId === dragId)
                                            .forEach((c) => setBillParent(c.id, undefined))
                                        } else {
                                          setGroupPrompt({ dragId, targetId: bill.id, kind: bill.kind })
                                          setGroupLabel('')
                                        }
                                      } else {
                                        reorderBills(dragId, bill.id)
                                      }
                                    }
                                  }
                                  setDragId(null)
                                  setDragKind(null)
                                  setDragOverId(null)
                                  setDragIndent(false)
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
                                    setDragIndent(false)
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
                                    {isGroup && (
                                      <button
                                        type="button"
                                        onClick={() => setOpenLabels((prev) => ({ ...prev, [bill.id]: prev[bill.id] !== true }))}
                                        className="rounded p-0.5 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        aria-label={labelOpen ? `Collapse ${bill.name}` : `Expand ${bill.name}`}
                                        aria-expanded={labelOpen}
                                      >
                                        {labelOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                      </button>
                                    )}
                                    <span className={cn('text-sm font-medium', !planned && 'text-[var(--text-muted)]', bill.paid && 'text-[var(--text-muted)]')}>{bill.name}</span>
                                    {isGroup && <Badge tone="muted">{children.length} items</Badge>}
                                    {deferred && <Badge tone="muted">Deferred</Badge>}
                                    {bill.paid && <Badge tone="good">Paid</Badge>}
                                  </div>
                                  {isGroup && children.length > 0 && (
                                    <div className="mt-0.5 text-xs text-[var(--text-faint)]">
                                      All items: {formatMoney(children.reduce((sum, c) => sum + (c.amount || 0), 0), sym)}
                                    </div>
                                  )}
                                  {bill.note && <div className="mt-0.5 text-xs text-[var(--text-faint)]">{bill.note}</div>}
                                </div>

                                <div className={cn('shrink-0 text-sm font-medium tabular-nums', (isGroup ? includedChildren.length === 0 : !planned) && 'text-[var(--text-faint)]')}>
                                  {formatMoney(displayAmount, sym)}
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
                                      {!isChild && (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                          onClick={() => {
                                            setAddingSubItemFor(bill)
                                            setMenuFor(null)
                                          }}
                                        >
                                          <CornerDownRight className="h-3.5 w-3.5" /> Add sub-item
                                        </button>
                                      )}
                                      {!isChild && prevParent && (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                          onClick={() => {
                                            setBillParent(bill.id, prevParent.id)
                                            setMenuFor(null)
                                          }}
                                        >
                                          <CornerDownRight className="h-3.5 w-3.5" /> Nest under {prevParent.name}
                                        </button>
                                      )}
                                      {isChild && (
                                        <button
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                          onClick={() => {
                                            setBillParent(bill.id, undefined)
                                            setMenuFor(null)
                                          }}
                                        >
                                          <CornerDownRight className="h-3.5 w-3.5" /> Un-nest
                                        </button>
                                      )}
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
                          })
                          })()}
                        </div>
                      )
                    )}
                  </div>
                )
              })}

              <div>
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, paid: !prev.paid }))}
                  aria-expanded={openGroups.paid}
                  className="flex w-full items-center justify-between gap-3 bg-[var(--bg-subtle)] px-5 py-3 text-left transition-colors hover:bg-[var(--bg-muted)]"
                >
                  <div className="flex items-center gap-2">
                    {openGroups.paid ? (
                      <ChevronDown className="h-4 w-4 text-[var(--text-faint)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--text-faint)]" />
                    )}
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Paid</span>
                    <Badge tone="muted">{paidItems.length}</Badge>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
                    {formatMoney(paidCategoryTotal, sym)}
                  </span>
                </button>
                {openGroups.paid && (paidItems.length === 0 ? (
                  <div className="px-5 py-4 text-xs text-[var(--text-faint)]">No paid items yet.</div>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {paidItems.map((paidItem) => {
                      const amount = paidItem.kind === 'bill'
                        ? formatMoney(paidItem.item.amount, sym)
                        : wishlistPlannedAmountNgn(paidItem.item) > 0
                          ? formatMoney(wishlistPlannedAmountNgn(paidItem.item), sym)
                          : `${paidItem.item.currency} ${paidItem.item.amount}`
                      return (
                        <div key={`${paidItem.kind}-${paidItem.item.id}`} className="group relative flex items-center gap-3 px-5 py-4">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={paidItem.item.included}
                            aria-label={`Include ${paidItem.item.name} in plan`}
                            onClick={() => {
                              if (paidItem.kind === 'bill') updateBill(paidItem.item.id, { included: !paidItem.item.included })
                              else updateWishlistItem(paidItem.item.id, { included: !paidItem.item.included })
                            }}
                            className={cn(
                              'inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors',
                              paidItem.item.included ? 'border-[var(--text)] bg-[var(--text)]' : 'border-[var(--border-input)] bg-[var(--bg-muted)]',
                            )}
                          >
                            <span
                              className={cn(
                                'block h-[18px] w-[18px] rounded-full shadow-sm transition-transform',
                                paidItem.item.included
                                  ? 'translate-x-5 bg-[var(--bg)]'
                                  : 'translate-x-0 bg-white ring-1 ring-black/15 dark:bg-neutral-300 dark:ring-0',
                              )}
                            />
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[var(--text-muted)] line-through">{paidItem.item.name}</span>
                              <Badge tone="good">{paidItem.kind === 'bill' ? 'Paid' : 'Acquired'}</Badge>
                            </div>
                            {paidItem.item.note && <div className="mt-0.5 text-xs text-[var(--text-faint)]">{paidItem.item.note}</div>}
                          </div>
                          <div className="shrink-0 text-sm font-medium tabular-nums text-[var(--text-muted)]">{amount}</div>
                          <div className="relative shrink-0" ref={menuFor === paidItem.item.id ? menuRef : undefined}>
                            <button
                              type="button"
                              onClick={() => setMenuFor(menuFor === paidItem.item.id ? null : paidItem.item.id)}
                              className="rounded-lg p-1.5 text-[var(--text-faint)] opacity-100 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                              aria-label={`Actions for ${paidItem.item.name}`}
                              aria-haspopup="menu"
                              aria-expanded={menuFor === paidItem.item.id}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                            {menuFor === paidItem.item.id && (
                              <div className="absolute right-0 top-full z-20 mt-1 min-w-[160px] rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1 shadow-lg">
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                  onClick={() => {
                                    if (paidItem.kind === 'bill') setEditing(paidItem.item)
                                    else setEditingWishlist(paidItem.item)
                                    setMenuFor(null)
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                  onClick={() => {
                                    if (paidItem.kind === 'bill') updateBill(paidItem.item.id, { paid: false })
                                    else updateWishlistItem(paidItem.item.id, { acquired: false })
                                    setMenuFor(null)
                                  }}
                                >
                                  <Circle className="h-3.5 w-3.5" />
                                  Mark as {paidItem.kind === 'bill' ? 'unpaid' : 'not acquired'}
                                </button>
                                <div className="my-1 h-px bg-[var(--border-subtle)]" />
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                                  onClick={() => {
                                    if (paidItem.kind === 'bill') removeBill(paidItem.item.id)
                                    else removeWishlistItem(paidItem.item.id)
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
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, wishlist: !prev.wishlist }))}
                  onDragOver={(e) => {
                    if (dragId && dragKind === 'wishlist') e.preventDefault()
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (dragId && dragKind === 'wishlist') {
                      const draggedItem = wishlist.find((w) => w.id === dragId)
                      if (draggedItem?.parentId) {
                        setWishlistParent(dragId, undefined)
                      }
                    }
                    setDragId(null)
                    setDragKind(null)
                    setDragOverId(null)
                    setDragIndent(false)
                  }}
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
                    <Badge tone="muted">{wishlistItems.length}</Badge>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
                    {formatMoney(plannedWishlist, sym)}
                  </span>
                </button>

                {openGroups.wishlist && (
                  wishlistItems.length === 0 ? (
                    <div className="px-5 py-4 text-xs text-[var(--text-faint)]">
                      No wishlist items yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {(() => {
                        const topLevel = wishlistItems.filter((w) => !w.parentId || !wishlistItems.some((p) => p.id === w.parentId))
                        const orderedWithChildren = topLevel.flatMap((parent, idx) => {
                          const children = wishlistItems.filter((w) => w.parentId === parent.id)
                          const prevParent = idx > 0 ? topLevel[idx - 1] : null
                          const labelOpen = openLabels[parent.id] !== false
                          return [
                            { item: parent, isChild: false, prevParent, children, labelOpen },
                            ...(labelOpen
                              ? children.map((child) => ({ item: child, isChild: true, prevParent: null, children: [] as WishlistItem[], labelOpen: true }))
                              : []),
                          ]
                        })
                        return orderedWithChildren.map(({ item, isChild, prevParent, children, labelOpen }) => {
                          const isGroup = Boolean(item.isGroup) || (!isChild && children.length > 0)
                          const includedChildren = children.filter((c) => c.included && !c.acquired)
                          const planned = isGroup ? item.included : (item.included && !item.acquired)
                          const amountNgn = isGroup
                            ? includedChildren.reduce((sum, c) => sum + (wishlistPlannedAmountNgn(c) || c.amount || 0), 0)
                            : wishlistPlannedAmountNgn(item)
                          return (
                            <div
                              key={item.id}
                              className={cn(
                                'group relative flex items-center gap-3 px-5 py-4 transition-colors',
                                isChild && 'pl-12 bg-[var(--bg-subtle)]/35',
                                dragOverId === item.id && dragId !== item.id && !dragIndent && 'bg-[var(--bg-subtle)]',
                                dragOverId === item.id && dragId !== item.id && dragIndent && 'pl-12 border-l-2 border-[var(--text)] bg-[var(--bg-subtle)]',
                                dragId === item.id && 'opacity-50',
                              )}
                              onContextMenu={(e) => {
                                e.preventDefault()
                                setMenuFor(item.id)
                              }}
                              onDragOver={(e) => {
                                e.preventDefault()
                                if (dragId && dragKind === 'wishlist') {
                                  setDragOverId(item.id)
                                  const rect = e.currentTarget.getBoundingClientRect()
                                  setDragIndent(e.clientX - rect.left > 64)
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault()
                                if (dragId && dragKind === 'wishlist') {
                                  const draggedItem = wishlist.find((w) => w.id === dragId)
                                  const sameGroup =
                                    Boolean(draggedItem?.parentId) &&
                                    (item.id === draggedItem?.parentId || item.parentId === draggedItem?.parentId)

                                  if (draggedItem?.parentId && (!sameGroup || dragIndent)) {
                                    if (dragIndent && !sameGroup && (item.isGroup || item.parentId)) {
                                      setWishlistParent(dragId, item.isGroup ? item.id : item.parentId)
                                    } else {
                                      setWishlistParent(dragId, undefined)
                                    }
                                    if (dragId !== item.id) reorderWishlist(dragId, item.id)
                                  } else if (dragId !== item.id) {
                                    if (dragIndent && !draggedItem?.isGroup) {
                                      if (item.isGroup || item.parentId) {
                                        const targetParentId = item.isGroup ? item.id : item.parentId
                                        setWishlistParent(dragId, targetParentId)
                                        wishlist
                                          .filter((w) => w.parentId === dragId)
                                          .forEach((c) => setWishlistParent(c.id, undefined))
                                      } else {
                                        setGroupPrompt({ dragId, targetId: item.id, kind: 'wishlist' })
                                        setGroupLabel('')
                                      }
                                    } else {
                                      reorderWishlist(dragId, item.id)
                                    }
                                  }
                                }
                                setDragId(null)
                                setDragKind(null)
                                setDragOverId(null)
                                setDragIndent(false)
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
                                  setDragIndent(false)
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
                                disabled={item.acquired && !isGroup}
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
                                  {isGroup && (
                                    <button
                                      type="button"
                                      onClick={() => setOpenLabels((prev) => ({ ...prev, [item.id]: !(prev[item.id] !== false) }))}
                                      className="rounded p-0.5 text-[var(--text-faint)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                      aria-label={labelOpen ? `Collapse ${item.name}` : `Expand ${item.name}`}
                                      aria-expanded={labelOpen}
                                    >
                                      {labelOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                    </button>
                                  )}
                                  <span className={cn('text-sm font-medium', (!planned || item.acquired) && 'text-[var(--text-muted)]', item.acquired && 'line-through')}>{item.name}</span>
                                  {isGroup && <Badge tone="muted">{children.length} items</Badge>}
                                  {item.acquired && <Badge tone="good">Acquired</Badge>}
                                  {!isGroup && item.currency !== 'NGN' && <Badge tone="muted">{item.currency}</Badge>}
                                </div>
                                {isGroup && children.length > 0 && (
                                  <div className="mt-0.5 text-xs text-[var(--text-faint)]">
                                    All items: {formatMoney(children.reduce((sum, c) => sum + (wishlistPlannedAmountNgn(c) || c.amount || 0), 0), sym)}
                                  </div>
                                )}
                                {item.note && <div className="mt-0.5 text-xs text-[var(--text-faint)]">{item.note}</div>}
                              </div>

                              <div className={cn('shrink-0 text-sm font-medium tabular-nums', (isGroup ? includedChildren.length === 0 : !planned) && 'text-[var(--text-faint)]')}>
                                {amountNgn > 0 ? formatMoney(amountNgn, sym) : (!isGroup && item.currency !== 'NGN') ? `${item.currency} ${item.amount}` : formatMoney(item.amount, sym)}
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
                                    {!isChild && (
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        onClick={() => {
                                          setAddingSubItemForWishlist(item)
                                          setMenuFor(null)
                                        }}
                                      >
                                        <CornerDownRight className="h-3.5 w-3.5" /> Add sub-item
                                      </button>
                                    )}
                                    {!isChild && prevParent && (
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        onClick={() => {
                                          setWishlistParent(item.id, prevParent.id)
                                          setMenuFor(null)
                                        }}
                                      >
                                        <CornerDownRight className="h-3.5 w-3.5" /> Nest under {prevParent.name}
                                      </button>
                                    )}
                                    {isChild && (
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                                        onClick={() => {
                                          setWishlistParent(item.id, undefined)
                                          setMenuFor(null)
                                        }}
                                      >
                                        <CornerDownRight className="h-3.5 w-3.5" /> Un-nest
                                      </button>
                                    )}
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
                        })
                      })()}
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
            <CardHeader title="Checkout" description="Your income, what has gone out, and what remains." />
            <div className="space-y-4 px-5 py-4 text-sm">
              <Row label="Income" value={formatMoney(income, sym)} strong />
              <Row label="Taken out so far" value={formatMoney(takenOut, sym)} />
              <Row label="In hand now" value={formatMoney(inHand, sym)} strong />
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                <Row label="Pending" value={formatMoney(pendingTotal, sym)} strong />
                <Row label="Paid" value={formatMoney(paidCategoryTotal, sym)} />
              </div>
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <Row label="Left when all is done" value={formatMoney(left, sym)} strong />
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
          groups={wishlist}
          onClose={() => setEditingWishlist(null)}
          onSave={(payload) => {
            updateWishlistItem(editingWishlist.id, payload)
            setEditingWishlist(null)
          }}
        />
      )}
      {addingSubItemForWishlist && (
        <WishlistFormModal
          parentId={addingSubItemForWishlist.id}
          groups={wishlist}
          onClose={() => setAddingSubItemForWishlist(null)}
          onSave={(payload) => {
            addWishlistItem(payload)
            setAddingSubItemForWishlist(null)
          }}
        />
      )}
      {addingSubItemFor && (
        <BillFormModal
          defaultKind={addingSubItemFor.kind}
          parentId={addingSubItemFor.id}
          groups={bills}
          currencySymbol={sym}
          onClose={() => setAddingSubItemFor(null)}
          onSave={(payload) => {
            addBill(payload)
            setAddingSubItemFor(null)
          }}
        />
      )}
      {addingBill && (
        <BillFormModal
          groups={bills}
          wishlistGroups={wishlist}
          currencySymbol={sym}
          currencyCode={settings.currency || 'NGN'}
          onClose={() => setAddingBill(false)}
          onSave={(payload) => {
            addBill(payload)
            setAddingBill(false)
          }}
          onSaveWishlist={(payload) => {
            addWishlistItem(payload)
            setAddingBill(false)
          }}
        />
      )}
      {groupPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm" onClick={() => setGroupPrompt(null)}>
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-[var(--border-subtle)] px-5 py-4">
              <h2 className="text-sm font-medium">Name this group</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Both items will be nested under this label.</p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const label = groupLabel.trim()
                if (!label) return
                if (groupPrompt.kind === 'wishlist') {
                  createWishlistGroup(label, [groupPrompt.targetId, groupPrompt.dragId])
                } else {
                  createBillGroup(label, groupPrompt.kind, [groupPrompt.targetId, groupPrompt.dragId])
                }
                setGroupPrompt(null)
                setGroupLabel('')
              }}
              className="space-y-4 px-5 py-4"
            >
              <Field label="Group label">
                <Input
                  value={groupLabel}
                  onChange={(e) => setGroupLabel(e.target.value)}
                  placeholder="e.g. Utilities"
                  autoFocus
                  required
                />
              </Field>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setGroupPrompt(null)}>Cancel</Button>
                <Button type="submit">Create group</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={cn('text-[var(--text-muted)]', strong && 'font-medium text-[var(--text)]')}>{label}</span>
      <span
        className={cn(
          'tabular-nums',
          strong ? 'font-semibold text-[var(--text)]' : 'text-[var(--text)]',
        )}
      >
        {value}
      </span>
    </div>
  )
}
