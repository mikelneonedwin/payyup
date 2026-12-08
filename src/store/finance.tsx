import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createId } from '../lib/id'
import { loadState, normalizeFinanceState, saveState } from '../lib/storage'
import { createDefaultState } from './defaults'
import { wishlistPlannedAmountNgn } from '../lib/calc'
import type { BillItem, BillKind, FinanceState, Settings, WishlistItem } from '../types'

interface FinanceContextValue {
  state: FinanceState
  settings: Settings
  bills: BillItem[]
  wishlist: WishlistItem[]
  updateSettings: (patch: Partial<Settings>) => void
  addBill: (item: Omit<BillItem, 'id' | 'createdAt'>) => void
  createBillGroup: (name: string, kind: BillKind, memberIds: string[]) => void
  updateBill: (id: string, patch: Partial<Omit<BillItem, 'id' | 'createdAt'>>) => void
  removeBill: (id: string) => void
  clearBills: () => void
  reorderBills: (fromId: string, toId: string) => void
  addWishlistItem: (item: Omit<WishlistItem, 'id' | 'createdAt'>) => void
  createWishlistGroup: (name: string, memberIds: string[]) => void
  updateWishlistItem: (id: string, patch: Partial<Omit<WishlistItem, 'id' | 'createdAt'>>) => void
  removeWishlistItem: (id: string) => void
  reorderWishlist: (fromId: string, toId: string) => void
  moveBillToWishlist: (id: string) => void
  moveWishlistToBill: (id: string, kind: BillKind) => void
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

    const createBillGroup = (name: string, kind: BillKind, memberIds: string[]) => {
      const now = new Date().toISOString()
      const groupId = createId()
      const memberSet = new Set(memberIds)
      setState((prev) => {
        const anyIncluded = prev.bills.some((b) => memberSet.has(b.id) && b.included)
        const group: BillItem = {
          id: groupId,
          name,
          amount: 0,
          kind,
          included: anyIncluded,
          isGroup: true,
          createdAt: now,
          updatedAt: now,
        }
        const firstIdx = prev.bills.findIndex((b) => memberSet.has(b.id))
        const updated = prev.bills.map((b) =>
          memberSet.has(b.id) ? { ...b, parentId: groupId, updatedAt: now } : b,
        )
        if (firstIdx >= 0) {
          updated.splice(firstIdx, 0, group)
        } else {
          updated.unshift(group)
        }
        return { ...prev, bills: updated }
      })
    }

    const updateBill = (id: string, patch: Partial<Omit<BillItem, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString()
      setState((prev) => {
        const target = prev.bills.find((b) => b.id === id)
        if (!target) return prev

        let nextBills = prev.bills.map((b) => {
          if (b.id === id) return { ...b, ...patch, updatedAt: now }
          if (b.parentId === id) {
            const childPatch: Partial<BillItem> = {}
            if (patch.kind) {
              childPatch.kind = patch.kind
              childPatch.debtStatus = patch.kind === 'debt' ? (b.debtStatus ?? 'active') : undefined
            }
            if (target.isGroup && patch.included !== undefined) {
              if (!(b.kind === 'debt' && b.debtStatus === 'deferred')) {
                childPatch.included = patch.included
              }
            }
            if (target.isGroup && patch.paid !== undefined) {
              childPatch.paid = patch.paid
            }
            if (Object.keys(childPatch).length > 0) {
              return { ...b, ...childPatch, updatedAt: now }
            }
          }
          return b
        })

        const parentIdToSync = target.parentId ?? (patch.parentId !== undefined ? patch.parentId : undefined)
        if (parentIdToSync) {
          const siblings = nextBills.filter((b) => b.parentId === parentIdToSync)
          if (siblings.length > 0) {
            const anyIncluded = siblings.some((b) => b.included && !(b.kind === 'debt' && b.debtStatus === 'deferred'))
            nextBills = nextBills.map((b) =>
              b.id === parentIdToSync && b.isGroup ? { ...b, included: anyIncluded, updatedAt: now } : b,
            )
          }
        }

        return { ...prev, bills: nextBills }
      })
    }

    const removeBill = (id: string) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills
          .filter((b) => b.id !== id)
          .map((b) => (b.parentId === id ? { ...b, parentId: undefined } : b)),
      }))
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

    const createWishlistGroup = (name: string, memberIds: string[]) => {
      const now = new Date().toISOString()
      const groupId = createId()
      const memberSet = new Set(memberIds)
      setState((prev) => {
        const anyIncluded = prev.wishlist.some((w) => memberSet.has(w.id) && w.included)
        const group: WishlistItem = {
          id: groupId,
          name,
          priceType: 'fixed',
          amount: 0,
          currency: prev.settings.currency || 'NGN',
          acquired: false,
          included: anyIncluded,
          isGroup: true,
          createdAt: now,
          updatedAt: now,
        }
        const firstIdx = prev.wishlist.findIndex((w) => memberSet.has(w.id))
        const updated = prev.wishlist.map((w) =>
          memberSet.has(w.id) ? { ...w, parentId: groupId, updatedAt: now } : w,
        )
        if (firstIdx >= 0) {
          updated.splice(firstIdx, 0, group)
        } else {
          updated.unshift(group)
        }
        return { ...prev, wishlist: updated }
      })
    }

    const updateWishlistItem = (id: string, patch: Partial<Omit<WishlistItem, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString()
      setState((prev) => {
        const target = prev.wishlist.find((w) => w.id === id)
        if (!target) return prev

        let nextWishlist = prev.wishlist.map((w) => {
          if (w.id === id) return { ...w, ...patch, updatedAt: now }
          if (w.parentId === id) {
            const childPatch: Partial<WishlistItem> = {}
            if (target.isGroup && patch.included !== undefined) {
              if (!w.acquired) {
                childPatch.included = patch.included
              }
            }
            if (target.isGroup && patch.acquired !== undefined) {
              childPatch.acquired = patch.acquired
            }
            if (Object.keys(childPatch).length > 0) {
              return { ...w, ...childPatch, updatedAt: now }
            }
          }
          return w
        })

        const parentIdToSync = target.parentId ?? (patch.parentId !== undefined ? patch.parentId : undefined)
        if (parentIdToSync) {
          const siblings = nextWishlist.filter((w) => w.parentId === parentIdToSync)
          if (siblings.length > 0) {
            const anyIncluded = siblings.some((w) => w.included && !w.acquired)
            nextWishlist = nextWishlist.map((w) =>
              w.id === parentIdToSync && w.isGroup ? { ...w, included: anyIncluded, updatedAt: now } : w,
            )
          }
        }

        return { ...prev, wishlist: nextWishlist }
      })
    }

    const removeWishlistItem = (id: string) => {
      setState((prev) => ({
        ...prev,
        wishlist: prev.wishlist
          .filter((w) => w.id !== id)
          .map((w) => (w.parentId === id ? { ...w, parentId: undefined } : w)),
      }))
    }

    const reorderWishlist = (fromId: string, toId: string) => {
      if (fromId === toId) return
      setState((prev) => {
        const fromIndex = prev.wishlist.findIndex((w) => w.id === fromId)
        const toIndex = prev.wishlist.findIndex((w) => w.id === toId)
        if (fromIndex < 0 || toIndex < 0) return prev
        const next = [...prev.wishlist]
        const [moved] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, moved)
        return { ...prev, wishlist: next }
      })
    }

    const moveBillToWishlist = (id: string) => {
      const now = new Date().toISOString()
      setState((prev) => {
        const bill = prev.bills.find((b) => b.id === id)
        if (!bill) return prev
        const children = prev.bills.filter((b) => b.parentId === id)
        const newGroupId = createId()
        const isGroup = bill.isGroup || children.length > 0
        const newWish: WishlistItem = {
          id: newGroupId,
          name: bill.name,
          priceType: 'fixed',
          amount: isGroup ? 0 : bill.amount,
          currency: prev.settings.currency || 'NGN',
          note: bill.note,
          acquired: Boolean(bill.paid),
          included: bill.included,
          isGroup: isGroup ? true : undefined,
          parentId: undefined,
          createdAt: now,
          updatedAt: now,
        }
        const movedChildren: WishlistItem[] = children.map((child) => ({
          id: createId(),
          name: child.name,
          priceType: 'fixed',
          amount: child.amount,
          currency: prev.settings.currency || 'NGN',
          note: child.note,
          acquired: Boolean(child.paid),
          included: child.included,
          parentId: newGroupId,
          createdAt: now,
          updatedAt: now,
        }))
        const movedIds = new Set([id, ...children.map((c) => c.id)])
        return {
          ...prev,
          bills: prev.bills
            .filter((b) => !movedIds.has(b.id))
            .map((b) => (b.parentId === id ? { ...b, parentId: undefined } : b)),
          wishlist: [newWish, ...movedChildren, ...prev.wishlist],
        }
      })
    }

    const moveWishlistToBill = (id: string, kind: BillKind) => {
      const now = new Date().toISOString()
      setState((prev) => {
        const item = prev.wishlist.find((w) => w.id === id)
        if (!item) return prev
        const children = prev.wishlist.filter((w) => w.parentId === id)
        const newGroupId = createId()
        const newBill: BillItem = {
          id: newGroupId,
          name: item.name,
          amount: item.isGroup ? 0 : (wishlistPlannedAmountNgn(item) || item.amount || 0),
          kind,
          debtStatus: kind === 'debt' ? 'active' : undefined,
          note: item.note,
          included: item.included,
          paid: item.acquired,
          isGroup: item.isGroup || children.length > 0 ? true : undefined,
          parentId: undefined,
          createdAt: now,
          updatedAt: now,
        }
        const movedChildren: BillItem[] = children.map((child) => ({
          id: createId(),
          name: child.name,
          amount: wishlistPlannedAmountNgn(child) || child.amount || 0,
          kind,
          debtStatus: kind === 'debt' ? 'active' : undefined,
          note: child.note,
          included: child.included,
          paid: child.acquired,
          parentId: newGroupId,
          createdAt: now,
          updatedAt: now,
        }))
        const movedIds = new Set([id, ...children.map((c) => c.id)])
        return {
          ...prev,
          wishlist: prev.wishlist
            .filter((w) => !movedIds.has(w.id))
            .map((w) => (w.parentId === id ? { ...w, parentId: undefined } : w)),
          bills: [newBill, ...movedChildren, ...prev.bills],
        }
      })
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
