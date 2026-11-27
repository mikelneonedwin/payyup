import { createId } from '../lib/id'
import type { FinanceState } from '../types'

export function createDefaultState(): FinanceState {
  const now = new Date().toISOString()
  return {
    version: 1,
    settings: {
      currency: 'NGN',
      currencySymbol: '₦',
      monthlyIncome: 100000,
      savingsEnabled: true,
      savingsType: 'percent',
      savingsValue: 20,
      periodLabel: 'Monthly',
    },
    bills: [
      { id: createId(), name: 'Square One workspace', amount: 25000, kind: 'recurring', included: true, createdAt: now },
      { id: createId(), name: 'Airtel airtime', amount: 1000, kind: 'recurring', note: 'Airtel SIM', included: true, createdAt: now },
      { id: createId(), name: 'Glo airtime', amount: 1000, kind: 'recurring', note: 'Glo SIM', included: true, createdAt: now },
      { id: createId(), name: 'Glo data', amount: 7000, kind: 'recurring', note: 'Glo SIM', included: true, createdAt: now },
      { id: createId(), name: 'Phone repair', amount: 25000, kind: 'one-off', included: true, createdAt: now },
      { id: createId(), name: 'Glo loan', amount: 0, kind: 'debt', debtStatus: 'active', note: 'Set amount when known', included: true, createdAt: now },
      { id: createId(), name: 'Airtel loan', amount: 0, kind: 'debt', debtStatus: 'active', note: 'Set amount when known', included: true, createdAt: now },
      { id: createId(), name: 'Loan app debt', amount: 0, kind: 'debt', debtStatus: 'active', note: 'Add or split into specific apps', included: true, createdAt: now },
      { id: createId(), name: 'MTN debt', amount: 0, kind: 'debt', debtStatus: 'deferred', note: 'Not pressured to clear now', included: false, createdAt: now },
    ],
    wishlist: [
      {
        id: createId(),
        name: 'AI subscription',
        priceType: 'range',
        amount: 10,
        amountMax: 10,
        currency: 'USD',
        estimateMinNgn: 15000,
        estimateMaxNgn: 20000,
        note: '$10 plan, naira estimate',
        acquired: false,
        included: false,
        createdAt: now,
      },
    ],
  }
}
