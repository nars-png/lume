import { useEffect, useRef, useState } from 'react'
import { completeTime, maskTime } from '../lib/date'

/**
 * Campo de hora do Lume, sempre em 24 horas (o nativo mostra AM/PM se o navegador ou o sistema estiver em inglês).
 * `value` e `onChange` usam HH:MM; '' = sem hora. Hora pela metade é completada ao sair do campo (9 vira 09:00).
 */
export function TimeField({ value, onChange, ariaLabel }: { value: string; onChange: (hhmm: string) => void; ariaLabel?: string }) {
  const [text, setText] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (document.activeElement !== input.current) setText(value)
  }, [value])
  const change = (raw: string) => {
    const next = maskTime(raw, text)
    setText(next)
    const full = next.length === 5 ? completeTime(next) : ''
    if (full !== value) onChange(full)
  }
  const blur = () => {
    const full = completeTime(text)
    setText(full)
    if (full !== value) onChange(full)
  }
  return (
    <input ref={input} className="in" type="text" inputMode="numeric" autoComplete="off" placeholder="hh:mm" aria-label={ariaLabel} style={{ fontVariantNumeric: 'tabular-nums' }}
      value={text} onChange={(e) => change(e.target.value)} onFocus={(e) => e.target.select()} onBlur={blur} onKeyDown={(e) => e.key === 'Enter' && blur()} />
  )
}
