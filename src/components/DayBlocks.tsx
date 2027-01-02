import { useEffect, useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { useStore } from '../store'
import { Icon } from './Icon'
import { Modal } from './ui'
import { TimeField } from './TimeField'
import { fmtMin, toISO } from '../lib/date'
import { hm } from '../lib/agenda'
import { minutesOf } from '../lib/reminders'
import { dayOf, doneByBlock, endOf, isTracked, KIND, KINDS, logsOn, nowAndNext, place } from '../lib/dayRoutine'
import type { DayBlock } from '../types'

/** data e minuto de agora, atualizados sozinhos */
export function useNow() {
  const read = () => {
    const d = new Date()
    return { date: toISO(d), min: d.getHours() * 60 + d.getMinutes() }
  }
  const [now, setNow] = useState(read)
  useEffect(() => {
    const id = setInterval(() => setNow((p) => { const n = read(); return n.min === p.min && n.date === p.date ? p : n }), 5000)
    return () => clearInterval(id)
  }, [])
  return now
}

export const KindChip = ({ kind, size = 34 }: { kind: DayBlock['kind']; size?: number }) => (
  <span className="k-chip" style={{ background: KIND[kind].color, width: size, height: size }}><Icon name={KIND[kind].icon} size={size * 0.55} /></span>
)

/** Quanto falta do bloco atual e o que vem depois. */
function useNowText(blocks: DayBlock[], min: number) {
  const { now, next } = nowAndNext(blocks, min)
  const left = now ? (endOf(now) - min + 1440) % 1440 : 0
  return { now, next, left }
}

export function NowBlock({ blocks, min, children }: { blocks: DayBlock[]; min: number; children?: React.ReactNode }) {
  const { now, next, left } = useNowText(blocks, min)
  return (
    <div className="rt-now">
      {now ? <KindChip kind={now.kind} size={46} /> : <span className="k-chip" style={{ width: 46, height: 46, background: 'var(--k-neutro)' }}><Icon name="clock" size={25} /></span>}
      <div className="grow">
        <div className="label">Agora, {hm(min)}</div>
        <div className="rt-now-t">{now ? now.title || KIND[now.kind].l : 'Tempo livre'}</div>
        <div className="small muted">
          {now ? <>até {hm(endOf(now))}, faltam {fmtMin(left)}</> : next ? <>até {hm(next.start)}</> : 'o dia terminou'}
          {next && <> · depois: <b>{next.title || KIND[next.kind].l}</b></>}
        </div>
      </div>
      {children}
    </div>
  )
}

/** Cartão do Início: só aparece depois que ela escolhe o começo da rotina. */
export function RoutineNowCard() {
  const data = useData()
  const go = useUI((s) => s.go)
  const now = useNow()
  if (!data.settings.dayStart) return null
  const { blocks } = dayOf(data, now.date)
  return (
    <div className="card">
      <NowBlock blocks={blocks} min={now.min}>
        <button className="btn sm ghost" onClick={() => go('rotina')}>Rotina <Icon name="right" size={14} /></button>
      </NowBlock>
    </div>
  )
}

/** O dia numa linha: o planejado em cima e, com `done`, o feito embaixo. */
export function DayStrip({ blocks, done, nowMin }: { blocks: DayBlock[]; done?: Map<string, number>; nowMin?: number }) {
  const day = blocks.filter((b) => b.kind !== 'sono')
  if (!day.length) return null
  const from = Math.floor(Math.min(...day.map((b) => b.start)) / 60) * 60
  const to = Math.ceil(Math.max(...day.map(endOf)) / 60) * 60
  const pct = (m: number) => (100 * m) / (to - from)
  const hours = Array.from({ length: Math.floor((to - from) / 180) + 1 }, (_, i) => from + i * 180)
  const tip = (b: DayBlock) => `${b.title || KIND[b.kind].l}\n${hm(b.start)} às ${hm(endOf(b))}${done && isTracked(b.kind) ? `, feito ${fmtMin(done.get(b.id) ?? 0)}` : ''}`
  return (
    <div className={'rt-strip' + (done ? '' : ' mini')}>
      {done && <span className="xs muted">Planejado</span>}
      <div className="rt-track">
        {day.map((b) => (
          <i key={b.id} title={tip(b)} style={{ left: `${pct(b.start - from)}%`, width: `calc(${pct(b.min)}% - 2px)`, background: KIND[b.kind].color }}>
            {done && b.min >= 60 && <Icon name={KIND[b.kind].icon} size={14} />}
          </i>
        ))}
      </div>
      {done && <span className="xs muted">Feito</span>}
      {done && (
        <div className="rt-track slim">
          {day.filter((b) => isTracked(b.kind)).map((b) => (
            <i key={b.id} className="slot" title={tip(b)} style={{ left: `${pct(b.start - from)}%`, width: `calc(${pct(b.min)}% - 2px)` }}>
              <em style={{ width: `${Math.min(100, (100 * (done.get(b.id) ?? 0)) / b.min)}%`, background: KIND[b.kind].color }} />
            </i>
          ))}
          {nowMin != null && nowMin > from && nowMin < to && <b className="rt-mark" style={{ left: `${pct(nowMin - from)}%` }} />}
        </div>
      )}
      {done && <span />}
      {done && <div className="rt-hours xs muted">{hours.map((h) => <span key={h} style={{ left: `${pct(h - from)}%` }}>{Math.floor(h / 60)}h</span>)}</div>}
    </div>
  )
}

function Minutes({ value, onChange, label, max = 720, min = 0 }: { value: number; onChange: (n: number) => void; label: string; max?: number; min?: number }) {
  const set = (n: number) => onChange(Math.max(min, Math.min(max, n)))
  return (
    <div className="rt-step" role="group" aria-label={label}>
      <button className="btn icon" onClick={() => set(value - 15)} aria-label="Menos 15 minutos">−</button>
      <b>{fmtMin(value)}</b>
      <button className="btn icon" onClick={() => set(value + 15)} aria-label="Mais 15 minutos"><Icon name="plus" size={16} /></button>
    </div>
  )
}

/** Criar ou ajustar um bloco. `onSave` recebe o dia inteiro já reencaixado. */
export function BlockForm({ block, blocks, isNew, mark, nowMin, studied, onSave, onClose }: {
  block: DayBlock
  blocks: DayBlock[]
  isNew?: boolean
  /** permite marcar o que foi feito (dia de hoje ou passado) */
  mark?: boolean
  nowMin?: number
  studied?: number
  onSave: (next: DayBlock[]) => void
  onClose: () => void
}) {
  const [b, setB] = useState(block)
  const [time, setTime] = useState(hm(block.start))
  const up = (p: Partial<DayBlock>) => setB((x) => ({ ...x, ...p }))
  const next = useMemo(() => {
    if (!time) return null
    const full = { ...b, start: minutesOf(time), title: b.title.trim() || KIND[b.kind].l }
    if (!isTracked(full.kind) || full.kind === 'estudo') delete full.done
    return place(blocks, full)
  }, [b, time, blocks])
  // o que muda nos outros blocos, para ela ver antes de salvar
  const moved = (next ?? []).filter((x) => x.id !== b.id && blocks.some((o) => o.id === x.id && (o.start !== x.start || o.min !== x.min)))
  return (
    <Modal
      title={isNew ? 'Novo bloco' : 'Ajustar bloco'}
      onClose={onClose}
      footer={
        <>
          {!isNew && <button className="btn ghost" style={{ marginRight: 'auto', color: 'var(--bad)' }} onClick={() => onSave(blocks.filter((x) => x.id !== b.id))}><Icon name="trash" size={15} /> Tirar</button>}
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!next} onClick={() => next && onSave(next)}>Salvar</button>
        </>
      }
    >
      <div className="rt-kinds">
        {KINDS.map((k) => (
          <button key={k.v} className={b.kind === k.v ? 'on' : ''} aria-pressed={b.kind === k.v} onClick={() => up({ kind: k.v })}>
            <KindChip kind={k.v} size={24} /> {k.l}
          </button>
        ))}
      </div>
      <label className="field"><span>Nome</span><input className="in" placeholder={KIND[b.kind].l} value={b.title} onChange={(e) => up({ title: e.target.value })} /></label>
      <div className="row wrap" style={{ alignItems: 'flex-end', gap: 16 }}>
        <label className="field" style={{ width: 110 }}><span>Começa às</span><TimeField value={time} onChange={setTime} /></label>
        <div className="field"><span>Duração</span><Minutes label="Duração" value={b.min} min={15} onChange={(min) => up({ min })} /></div>
        {nowMin != null && <button className="btn" onClick={() => setTime(hm(nowMin - (nowMin % 5)))}><Icon name="play" size={14} /> Começar agora</button>}
      </div>
      {mark && b.kind === 'estudo' && <div className="small muted">Feito: <b>{fmtMin(studied ?? 0)}</b>. Este tempo vem dos seus registros de estudo.</div>}
      {mark && isTracked(b.kind) && b.kind !== 'estudo' && (
        <div className="field">
          <span>Quanto você fez</span>
          <div className="row wrap">
            <Minutes label="Tempo feito" value={b.done ?? 0} onChange={(done) => up({ done })} />
            <button className="btn sm" onClick={() => up({ done: b.min })}>Tudo</button>
            <button className="btn sm" onClick={() => up({ done: 0 })}>Não rolou</button>
            {b.done != null && <button className="btn sm ghost" onClick={() => up({ done: undefined })}>Desmarcar</button>}
          </div>
        </div>
      )}
      {!next && <div className="small" style={{ color: 'var(--bad)' }}>{time ? 'Assim o dia passa da meia-noite. Comece mais cedo ou encurte o bloco.' : 'Escolha a hora de começar.'}</div>}
      {moved.length > 0 && (
        <div className="shared-note" style={{ flexDirection: 'column', gap: 2 }}>
          <b>O resto do dia se ajusta:</b>
          {moved.map((x) => <span key={x.id}>{x.title}: {hm(x.start)} às {hm(endOf(x))} ({fmtMin(x.min)})</span>)}
        </div>
      )}
    </Modal>
  )
}

export function useDayDone(date: string, blocks: DayBlock[]) {
  const logs = useStore((s) => s.logs)
  return useMemo(() => {
    const on = logsOn({ logs }, date)
    return { logs: on, done: doneByBlock(blocks, on) }
  }, [logs, date, blocks])
}
