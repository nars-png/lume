import { useEffect, type ReactNode } from 'react'
import { Icon } from './Icon'
import { fmtRel } from '../lib/relevance'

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

/** Acertos/total com balão de detalhes ao passar o mouse (ou tocar) e coroa de domínio acima de 90%. */
export function QStat({ right, total, compact }: { right: number; total: number; compact?: boolean }) {
  if (!total) return <span className="muted">—</span>
  const pct = Math.round((100 * right) / total)
  const exact = (100 * right) / total
  const master = exact > 90
  return (
    <span className="qstat" tabIndex={0}>
      {!compact && <span className="qn">{right}/{total}</span>} <PctTag pct={pct} />
      {master && (
        <span className="crown" aria-label="Domínio">
          <Icon name="crown" size={13} />
          <span className="tip tip-sm">Domínio: acima de 90% de acerto</span>
        </span>
      )}
      <span className="tip">
        <span className="ok-t">Acertos</span><b>{right}</b>
        <span className="bad-t">Erros</span><b>{total - right}</b>
        <span className="sep" />
        <span>Total</span><b>{total}</b>
        <span>Aproveitamento</span><b>{pct}%</b>
      </span>
    </span>
  )
}

/** Relevância do tópico no plano (Pareto): chamas pela faixa e a % das questões, com balão explicando. */
export function RelChip({ value, tier, source, unit = 'das questões' }: { value: number | null; tier: 0 | 1 | 2 | 3 | null; source?: string; unit?: string }) {
  if (value == null || tier == null) return <span className="muted">—</span>
  const label = tier === 3 ? 'Muito cobrado' : tier === 2 ? 'Cobrado' : tier === 1 ? 'Pouco cobrado' : 'Não caiu'
  const pct = fmtRel(value)
  return (
    <span className={'rel t' + tier} tabIndex={0} aria-label={`${label}: ${pct} ${unit}`}>
      <span className="fl">
        {[1, 2, 3].map((i) => <Icon key={i} name="flame" size={12} className={i <= tier ? 'on' : ''} />)}
      </span>
      <span className="rp">{pct}</span>
      <span className="tip">
        <b>{label}</b>
        <span>{tier === 0 ? 'Nenhuma questão nas provas analisadas.' : `${pct} ${unit} nas provas anteriores.`}</span>
        <span className="xs">{tier === 3 ? `Está entre os tópicos que somam 50% ${unit}.` : tier === 2 ? `Está entre os tópicos que somam 80% ${unit}.` : tier === 1 ? 'Fica nos 20% restantes: estude depois dos mais cobrados.' : 'Deixe para o pós-edital ou a reta final.'}</span>
        {source && <span className="xs src">{source}</span>}
      </span>
    </span>
  )
}
