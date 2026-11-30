import type { FinanceState } from '../types'

export function createDefaultState(): FinanceState {
  const now = new Date().toISOString()
  return {
    version: 1,
    settings: {
      currency: 'NGN',
      currencySymbol: '₦',
      monthlyIncome: 0,
      savingsEnabled: false,
      savingsType: 'percent',
      savingsValue: 0,
      periodLabel: 'Monthly',
      updatedAt: now,
    },
    bills: [],
    wishlist: [],
  }
}
