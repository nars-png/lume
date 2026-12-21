import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'

export interface PickOption {
  value: string
  label: string
  /** prefixo (ex.: numeração do edital) */
  pre?: string
  depth?: number
  done?: boolean
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Lista suspensa do próprio Lume (substitui o <select> nativo, cuja lista aberta usa a fonte do
 * sistema no Firefox/Windows). Tem busca e, se `onCreate` for passado, cria um item novo com o texto digitado.
 */
export function Picker({
  value,
  options,
  onChange,
  placeholder,
  emptyLabel,
  disabled,
  onCreate,
  createLabel = 'Criar',
  searchPlaceholder = 'Buscar…',
  search,
  className,
  style,
  ariaLabel,
}: {
  value: string | null
  options: PickOption[]
  onChange: (v: string | null) => void
  placeholder: string
  /** rótulo da opção "nenhum" (valor null). Sem ele, não há opção vazia. */
  emptyLabel?: string
  disabled?: boolean
  onCreate?: (text: string) => void
  createLabel?: string
  searchPlaceholder?: string
  /** mostra a busca (padrão: listas com mais de 8 itens ou que criam item novo) */
  search?: boolean
  className?: string
  style?: CSSProperties
  ariaLabel?: string
}) {
  const withSearch = search ?? (!!onCreate || options.length > 8)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxH: number } | null>(null)

  const cur = options.find((o) => o.value === value)
  const text = q.trim()
  const shown = useMemo(() => {
    if (!text) return options
    const n = norm(text)
    return options.filter((o) => norm(`${o.pre ?? ''} ${o.label}`).includes(n))
  }, [options, text])
  const exact = options.some((o) => norm(o.label) === norm(text))
  const canCreate = !!onCreate && text.length > 1 && !exact
  type Item = { kind: 'empty' } | { kind: 'opt'; o: PickOption } | { kind: 'new' }
  const items: Item[] = [...(emptyLabel && !text ? [{ kind: 'empty' } as Item] : []), ...shown.map((o) => ({ kind: 'opt', o }) as Item), ...(canCreate ? [{ kind: 'new' } as Item] : [])]

  const place = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    const width = Math.max(r.width, Math.min(withSearch ? 460 : 300, window.innerWidth - 24))
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12))
    if (below >= 260 || below >= above) setPos({ left, width, top: r.bottom + 4, maxH: Math.min(380, below) })
    else setPos({ left, width, bottom: window.innerHeight - r.top + 4, maxH: Math.min(380, above) })
  }
  useLayoutEffect(() => {
    if (open) place()
  }, [open])
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false)
    }
    const re = () => place()
    document.addEventListener('mousedown', close)
    window.addEventListener('resize', re)
    window.addEventListener('scroll', re, true)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('resize', re)
      window.removeEventListener('scroll', re, true)
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const i = items.findIndex((it) => (it.kind === 'opt' ? it.o.value === value : it.kind === 'empty' && value == null))
    setHi(Math.max(0, i))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useEffect(() => setHi(text && canCreate && !shown.length ? items.length - 1 : 0), [text]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    list.current?.querySelector('.pk-o.hi')?.scrollIntoView({ block: 'nearest' })
  }, [hi, open])

  const pick = (it: Item | undefined) => {
    if (!it) return
    if (it.kind === 'empty') onChange(null)
    else if (it.kind === 'opt') onChange(it.o.value)
    else onCreate?.(text)
    setOpen(false)
    setQ('')
    btn.current?.focus()
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), setHi((h) => Math.min(items.length - 1, h + 1)))
    else if (e.key === 'ArrowUp') (e.preventDefault(), setHi((h) => Math.max(0, h - 1)))
    else if (e.key === 'Enter') (e.preventDefault(), pick(items[hi]))
    else if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), setOpen(false), btn.current?.focus())
  }

  let label: ReactNode = <span className="muted">{placeholder}</span>
  if (cur) label = <>{cur.pre && <span className="pk-pre">{cur.pre}</span>} {cur.label}</>
  else if (value == null && emptyLabel) label = emptyLabel

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={'in pk-btn' + (className ? ' ' + className : '')}
        style={style}
        aria-label={ariaLabel}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) (e.preventDefault(), setOpen(true))
        }}
      >
        <span className="pk-v">{label}</span>
        <Icon name="down" size={15} />
      </button>
      {open && pos &&
        createPortal(
          <div ref={list} className="pk-pop" style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }} onKeyDown={key}>
            {withSearch ? (
              <div className="pk-search">
                <Icon name="search" size={14} />
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={onCreate ? `${searchPlaceholder} ou digite um novo` : searchPlaceholder} />
              </div>
            ) : (
              <input className="pk-hidden" autoFocus readOnly aria-hidden tabIndex={-1} />
            )}
            <div className="pk-list" role="listbox">
              {items.map((it, i) => {
                const cls = 'pk-o' + (i === hi ? ' hi' : '')
                if (it.kind === 'empty')
                  return <button type="button" key="__empty" className={cls + (value == null ? ' sel' : '')} onMouseEnter={() => setHi(i)} onClick={() => pick(it)}>{emptyLabel}</button>
                if (it.kind === 'new')
                  return (
                    <button type="button" key="__new" className={cls + ' pk-new'} onMouseEnter={() => setHi(i)} onClick={() => pick(it)}>
                      <Icon name="plus" size={14} /> {createLabel} “{text}” <span className="tag pri">novo</span>
                    </button>
                  )
                const o = it.o
                return (
                  <button type="button" key={o.value} className={cls + (o.value === value ? ' sel' : '')} style={{ paddingLeft: 10 + (text ? 0 : (o.depth ?? 0) * 16) }} onMouseEnter={() => setHi(i)} onClick={() => pick(it)} title={o.label}>
                    {o.pre && <span className="pk-pre">{o.pre}</span>}
                    <span className="pk-l">{o.label}</span>
                    {o.done && <Icon name="check" size={13} className="pk-done" />}
                  </button>
                )
              })}
              {!items.length && <div className="pk-none small muted">Nada encontrado.</div>}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
