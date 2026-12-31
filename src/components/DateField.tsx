import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { addDays, addMonths, fmtDate, maskDate, monthYear, parseBR, parseISO, today, WEEKDAYS } from '../lib/date'

const W = 296
const H = 348

/**
 * Campo de data do Lume, sempre em dia/mês/ano. Use este em vez do campo de data nativo do navegador, que
 * mostra a data no formato do idioma do navegador ou do sistema (mês/dia/ano em inglês) sem que o site possa mudar isso.
 * `value` e `onChange` usam AAAA-MM-DD, como o resto do app; data incompleta ou inexistente chega como ''.
 */
export function DateField({ value, onChange, min, max, ariaLabel }: { value: string; onChange: (iso: string) => void; min?: string; max?: string; ariaLabel?: string }) {
  const [text, setText] = useState(value ? fmtDate(value, true) : '')
  const [open, setOpen] = useState(false)
  const [cur, setCur] = useState(value || today())
  const [pos, setPos] = useState({ left: 0, top: 0 })
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const fresh = useRef(false)

  // data trocada por fora (botões "Amanhã", "Voltar hoje"...); o texto em digitação fica como está
  useEffect(() => {
    const typing = document.activeElement === input.current && !!text && !parseBR(text)
    if (value && value !== parseBR(text)) !typing && setText(fmtDate(value, true))
    else if (!value && parseBR(text)) setText('')
    if (value) setCur(value)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const allowed = (d: string) => (!min || d >= min) && (!max || d <= max)
  const typed = parseBR(text)
  const hint = !text ? '' : !typed ? (text.length >= 10 ? 'Essa data não existe. Use dia/mês/ano.' : 'Complete a data: dia/mês/ano.') : min && typed < min ? `Escolha a partir de ${fmtDate(min, true)}.` : max && typed > max ? `Escolha até ${fmtDate(max, true)}.` : ''
  const [left, setLeft] = useState(false)

  const change = (raw: string) => {
    const next = maskDate(raw, text)
    setText(next)
    setLeft(false)
    const iso = parseBR(next)
    if (iso) setCur(iso)
    if (iso !== value) onChange(iso)
  }
  const blur = () => {
    setLeft(true)
    const iso = parseBR(text, true)
    if (iso) {
      setText(fmtDate(iso, true))
      if (iso !== value) onChange(iso)
    } else if (value) setText(fmtDate(value, true)) // o formulário manteve a data anterior: mostra a que vale
  }
  const pick = (d: string) => {
    if (!allowed(d)) return
    setText(fmtDate(d, true))
    if (d !== value) onChange(d)
    setOpen(false)
    if (!matchMedia('(pointer: coarse)').matches) input.current?.focus()
  }

  const place = () => {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    const below = r.bottom + 4
    const top = below + H <= innerHeight - 8 ? below : r.top - 4 - H >= 8 ? r.top - 4 - H : Math.max(8, innerHeight - H - 8)
    setPos({ top, left: Math.max(8, Math.min(r.left, innerWidth - W - 8)) })
  }
  useLayoutEffect(() => {
    if (open) place()
  }, [open])
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (!pop.current?.contains(e.target as Node) && !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('focusin', close)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('focusin', close)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  const focusDay = () => requestAnimationFrame(() => pop.current?.querySelector<HTMLButtonElement>('.dt-d.cur')?.focus())
  const show = () => {
    setCur(typed || value || (allowed(today()) ? today() : min ?? max ?? today()))
    setOpen(true)
  }
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return
    e.preventDefault()
    e.stopPropagation() // fecha só o calendário, não a janela em volta
    setOpen(false)
    input.current?.focus()
  }
  const dayKey = (e: KeyboardEvent) => {
    const move: Record<string, () => string> = {
      ArrowLeft: () => addDays(cur, -1), ArrowRight: () => addDays(cur, 1), ArrowUp: () => addDays(cur, -7), ArrowDown: () => addDays(cur, 7),
      PageUp: () => addMonths(cur, -1), PageDown: () => addMonths(cur, 1),
    }
    if (!move[e.key]) return
    e.preventDefault()
    setCur(move[e.key]())
    focusDay()
  }

  const month1 = cur.slice(0, 8) + '01'
  const first = addDays(month1, -parseISO(month1).getDay()) // domingo, como no Calendário
  const t = today()
  return (
    <div className="dt" ref={box} onKeyDown={esc}>
      <input
        ref={input}
        className="in"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        aria-label={ariaLabel}
        aria-invalid={(left && !!hint) || undefined}
        value={text}
        onChange={(e) => change(e.target.value)}
        onFocus={(e) => { fresh.current = true; e.target.select() }}
        onMouseUp={(e) => {
          // o clique que entra no campo seleciona a data toda, pronta para digitar outra
          const el = e.currentTarget
          if (fresh.current && el.selectionStart === el.selectionEnd) el.select()
          fresh.current = false
        }}
        onClick={() => !open && matchMedia('(pointer: fine)').matches && show()}
        onBlur={blur}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), !open && show(), focusDay())
          else if (e.key === 'Enter' || e.key === 'Tab') setOpen(false)
        }}
      />
      <button type="button" className="dt-b" aria-label="Abrir calendário" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())}>
        <Icon name="calendar" size={16} />
      </button>
      {left && hint && <span className="dt-hint" role="alert">{hint}</span>}
      {open &&
        createPortal(
          <div ref={pop} className="dt-pop" role="dialog" aria-label="Escolher data" style={{ ...pos, width: W }} onKeyDown={esc} onMouseDown={(e) => e.preventDefault()}>
            <div className="dt-h">
              <button type="button" className="btn icon ghost" aria-label="Mês anterior" onClick={() => setCur(addMonths(cur, -1))}><Icon name="left" size={16} /></button>
              <b>{monthYear(cur)}</b>
              <button type="button" className="btn icon ghost" aria-label="Próximo mês" onClick={() => setCur(addMonths(cur, 1))}><Icon name="right" size={16} /></button>
            </div>
            <div className="dt-g" onKeyDown={dayKey}>
              {WEEKDAYS.map((w) => <span key={w} className="dt-w">{w}</span>)}
              {Array.from({ length: 42 }, (_, i) => addDays(first, i)).map((d) => (
                <button
                  type="button"
                  key={d}
                  className={'dt-d' + (d.slice(0, 7) !== cur.slice(0, 7) ? ' out' : '') + (d === t ? ' today' : '') + (d === value ? ' sel' : '') + (d === cur ? ' cur' : '')}
                  aria-disabled={!allowed(d) || undefined}
                  aria-label={fmtDate(d, true)}
                  aria-pressed={d === value}
                  tabIndex={d === cur ? 0 : -1}
                  onClick={() => pick(d)}
                >
                  {parseISO(d).getDate()}
                </button>
              ))}
            </div>
            <div className="dt-f"><button type="button" className="btn sm ghost" disabled={!allowed(t)} onClick={() => pick(t)}>Hoje</button></div>
          </div>,
          document.body
        )}
    </div>
  )
}
