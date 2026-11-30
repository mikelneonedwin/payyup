import type { CurrencyCode } from '../types'

const SYMBOLS: Record<CurrencyCode, string> = {
  NGN: '₦',
  USD: '$',
  GBP: '£',
  EUR: '€',
}

export function currencySymbol(code: CurrencyCode): string {
  return SYMBOLS[code] ?? code
}

export function formatMoney(amount: number, currency: CurrencyCode | string): string {
  const symbol = typeof currency === 'string' && currency.length <= 3 && currency in SYMBOLS
    ? SYMBOLS[currency as CurrencyCode]
    : currency
  const abs = Math.abs(amount)
  const formatted = new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(abs)
  const sign = amount < 0 ? '-' : ''
  return `${sign}${symbol}${formatted}`
}

export function formatAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '')
  if (!cleaned) return ''
  const dotIndex = cleaned.indexOf('.')
  const intRaw = dotIndex === -1 ? cleaned : cleaned.slice(0, dotIndex)
  const decRaw = dotIndex === -1 ? null : cleaned.slice(dotIndex + 1).replace(/\./g, '')
  const normalizedInt = intRaw.replace(/^0+(?=\d)/, '') || (intRaw ? '0' : '')
  const formattedInt = normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  if (decRaw === null) return formattedInt
  return `${formattedInt || '0'}.${decRaw}`
}

export function parseAmountInput(value: string): number {
  const numeric = Number(value.replace(/,/g, ''))
  if (!Number.isFinite(numeric) || numeric < 0) return 0
  return numeric
}


