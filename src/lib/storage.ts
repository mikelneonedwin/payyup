import { createId } from './id'
import type { FinanceState } from '../types'

const KEY = 'payyup_state_v1'

export function normalizeFinanceState(parsed: FinanceState): FinanceState {
  const fallbackNow = new Date().toISOString()
  return {
    ...parsed,
    settings: {
      ...parsed.settings,
      updatedAt: parsed.settings.updatedAt || fallbackNow,
    },
    bills: (parsed.bills ?? []).map((item) => ({
      ...item,
      id: item.id || createId(),
      updatedAt: item.updatedAt || item.createdAt || fallbackNow,
    })),
    wishlist: (parsed.wishlist ?? []).map((item) => ({
      ...item,
      id: item.id || createId(),
      included: item.included ?? false,
      updatedAt: item.updatedAt || item.createdAt || fallbackNow,
    })),
  }
}

export function loadState(): FinanceState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as FinanceState
    if (!parsed || parsed.version !== 1) return null
    return normalizeFinanceState(parsed)
  } catch {
    return null
  }
}

export function saveState(state: FinanceState): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(KEY, JSON.stringify(state))
}
