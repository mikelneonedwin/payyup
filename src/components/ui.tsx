import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '../lib/cn'

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-faint)]">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-[var(--text-muted)]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn('rounded-2xl border border-[var(--border)] bg-[var(--bg)] shadow-[var(--shadow)]', className)}>
      {children}
    </section>
  )
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-sm font-medium text-[var(--text)]">{title}</h2>
        {description && <p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function Stat({
  label,
  value,
  detail,
  tone = 'default',
}: {
  label: string
  value: string
  detail?: string
  tone?: 'default' | 'good' | 'warn' | 'danger'
}) {
  const toneClass = {
    default: 'text-[var(--text)]',
    good: 'text-[var(--success)]',
    warn: 'text-[var(--warn)]',
    danger: 'text-[var(--danger)]',
  }[tone]
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 shadow-[var(--shadow)]">
      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-faint)]">{label}</div>
      <div className={cn('mt-3 text-2xl font-semibold tracking-tight', toneClass)}>{value}</div>
      {detail && <div className="mt-2 text-xs text-[var(--text-muted)]">{detail}</div>}
    </div>
  )
}

export function Button({
  className,
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  const styles = {
    primary: 'bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90',
    secondary: 'border border-[var(--border-input)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-subtle)]',
    ghost: 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]',
    danger: 'border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30',
  }[variant]
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50',
        styles,
        className,
      )}
      {...props}
    />
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-[var(--border-input)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] transition-colors focus:border-[var(--text)] focus:ring-2 focus:ring-[var(--text)]/15 focus:outline-none',
        className,
      )}
      {...props}
    />
  )
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-[var(--border-input)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] transition-colors focus:border-[var(--text)] focus:ring-2 focus:ring-[var(--text)]/15 focus:outline-none',
        className,
      )}
      {...props}
    />
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-[var(--border-input)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] transition-colors focus:border-[var(--text)] focus:ring-2 focus:ring-[var(--text)]/15 focus:outline-none',
        className,
      )}
      {...props}
    />
  )
})

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">{label}</div>
      {children}
      {hint && <div className="mt-1.5 text-[11px] text-[var(--text-faint)]">{hint}</div>}
    </label>
  )
}

export function Badge({
  children,
  tone = 'default',
}: {
  children: ReactNode
  tone?: 'default' | 'good' | 'warn' | 'danger' | 'muted'
}) {
  const styles = {
    default: 'bg-[var(--bg-muted)] text-[var(--text-muted)]',
    good: 'bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-400',
    warn: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
    danger: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
    muted: 'bg-[var(--bg-subtle)] text-[var(--text-faint)]',
  }[tone]
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium', styles)}>
      {children}
    </span>
  )
}

export function Empty({ title, description }: { title: string; description?: string }) {
  return (
    <div className="px-5 py-10 text-center">
      <div className="text-sm font-medium text-[var(--text)]">{title}</div>
      {description && <div className="mt-1 text-xs text-[var(--text-muted)]">{description}</div>}
    </div>
  )
}
