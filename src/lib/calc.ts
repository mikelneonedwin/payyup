import type { BillItem, FinanceState, WishlistItem } from '../types'

export function savingsAmount(state: FinanceState): number {
  const { monthlyIncome, savingsEnabled, savingsType, savingsValue } = state.settings
  if (savingsEnabled === false) return 0
  if (savingsType === 'percent') return Math.round((monthlyIncome * savingsValue) / 100 * 100) / 100
  return savingsValue
}

export function isBillPlanned(bill: BillItem, bills?: readonly BillItem[]): boolean {
  if (bill.isGroup) return false
  if (!bill.included) return false
  if (bill.kind === 'debt' && bill.debtStatus === 'deferred') return false
  if (bill.parentId && bills) {
    const parent = bills.find((b) => b.id === bill.parentId)
    if (parent?.isGroup && !parent.included) return false
  }
  return true
}

export function plannedBillsTotal(bills: BillItem[]): number {
  return bills.filter((bill) => isBillPlanned(bill, bills)).reduce((sum, b) => sum + (Number(b.amount) || 0), 0)
}

export function isPaidBillLeaf(bill: BillItem, bills: BillItem[]): boolean {
  return Boolean(bill.paid) && !bill.isGroup && !bills.some((child) => child.parentId === bill.id)
}

export function paidBillsTotal(bills: BillItem[]): number {
  return bills
    .filter((bill) => isPaidBillLeaf(bill, bills))
    .reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0)
}

export function plannedByKind(bills: BillItem[]) {
  const planned = bills.filter((bill) => isBillPlanned(bill, bills))
  return {
    recurring: planned.filter((b) => b.kind === 'recurring').reduce((s, b) => s + (b.amount || 0), 0),
    oneOff: planned.filter((b) => b.kind === 'one-off').reduce((s, b) => s + (b.amount || 0), 0),
    debt: planned.filter((b) => b.kind === 'debt').reduce((s, b) => s + (b.amount || 0), 0),
  }
}

export function wishlistEstimateNgn(item: WishlistItem): { min: number; max: number } | null {
  if (item.currency === 'NGN') {
    const amount = item.amount || 0
    const max = item.priceType === 'range' ? (item.amountMax ?? amount) : amount
    return { min: amount, max }
  }
  if (item.estimateMinNgn != null || item.estimateMaxNgn != null) {
    const min = item.estimateMinNgn ?? item.estimateMaxNgn ?? 0
    const max = item.estimateMaxNgn ?? item.estimateMinNgn ?? 0
    return { min, max }
  }
  return null
}

export function wishlistPlannedAmountNgn(item: WishlistItem): number {
  const est = wishlistEstimateNgn(item)
  if (!est) return 0
  return est.max
}

export function isWishlistPlanned(item: WishlistItem, wishlist?: readonly WishlistItem[]): boolean {
  if (item.isGroup) return false
  if (!item.included || item.acquired) return false
  if (item.parentId && wishlist) {
    const parent = wishlist.find((w) => w.id === item.parentId)
    if (parent?.isGroup && !parent.included) return false
  }
  return true
}

export function plannedWishlistTotalNgn(wishlist: WishlistItem[]): number {
  return wishlist
    .filter((item) => isWishlistPlanned(item, wishlist))
    .reduce((sum, item) => sum + wishlistPlannedAmountNgn(item), 0)
}
