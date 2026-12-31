import type { ErrorCause } from '../types'
import { CAUSES, sumErrors } from '../lib/routine'

/** "Por que errei?": quantas das questões erradas caem em cada motivo. Opcional. */
export function CausePicker({ wrong, value, onChange }: { wrong: number; value: Partial<Record<ErrorCause, number>>; onChange: (v: Partial<Record<ErrorCause, number>>) => void }) {
  const left = wrong - sumErrors(value)
  const step = (c: ErrorCause, d: number) => {
    const n = Math.max(0, (value[c] ?? 0) + d)
    const next = { ...value, [c]: n }
    if (!n) delete next[c]
    onChange(next)
  }
  return (
    <div className="causes">
      <div className="row between">
        <span className="label">Por que errei?</span>
        <span className="xs" style={{ color: left < 0 ? 'var(--bad)' : 'var(--muted)' }}>
          {left < 0 ? `${-left} a mais que os erros` : left ? `${left} de ${wrong} sem motivo` : 'Tudo classificado'}
        </span>
      </div>
      {CAUSES.filter((c) => !c.old || value[c.v]).map((c) => (
        <div key={c.v} className="cause">
          <span className="grow small">{c.l}</span>
          <button type="button" className="btn sm" disabled={!value[c.v]} onClick={() => step(c.v, -1)} aria-label={`Menos: ${c.l}`}>−</button>
          <b>{value[c.v] ?? 0}</b>
          <button type="button" className="btn sm" disabled={left <= 0 || c.old} onClick={() => step(c.v, 1)} aria-label={`Mais: ${c.l}`}>+</button>
        </div>
      ))}
    </div>
  )
}
