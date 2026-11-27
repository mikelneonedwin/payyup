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

export function formatCompactMoney(amount: number, symbol: string): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    const v = abs / 1_000_000
    return `${sign}${symbol}${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}M`
  }
  if (abs >= 1_000) {
    const v = abs / 1_000
    return `${sign}${symbol}${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}k`
  }
  return `${sign}${symbol}${abs.toLocaleString('en-NG')}`
}
