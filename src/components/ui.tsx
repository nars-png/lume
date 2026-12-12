import { useEffect, type ReactNode } from 'react'
import { Icon } from './Icon'

export function Modal({ title, onClose, children, footer, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog">
        <div className="modal-h">
          <h2>{title}</h2>
          <button className="btn icon ghost" onClick={onClose} aria-label="Fechar">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  )
}

export function Bar({ pct, kind, color }: { pct: number; kind?: 'ok' | 'accent'; color?: string }) {
  return (
    <div className={'bar' + (kind ? ' ' + kind : '')}>
      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  )
}

export function PctTag({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="muted">—</span>
  return <span className={'tag ' + (pct >= 80 ? 'ok' : pct >= 60 ? 'warn' : 'bad')}>{pct}%</span>
}

export function SubjectChip({ name, color, size = 30 }: { name: string; color: string; size?: number }) {
  const ini = name
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return (
    <span className="chip" style={{ background: color, width: size, height: size }}>
      {ini || name.slice(0, 2).toUpperCase()}
    </span>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  )
}
