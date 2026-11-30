import { useEffect, useState } from 'react'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import {
  Check,
  LayoutDashboard,
  Link2,
  Moon,
  Settings2,
  Sun,
  Wallet,
} from 'lucide-react'
import { useTheme } from '../../store/theme'
import { useFinance } from '../../store/finance'
import { buildSyncUrl, decodeSyncState } from '../../lib/sync'
import { SyncTransferModal } from '../SyncTransferModal'
import { cn } from '../../lib/cn'
import type { FinanceState } from '../../types'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/wishlist', label: 'Wishlist', icon: Wallet },
  { to: '/settings', label: 'Settings', icon: Settings2 },
] as const

export function AppShell() {
  const { isDark, toggleTheme } = useTheme()
  const { state, replaceState } = useFinance()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [copiedSync, setCopiedSync] = useState(false)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [incomingSync, setIncomingSync] = useState<FinanceState | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const raw = params.get('sync')
    if (!raw) return
    let cancelled = false
    decodeSyncState(raw).then((decoded) => {
      if (cancelled) return
      if (decoded) {
        setIncomingSync(decoded)
        setSyncError(null)
      } else {
        setIncomingSync(null)
        setSyncError('The sync link is invalid or corrupted.')
      }
      setSyncModalOpen(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const clearSyncParam = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete('sync')
    window.history.replaceState({}, '', url.pathname + url.search + url.hash)
  }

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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] border-r border-[var(--border-subtle)] bg-[var(--bg)] lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-3 px-6">
          <img src="/icon.png" alt="Payyup" className="h-8 w-8 rounded-lg object-cover" />
          <div>
            <div className="text-[15px] font-semibold tracking-tight">Payyup</div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-faint)]">Finance</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = pathname === item.to
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition-colors',
                  active
                    ? 'bg-[var(--bg-muted)] text-[var(--text)] font-medium'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]',
                )}
              >
                <Icon className={cn('h-4 w-4', active ? 'text-[var(--text)]' : 'text-[var(--text-faint)]')} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="space-y-1 border-t border-[var(--border-subtle)] p-3">
          <button
            type="button"
            onClick={handleCopySyncLink}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
            aria-label="Copy sync link"
          >
            {copiedSync ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Link2 className="h-4 w-4 text-[var(--text-faint)]" />}
            <span>{copiedSync ? 'Sync link copied' : 'Copy sync link'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4 text-[var(--text-faint)]" /> : <Moon className="h-4 w-4 text-[var(--text-faint)]" />}
            <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </aside>

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg)_95%,transparent)] backdrop-blur-md lg:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <img src="/icon.png" alt="Payyup" className="h-7 w-7 rounded-lg object-cover" />
              <span className="text-sm font-semibold tracking-tight">Payyup</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopySyncLink}
                className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                aria-label="Copy sync link"
              >
                {copiedSync ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Link2 className="h-4 w-4" />}
                <span>{copiedSync ? 'Copied' : 'Sync'}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = pathname === item.to
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs transition-colors',
                    active
                      ? 'bg-[var(--bg-muted)] text-[var(--text)] font-medium'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          <Outlet />
        </main>
      </div>

      {syncModalOpen && (
        <SyncTransferModal
          localState={state}
          incomingState={incomingSync}
          error={syncError}
          onReplace={(next) => {
            replaceState(next)
            clearSyncParam()
            setSyncModalOpen(false)
          }}
          onMerge={(next) => {
            replaceState(next)
            clearSyncParam()
            setSyncModalOpen(false)
          }}
          onClose={() => {
            clearSyncParam()
            setSyncModalOpen(false)
          }}
        />
      )}
    </div>
  )
}
