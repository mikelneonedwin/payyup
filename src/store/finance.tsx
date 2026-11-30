import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createId } from '../lib/id'
import { loadState, normalizeFinanceState, saveState } from '../lib/storage'
import { createDefaultState } from './defaults'
import type { BillItem, FinanceState, Settings, WishlistItem } from '../types'

interface FinanceContextValue {
  state: FinanceState
  settings: Settings
  bills: BillItem[]
  wishlist: WishlistItem[]
  updateSettings: (patch: Partial<Settings>) => void
  addBill: (item: Omit<BillItem, 'id' | 'createdAt'>) => void
  updateBill: (id: string, patch: Partial<Omit<BillItem, 'id' | 'createdAt'>>) => void
  removeBill: (id: string) => void
  clearBills: () => void
  reorderBills: (fromId: string, toId: string) => void
  addWishlistItem: (item: Omit<WishlistItem, 'id' | 'createdAt'>) => void
  updateWishlistItem: (id: string, patch: Partial<Omit<WishlistItem, 'id' | 'createdAt'>>) => void
  removeWishlistItem: (id: string) => void
  replaceState: (next: FinanceState) => void
  resetToDefaults: () => void
}

const FinanceContext = createContext<FinanceContextValue | null>(null)

function initState(): FinanceState {
  return loadState() ?? createDefaultState()
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FinanceState>(initState)

  useEffect(() => {
    saveState(state)
  }, [state])

  const value = useMemo<FinanceContextValue>(() => {
    const updateSettings = (patch: Partial<Settings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch, updatedAt: new Date().toISOString() },
      }))
    }

    const addBill = (item: Omit<BillItem, 'id' | 'createdAt'>) => {
      const now = new Date().toISOString()
      setState((prev) => ({
        ...prev,
        bills: [{ ...item, id: createId(), createdAt: now, updatedAt: now }, ...prev.bills],
      }))
    }

    const updateBill = (id: string, patch: Partial<Omit<BillItem, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString()
      setState((prev) => ({
        ...prev,
        bills: prev.bills.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now } : b)),
      }))
    }

    const removeBill = (id: string) => {
      setState((prev) => ({ ...prev, bills: prev.bills.filter((b) => b.id !== id) }))
    }

    const clearBills = () => {
      setState((prev) => ({ ...prev, bills: [] }))
    }

    const reorderBills = (fromId: string, toId: string) => {
      if (fromId === toId) return
      setState((prev) => {
        const fromIndex = prev.bills.findIndex((b) => b.id === fromId)
        const toIndex = prev.bills.findIndex((b) => b.id === toId)
        if (fromIndex < 0 || toIndex < 0) return prev
        const next = [...prev.bills]
        const [moved] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, moved)
        return { ...prev, bills: next }
      })
    }

    const addWishlistItem = (item: Omit<WishlistItem, 'id' | 'createdAt'>) => {
      const now = new Date().toISOString()
      setState((prev) => ({
        ...prev,
        wishlist: [{ ...item, id: createId(), createdAt: now, updatedAt: now }, ...prev.wishlist],
      }))
    }

    const updateWishlistItem = (id: string, patch: Partial<Omit<WishlistItem, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString()
      setState((prev) => ({
        ...prev,
        wishlist: prev.wishlist.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: now } : w)),
      }))
    }

    const removeWishlistItem = (id: string) => {
      setState((prev) => ({ ...prev, wishlist: prev.wishlist.filter((w) => w.id !== id) }))
    }

    const replaceState = (next: FinanceState) => {
      setState(normalizeFinanceState(next))
    }

    const resetToDefaults = () => {
      setState(createDefaultState())
    }

    return {
      state,
      settings: state.settings,
      bills: state.bills,
      wishlist: state.wishlist,
      updateSettings,
      addBill,
      updateBill,
      removeBill,
      clearBills,
      reorderBills,
      addWishlistItem,
      updateWishlistItem,
      removeWishlistItem,
      replaceState,
      resetToDefaults,
    }
  }, [state])

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
}

export function useFinance() {
  const ctx = useContext(FinanceContext)
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider')
  return ctx
}
