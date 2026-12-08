export type CurrencyCode = 'NGN' | 'USD' | 'GBP' | 'EUR'

export type BillKind = 'recurring' | 'one-off' | 'debt'

export type DebtStatus = 'active' | 'deferred'

export type WishlistPriceType = 'fixed' | 'range'

export type SavingsType = 'percent' | 'fixed'

export interface BillItem {
  id: string
  name: string
  amount: number
  kind: BillKind
  /** For debts: active means you intend to clear it; deferred means not pressured now. */
  debtStatus?: DebtStatus
  /** Optional note, e.g. "Airtel", "Before salary loan". */
  note?: string
  /** Whether this item is included in the current allocation plan. */
  included: boolean
  /** Marked as paid for the current period. Paid items still count in plan totals. */
  paid?: boolean
  /** Optional parent bill ID for nesting/grouping bills. */
  parentId?: string
  /** True when this item is a group label whose cost is summed from its children. */
  isGroup?: boolean
  createdAt: string
  updatedAt?: string
}

export interface WishlistItem {
  id: string
  name: string
  priceType: WishlistPriceType
  /** Fixed price, or min when range. Stored in item's currency. */
  amount: number
  /** Max when range. */
  amountMax?: number
  currency: CurrencyCode
  /** For USD/foreign items, optional manual naira estimate range. */
  estimateMinNgn?: number
  estimateMaxNgn?: number
  note?: string
  acquired: boolean
  /** Whether this item is included in dashboard allocation math. */
  included: boolean
  /** Optional parent wishlist ID for nesting/grouping wishlist items. */
  parentId?: string
  /** True when this item is a group label whose cost is summed from its children. */
  isGroup?: boolean
  createdAt: string
  updatedAt?: string
}

export interface Settings {
  currency: CurrencyCode
  currencySymbol: string
  monthlyIncome: number
  savingsEnabled: boolean
  savingsType: SavingsType
  savingsValue: number
  /** Display name for the plan period. */
  periodLabel: string
  updatedAt?: string
}

export interface FinanceState {
  version: 1
  settings: Settings
  bills: BillItem[]
  wishlist: WishlistItem[]
}
