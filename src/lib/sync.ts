import { formatMoney } from './format'
import { normalizeFinanceState } from './storage'
import type { BillItem, FinanceState, Settings, WishlistItem } from '../types'

export interface FieldDiff {
  field: string
  label: string
  localDisplay: string
  incomingDisplay: string
}

export interface SettingDiff {
  key: keyof Settings
  label: string
  localDisplay: string
  incomingDisplay: string
}

export interface ItemConflict<T> {
  id: string
  local: T
  incoming: T
  changes: FieldDiff[]
}

export interface FinanceDiff {
  settingsDiffs: SettingDiff[]
  billConflicts: ItemConflict<BillItem>[]
  newBills: BillItem[]
  localOnlyBills: BillItem[]
  unchangedBillsCount: number
  wishlistConflicts: ItemConflict<WishlistItem>[]
  newWishlist: WishlistItem[]
  localOnlyWishlist: WishlistItem[]
  unchangedWishlistCount: number
  hasChanges: boolean
}

export interface MergeChoices {
  settingsUseIncoming: Record<string, boolean>
  billConflictChoice: Record<string, 'local' | 'incoming'>
  includeNewBills: Record<string, boolean>
  keepLocalOnlyBills: Record<string, boolean>
  wishlistConflictChoice: Record<string, 'local' | 'incoming'>
  includeNewWishlist: Record<string, boolean>
  keepLocalOnlyWishlist: Record<string, boolean>
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function streamTransform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter()
  const readPromise = new Response(stream.readable).arrayBuffer()
  await writer.write(new Uint8Array(bytes))
  await writer.close()
  return new Uint8Array(await readPromise)
}

export async function encodeSyncState(state: FinanceState): Promise<string> {
  const json = JSON.stringify(state)
  const bytes = new TextEncoder().encode(json)
  if (typeof CompressionStream !== 'undefined') {
    const compressed = await streamTransform(bytes, new CompressionStream('deflate-raw'))
    return `z:${toBase64Url(compressed)}`
  }
  return `j:${toBase64Url(bytes)}`
}

export async function decodeSyncState(param: string): Promise<FinanceState | null> {
  try {
    let rawBytes: Uint8Array
    if (param.startsWith('z:')) {
      if (typeof DecompressionStream === 'undefined') return null
      rawBytes = await streamTransform(fromBase64Url(param.slice(2)), new DecompressionStream('deflate-raw'))
    } else if (param.startsWith('j:')) {
      rawBytes = fromBase64Url(param.slice(2))
    } else {
      rawBytes = fromBase64Url(param)
    }
    const json = new TextDecoder().decode(rawBytes)
    const parsed = JSON.parse(json) as FinanceState
    if (!parsed || parsed.version !== 1 || !parsed.settings || !Array.isArray(parsed.bills) || !Array.isArray(parsed.wishlist)) {
      return null
    }
    return normalizeFinanceState(parsed)
  } catch {
    return null
  }
}

export async function buildSyncUrl(state: FinanceState): Promise<string> {
  const encoded = await encodeSyncState(state)
  const url = new URL(window.location.origin + '/')
  url.searchParams.set('sync', encoded)
  return url.toString()
}

function diffBill(local: BillItem, incoming: BillItem, localSym: string, incomingSym: string): FieldDiff[] {
  const diffs: FieldDiff[] = []
  if (local.name !== incoming.name) {
    diffs.push({ field: 'name', label: 'Name', localDisplay: local.name, incomingDisplay: incoming.name })
  }
  if ((local.amount || 0) !== (incoming.amount || 0)) {
    diffs.push({
      field: 'amount',
      label: 'Amount',
      localDisplay: formatMoney(local.amount || 0, localSym),
      incomingDisplay: formatMoney(incoming.amount || 0, incomingSym),
    })
  }
  if (local.kind !== incoming.kind) {
    diffs.push({ field: 'kind', label: 'Type', localDisplay: local.kind, incomingDisplay: incoming.kind })
  }
  const localDebt = local.kind === 'debt' ? (local.debtStatus ?? 'active') : undefined
  const incomingDebt = incoming.kind === 'debt' ? (incoming.debtStatus ?? 'active') : undefined
  if (localDebt !== incomingDebt) {
    diffs.push({
      field: 'debtStatus',
      label: 'Debt status',
      localDisplay: localDebt ?? 'n/a',
      incomingDisplay: incomingDebt ?? 'n/a',
    })
  }
  if ((local.note ?? '') !== (incoming.note ?? '')) {
    diffs.push({
      field: 'note',
      label: 'Note',
      localDisplay: local.note || 'None',
      incomingDisplay: incoming.note || 'None',
    })
  }
  if (Boolean(local.included) !== Boolean(incoming.included)) {
    diffs.push({
      field: 'included',
      label: 'In plan',
      localDisplay: local.included ? 'Yes' : 'No',
      incomingDisplay: incoming.included ? 'Yes' : 'No',
    })
  }
  if (Boolean(local.paid) !== Boolean(incoming.paid)) {
    diffs.push({
      field: 'paid',
      label: 'Paid',
      localDisplay: local.paid ? 'Yes' : 'No',
      incomingDisplay: incoming.paid ? 'Yes' : 'No',
    })
  }
  return diffs
}

function diffWishlist(local: WishlistItem, incoming: WishlistItem): FieldDiff[] {
  const diffs: FieldDiff[] = []
  if (local.name !== incoming.name) {
    diffs.push({ field: 'name', label: 'Name', localDisplay: local.name, incomingDisplay: incoming.name })
  }
  if (local.priceType !== incoming.priceType) {
    diffs.push({ field: 'priceType', label: 'Price type', localDisplay: local.priceType, incomingDisplay: incoming.priceType })
  }
  if (local.currency !== incoming.currency) {
    diffs.push({ field: 'currency', label: 'Currency', localDisplay: local.currency, incomingDisplay: incoming.currency })
  }
  if ((local.amount || 0) !== (incoming.amount || 0)) {
    diffs.push({
      field: 'amount',
      label: 'Amount',
      localDisplay: formatMoney(local.amount || 0, local.currency),
      incomingDisplay: formatMoney(incoming.amount || 0, incoming.currency),
    })
  }
  if ((local.amountMax ?? null) !== (incoming.amountMax ?? null)) {
    diffs.push({
      field: 'amountMax',
      label: 'Max amount',
      localDisplay: local.amountMax != null ? formatMoney(local.amountMax, local.currency) : 'None',
      incomingDisplay: incoming.amountMax != null ? formatMoney(incoming.amountMax, incoming.currency) : 'None',
    })
  }
  if ((local.estimateMinNgn ?? null) !== (incoming.estimateMinNgn ?? null)) {
    diffs.push({
      field: 'estimateMinNgn',
      label: 'Estimate min (₦)',
      localDisplay: local.estimateMinNgn != null ? formatMoney(local.estimateMinNgn, 'NGN') : 'None',
      incomingDisplay: incoming.estimateMinNgn != null ? formatMoney(incoming.estimateMinNgn, 'NGN') : 'None',
    })
  }
  if ((local.estimateMaxNgn ?? null) !== (incoming.estimateMaxNgn ?? null)) {
    diffs.push({
      field: 'estimateMaxNgn',
      label: 'Estimate max (₦)',
      localDisplay: local.estimateMaxNgn != null ? formatMoney(local.estimateMaxNgn, 'NGN') : 'None',
      incomingDisplay: incoming.estimateMaxNgn != null ? formatMoney(incoming.estimateMaxNgn, 'NGN') : 'None',
    })
  }
  if ((local.note ?? '') !== (incoming.note ?? '')) {
    diffs.push({
      field: 'note',
      label: 'Note',
      localDisplay: local.note || 'None',
      incomingDisplay: incoming.note || 'None',
    })
  }
  if (Boolean(local.acquired) !== Boolean(incoming.acquired)) {
    diffs.push({
      field: 'acquired',
      label: 'Acquired',
      localDisplay: local.acquired ? 'Yes' : 'No',
      incomingDisplay: incoming.acquired ? 'Yes' : 'No',
    })
  }
  if (Boolean(local.included) !== Boolean(incoming.included)) {
    diffs.push({
      field: 'included',
      label: 'In plan',
      localDisplay: local.included ? 'Yes' : 'No',
      incomingDisplay: incoming.included ? 'Yes' : 'No',
    })
  }
  return diffs
}

function diffSettings(local: Settings, incoming: Settings): SettingDiff[] {
  const diffs: SettingDiff[] = []
  if (local.periodLabel !== incoming.periodLabel) {
    diffs.push({ key: 'periodLabel', label: 'Period label', localDisplay: local.periodLabel, incomingDisplay: incoming.periodLabel })
  }
  if (local.currency !== incoming.currency) {
    diffs.push({ key: 'currency', label: 'Currency', localDisplay: local.currency, incomingDisplay: incoming.currency })
  }
  if (local.currencySymbol !== incoming.currencySymbol) {
    diffs.push({ key: 'currencySymbol', label: 'Currency symbol', localDisplay: local.currencySymbol, incomingDisplay: incoming.currencySymbol })
  }
  if ((local.monthlyIncome || 0) !== (incoming.monthlyIncome || 0)) {
    diffs.push({
      key: 'monthlyIncome',
      label: 'Income',
      localDisplay: formatMoney(local.monthlyIncome || 0, local.currencySymbol),
      incomingDisplay: formatMoney(incoming.monthlyIncome || 0, incoming.currencySymbol),
    })
  }
  if ((local.savingsEnabled !== false) !== (incoming.savingsEnabled !== false)) {
    diffs.push({
      key: 'savingsEnabled',
      label: 'Savings enabled',
      localDisplay: local.savingsEnabled !== false ? 'On' : 'Off',
      incomingDisplay: incoming.savingsEnabled !== false ? 'On' : 'Off',
    })
  }
  if (local.savingsType !== incoming.savingsType) {
    diffs.push({
      key: 'savingsType',
      label: 'Savings type',
      localDisplay: local.savingsType === 'percent' ? 'Percentage' : 'Fixed',
      incomingDisplay: incoming.savingsType === 'percent' ? 'Percentage' : 'Fixed',
    })
  }
  if ((local.savingsValue || 0) !== (incoming.savingsValue || 0)) {
    diffs.push({
      key: 'savingsValue',
      label: 'Savings value',
      localDisplay: local.savingsType === 'percent' ? `${local.savingsValue}%` : formatMoney(local.savingsValue, local.currencySymbol),
      incomingDisplay: incoming.savingsType === 'percent' ? `${incoming.savingsValue}%` : formatMoney(incoming.savingsValue, incoming.currencySymbol),
    })
  }
  return diffs
}

export function diffFinanceState(local: FinanceState, incoming: FinanceState): FinanceDiff {
  const settingsDiffs = diffSettings(local.settings, incoming.settings)

  const localBillsById = new Map(local.bills.map((b) => [b.id, b]))
  const incomingBillsById = new Map(incoming.bills.map((b) => [b.id, b]))

  const billConflicts: ItemConflict<BillItem>[] = []
  const newBills: BillItem[] = []
  const localOnlyBills: BillItem[] = []
  let unchangedBillsCount = 0

  for (const inc of incoming.bills) {
    const loc = localBillsById.get(inc.id)
    if (!loc) {
      newBills.push(inc)
      continue
    }
    const changes = diffBill(loc, inc, local.settings.currencySymbol, incoming.settings.currencySymbol)
    if (changes.length === 0) {
      unchangedBillsCount++
    } else {
      billConflicts.push({ id: inc.id, local: loc, incoming: inc, changes })
    }
  }
  for (const loc of local.bills) {
    if (!incomingBillsById.has(loc.id)) {
      localOnlyBills.push(loc)
    }
  }

  const localWishById = new Map(local.wishlist.map((w) => [w.id, w]))
  const incomingWishById = new Map(incoming.wishlist.map((w) => [w.id, w]))

  const wishlistConflicts: ItemConflict<WishlistItem>[] = []
  const newWishlist: WishlistItem[] = []
  const localOnlyWishlist: WishlistItem[] = []
  let unchangedWishlistCount = 0

  for (const inc of incoming.wishlist) {
    const loc = localWishById.get(inc.id)
    if (!loc) {
      newWishlist.push(inc)
      continue
    }
    const changes = diffWishlist(loc, inc)
    if (changes.length === 0) {
      unchangedWishlistCount++
    } else {
      wishlistConflicts.push({ id: inc.id, local: loc, incoming: inc, changes })
    }
  }
  for (const loc of local.wishlist) {
    if (!incomingWishById.has(loc.id)) {
      localOnlyWishlist.push(loc)
    }
  }

  const hasChanges =
    settingsDiffs.length > 0 ||
    billConflicts.length > 0 ||
    newBills.length > 0 ||
    localOnlyBills.length > 0 ||
    wishlistConflicts.length > 0 ||
    newWishlist.length > 0 ||
    localOnlyWishlist.length > 0

  return {
    settingsDiffs,
    billConflicts,
    newBills,
    localOnlyBills,
    unchangedBillsCount,
    wishlistConflicts,
    newWishlist,
    localOnlyWishlist,
    unchangedWishlistCount,
    hasChanges,
  }
}

export function isIncomingFresher(localUpdatedAt?: string, incomingUpdatedAt?: string): boolean {
  const localMs = localUpdatedAt ? Date.parse(localUpdatedAt) : 0
  const incomingMs = incomingUpdatedAt ? Date.parse(incomingUpdatedAt) : 0
  if (Number.isNaN(localMs) || Number.isNaN(incomingMs)) return true
  if (incomingMs === localMs) return true
  return incomingMs > localMs
}

export function createInitialMergeChoices(diff: FinanceDiff, local?: FinanceState, incoming?: FinanceState): MergeChoices {
  const settingsIncoming = isIncomingFresher(local?.settings.updatedAt, incoming?.settings.updatedAt)
  const settingsUseIncoming: Record<string, boolean> = {}
  for (const s of diff.settingsDiffs) settingsUseIncoming[s.key] = settingsIncoming

  const billConflictChoice: Record<string, 'local' | 'incoming'> = {}
  for (const c of diff.billConflicts) {
    billConflictChoice[c.id] = isIncomingFresher(c.local.updatedAt, c.incoming.updatedAt) ? 'incoming' : 'local'
  }

  const includeNewBills: Record<string, boolean> = {}
  for (const b of diff.newBills) includeNewBills[b.id] = true

  const keepLocalOnlyBills: Record<string, boolean> = {}
  for (const b of diff.localOnlyBills) keepLocalOnlyBills[b.id] = true

  const wishlistConflictChoice: Record<string, 'local' | 'incoming'> = {}
  for (const c of diff.wishlistConflicts) {
    wishlistConflictChoice[c.id] = isIncomingFresher(c.local.updatedAt, c.incoming.updatedAt) ? 'incoming' : 'local'
  }

  const includeNewWishlist: Record<string, boolean> = {}
  for (const w of diff.newWishlist) includeNewWishlist[w.id] = true

  const keepLocalOnlyWishlist: Record<string, boolean> = {}
  for (const w of diff.localOnlyWishlist) keepLocalOnlyWishlist[w.id] = true

  return {
    settingsUseIncoming,
    billConflictChoice,
    includeNewBills,
    keepLocalOnlyBills,
    wishlistConflictChoice,
    includeNewWishlist,
    keepLocalOnlyWishlist,
  }
}

export function applyMergeSelection(
  local: FinanceState,
  incoming: FinanceState,
  diff: FinanceDiff,
  choices: MergeChoices,
): FinanceState {
  const nextSettings: Settings = { ...local.settings }
  for (const s of diff.settingsDiffs) {
    if (choices.settingsUseIncoming[s.key]) {
      Object.assign(nextSettings, { [s.key]: incoming.settings[s.key] })
    }
  }

  const incomingBillsMap = new Map(incoming.bills.map((b) => [b.id, b]))
  const nextBills: BillItem[] = []

  for (const loc of local.bills) {
    const inc = incomingBillsMap.get(loc.id)
    if (!inc) {
      if (choices.keepLocalOnlyBills[loc.id] !== false) {
        nextBills.push(loc)
      }
      continue
    }
    const choice = choices.billConflictChoice[loc.id]
    nextBills.push(choice === 'incoming' ? inc : loc)
  }

  const addedBills = diff.newBills.filter((b) => choices.includeNewBills[b.id] !== false)
  const mergedBills = [...addedBills, ...nextBills]

  const incomingWishMap = new Map(incoming.wishlist.map((w) => [w.id, w]))
  const nextWishlist: WishlistItem[] = []

  for (const loc of local.wishlist) {
    const inc = incomingWishMap.get(loc.id)
    if (!inc) {
      if (choices.keepLocalOnlyWishlist[loc.id] !== false) {
        nextWishlist.push(loc)
      }
      continue
    }
    const choice = choices.wishlistConflictChoice[loc.id]
    nextWishlist.push(choice === 'incoming' ? inc : loc)
  }

  const addedWishlist = diff.newWishlist.filter((w) => choices.includeNewWishlist[w.id] !== false)
  const mergedWishlist = [...addedWishlist, ...nextWishlist]

  return {
    version: 1,
    settings: nextSettings,
    bills: mergedBills,
    wishlist: mergedWishlist,
  }
}
