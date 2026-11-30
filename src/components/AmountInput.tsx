import { useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { Input } from './ui'
import { formatAmountInput, parseAmountInput } from '../lib/format'

function countSignificantChars(str: string, upTo: number): number {
  let count = 0
  for (let i = 0; i < Math.min(upTo, str.length); i++) {
    if (str[i] !== ',') count++
  }
  return count
}

function cursorPosForCount(formatted: string, targetCount: number): number {
  if (targetCount <= 0) return 0
  let count = 0
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] !== ',') count++
    if (count >= targetCount) return i + 1
  }
  return formatted.length
}

export function AmountInput({
  value,
  onValueChange,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: string
  onValueChange: (formatted: string) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const pendingCursor = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (pendingCursor.current !== null && inputRef.current) {
      const pos = pendingCursor.current
      pendingCursor.current = null
      inputRef.current.setSelectionRange(pos, pos)
    }
  }, [value])

  return (
    <Input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      value={value}
      onChange={(e) => {
        const raw = e.target.value
        const caret = e.target.selectionStart ?? raw.length
        const sigBefore = countSignificantChars(raw, caret)
        const formatted = formatAmountInput(raw)
        pendingCursor.current = cursorPosForCount(formatted, sigBefore)
        onValueChange(formatted)
      }}
      {...props}
    />
  )
}

export function NumericAmountInput({
  value,
  onNumericChange,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number
  onNumericChange: (next: number) => void
}) {
  const [text, setText] = useState(() => (value ? formatAmountInput(String(value)) : ''))

  useEffect(() => {
    if (parseAmountInput(text) !== value) {
      setText(value ? formatAmountInput(String(value)) : '')
    }
  }, [value, text])

  return (
    <AmountInput
      value={text}
      onValueChange={(formatted) => {
        setText(formatted)
        onNumericChange(parseAmountInput(formatted))
      }}
      {...props}
    />
  )
}
