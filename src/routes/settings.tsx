import { useState } from 'react'
import { Check, Link2, RotateCcw, Trash2 } from 'lucide-react'
import { Button, Card, CardHeader, Field, Input, PageHeader, Select } from '../components/ui'
import { NumericAmountInput } from '../components/AmountInput'
import { currencySymbol, formatMoney } from '../lib/format'
import { savingsAmount } from '../lib/calc'
import { buildSyncUrl } from '../lib/sync'
import { useFinance } from '../store/finance'
import { cn } from '../lib/cn'
import type { CurrencyCode, SavingsType } from '../types'

export function SettingsPage() {
  const { state, settings, bills, updateSettings, clearBills, resetToDefaults } = useFinance()
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [copiedSync, setCopiedSync] = useState(false)
  const savingsEnabled = settings.savingsEnabled !== false
  const savings = savingsAmount(state)

  const handleCopySyncLink = async () => {
    try {
      const url = await buildSyncUrl(state)
      await navigator.clipboard.writeText(url)
      setCopiedSync(true)
      setTimeout(() => setCopiedSync(false), 2500)
    } catch {
      const url = await buildSyncUrl(state).catch(() => null)
      if (url) window.prompt('Copy this sync link:', url)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Customize your income, savings target, currency, and period. Nothing here is fixed."
      />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Plan settings" description="These values drive the dashboard calculations." />
          <div className="space-y-5 px-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Period label" hint="e.g. Monthly, November, Payday">
                <Input
                  value={settings.periodLabel}
                  onChange={(e) => updateSettings({ periodLabel: e.target.value })}
                  placeholder="Monthly"
                />
              </Field>
              <Field label="Currency">
                <Select
                  value={settings.currency}
                  onChange={(e) => {
                    const code = e.target.value as CurrencyCode
                    updateSettings({ currency: code, currencySymbol: currencySymbol(code) })
                  }}
                >
                  <option value="NGN">NGN (₦)</option>
                  <option value="USD">USD ($)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Currency symbol" hint="Shown in amounts">
                <Input
                  value={settings.currencySymbol}
                  onChange={(e) => updateSettings({ currencySymbol: e.target.value })}
                  placeholder="₦"
                />
              </Field>
              <Field label={`Income (${settings.currencySymbol})`} hint="How much comes in this period">
                <NumericAmountInput
                  value={settings.monthlyIncome}
                  onNumericChange={(monthlyIncome) => updateSettings({ monthlyIncome })}
                  placeholder="0"
                />
              </Field>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[var(--text)]">Savings target</div>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {savingsEnabled ? 'Savings are included in your dashboard calculations.' : 'Savings are turned off and won\'t appear in calculations.'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={savingsEnabled}
                  aria-label="Enable savings target"
                  onClick={() => updateSettings({ savingsEnabled: !savingsEnabled })}
                  className={cn(
                    'inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors',
                    savingsEnabled ? 'border-[var(--text)] bg-[var(--text)]' : 'border-[var(--border-input)] bg-[var(--bg-muted)]',
                  )}
                >
                  <span
                    className={cn(
                      'block h-[18px] w-[18px] rounded-full shadow-sm transition-transform',
                      savingsEnabled
                        ? 'translate-x-5 bg-[var(--bg)]'
                        : 'translate-x-0 bg-white ring-1 ring-black/15 dark:bg-neutral-300 dark:ring-0',
                    )}
                  />
                </button>
              </div>

              {savingsEnabled && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Savings target type">
                    <Select
                      value={settings.savingsType}
                      onChange={(e) => updateSettings({ savingsType: e.target.value as SavingsType })}
                    >
                      <option value="percent">Percentage of income</option>
                      <option value="fixed">Fixed amount</option>
                    </Select>
                  </Field>
                  <Field label={settings.savingsType === 'percent' ? 'Savings percent' : `Savings amount (${settings.currencySymbol})`}>
                    <NumericAmountInput
                      value={settings.savingsValue}
                      onNumericChange={(savingsValue) => updateSettings({ savingsValue })}
                      placeholder="0"
                    />
                  </Field>
                </div>
              )}
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Current plan" description="A quick summary of your settings." />
            <div className="space-y-3 px-5 py-4 text-sm">
              <SummaryRow label="Income" value={formatMoney(settings.monthlyIncome, settings.currencySymbol)} />
              <SummaryRow label="Savings" value={savingsEnabled ? formatMoney(savings, settings.currencySymbol) : 'Off'} />
              {savingsEnabled && (
                <SummaryRow
                  label="Target mode"
                  value={settings.savingsType === 'percent' ? `${settings.savingsValue}% of income` : 'Fixed amount'}
                />
              )}
              <SummaryRow label="Currency" value={`${settings.currency} (${settings.currencySymbol})`} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Sync between devices" description="Copy a link containing all your bills, wishlist, and settings to transfer or merge on another device." />
            <div className="px-5 py-4">
              <Button variant="secondary" onClick={handleCopySyncLink}>
                {copiedSync ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Link2 className="h-4 w-4" />}
                {copiedSync ? 'Sync link copied' : 'Copy sync link'}
              </Button>
            </div>
          </Card>

          <Card className="border-red-200 dark:border-red-900/40">
            <CardHeader title="Clear & reset" description="Clear just your bills list, or completely reset everything back to defaults." />
            <div className="space-y-3 px-5 py-4">
              <div>
                {!confirmClear ? (
                  <Button variant="secondary" disabled={bills.length === 0} onClick={() => setConfirmClear(true)}>
                    <Trash2 className="h-4 w-4" /> Clear bills
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="danger"
                      onClick={() => {
                        clearBills()
                        setConfirmClear(false)
                      }}
                    >
                      Confirm clear bills
                    </Button>
                    <Button variant="secondary" onClick={() => setConfirmClear(false)}>Cancel</Button>
                  </div>
                )}
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3">
                {!confirmReset ? (
                  <Button variant="danger" onClick={() => setConfirmReset(true)}>
                    <RotateCcw className="h-4 w-4" /> Reset everything
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="danger"
                      onClick={() => {
                        resetToDefaults()
                        setConfirmReset(false)
                      }}
                    >
                      Confirm reset
                    </Button>
                    <Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancel</Button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[var(--text-muted)]">{label}</span>
      <span className="font-medium tabular-nums text-[var(--text)]">{value}</span>
    </div>
  )
}
