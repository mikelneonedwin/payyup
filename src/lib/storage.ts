import type { FinanceState } from '../types'

const KEY = 'payyup_state_v1'

export function loadState(): FinanceState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as FinanceState
    if (!parsed || parsed.version !== 1) return null
    return {
      ...parsed,
      wishlist: parsed.wishlist.map((item) => ({
        ...item,
        included: item.included ?? false,
      })),
    }
  } catch {
    return null
  }
}

export function saveState(state: FinanceState): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(KEY, JSON.stringify(state))
}
