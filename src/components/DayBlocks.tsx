import { useEffect, useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { useStore, uid } from '../store'
import { Icon } from './Icon'
import { Modal } from './ui'
import { TimeField } from './TimeField'
import { fmtMin, toISO } from '../lib/date'
import { hm } from '../lib/agenda'
import { minutesOf } from '../lib/reminders'
import { dayOf, doneByBlock, ACT_COLORS, ACT_ICONS, endOf, kindsOf, logsOn, nowAndNext, place, takeOver } from '../lib/dayRoutine'
import type { Activity, DayBlock } from '../types'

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

/** os tipos de bloco do Lume mais as atividades dela */
export function useKinds() {
  const activities = useStore((s) => s.activities)
  return useMemo(() => kindsOf(activities), [activities])
}

export function KindChip({ kind, size = 34 }: { kind: string; size?: number }) {
  const k = useKinds().of(kind)
  return <span className="k-chip" style={{ background: k.color, width: size, height: size }}><Icon name={k.icon} size={size * 0.55} /></span>
}

/** Quanto falta do bloco atual e o que vem depois. */
function useNowText(blocks: DayBlock[], min: number) {
  const { now, next } = nowAndNext(blocks, min)
  const left = now ? (endOf(now) - min + 1440) % 1440 : 0
  return { now, next, left }
}

export function NowBlock({ blocks, min, children }: { blocks: DayBlock[]; min: number; children?: React.ReactNode }) {
  const { now, next, left } = useNowText(blocks, min)
  const kinds = useKinds()
  return (
    <div className="rt-now">
      {now ? <KindChip kind={now.kind} size={46} /> : <span className="k-chip" style={{ width: 46, height: 46, background: 'var(--k-neutro)' }}><Icon name="clock" size={25} /></span>}
      <div className="grow">
        <div className="label">Agora, {hm(min)}</div>
        <div className="rt-now-t">{now ? now.title || kinds.of(now.kind).l : 'Tempo livre'}</div>
        <div className="small muted">
          {now ? <>até {hm(endOf(now))}, faltam {fmtMin(left)}</> : next ? <>até {hm(next.start)}</> : 'o dia terminou'}
          {next && <> · depois: <b>{next.title || kinds.of(next.kind).l}</b></>}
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
  const kinds = useKinds()
  const day = blocks.filter((b) => b.kind !== 'sono')
  if (!day.length) return null
  const from = Math.floor(Math.min(...day.map((b) => b.start)) / 60) * 60
  const to = Math.ceil(Math.max(...day.map(endOf)) / 60) * 60
  const pct = (m: number) => (100 * m) / (to - from)
  const hours = Array.from({ length: Math.floor((to - from) / 180) + 1 }, (_, i) => from + i * 180)
  const tip = (b: DayBlock) => `${b.title || kinds.of(b.kind).l}\n${hm(b.start)} às ${hm(endOf(b))}${done && kinds.of(b.kind).tracked ? `, feito ${fmtMin(done.get(b.id) ?? 0)}` : ''}`
  return (
    <div className={'rt-strip' + (done ? '' : ' mini')}>
      {done && <span className="xs muted">Planejado</span>}
      <div className="rt-track">
        {day.map((b) => (
          <i key={b.id} title={tip(b)} style={{ left: `${pct(b.start - from)}%`, width: `calc(${pct(b.min)}% - 2px)`, background: kinds.of(b.kind).color }}>
            {done && b.min >= 60 && <Icon name={kinds.of(b.kind).icon} size={14} />}
          </i>
        ))}
      </div>
      {done && <span className="xs muted">Feito</span>}
      {done && (
        <div className="rt-track slim">
          {day.filter((b) => kinds.of(b.kind).tracked).map((b) => (
            <i key={b.id} className="slot" title={tip(b)} style={{ left: `${pct(b.start - from)}%`, width: `calc(${pct(b.min)}% - 2px)` }}>
              <em style={{ width: `${Math.min(100, (100 * (done.get(b.id) ?? 0)) / b.min)}%`, background: kinds.of(b.kind).color }} />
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

/** Criar, editar ou excluir uma atividade dela. `onSaved` recebe null quando a atividade é excluída. */
function ActivityForm({ activity, onSaved, onClose }: { activity?: Activity; onSaved: (id: string | null) => void; onClose: () => void }) {
  const st = useStore()
  const [name, setName] = useState(activity?.name ?? '')
  const [color, setColor] = useState(activity?.color ?? ACT_COLORS[0])
  const [icon, setIcon] = useState(activity?.icon ?? ACT_ICONS[0])
  const [tracked, setTracked] = useState(!!activity?.tracked)
  const save = () => {
    const id = activity?.id ?? uid()
    st.set('activities', { id, updatedAt: 0, name: name.trim(), color, icon, tracked })
    onSaved(id)
  }
  return (
    <Modal
      title={activity ? 'Editar atividade' : 'Nova atividade'}
      onClose={onClose}
      footer={
        <>
          {activity && <button className="btn ghost" style={{ marginRight: 'auto', color: 'var(--bad)' }} onClick={() => { st.remove('activities', activity.id); onSaved(null) }}><Icon name="trash" size={15} /> Excluir</button>}
          <button className="btn ghost" onClick={onClose}>Voltar</button>
          <button className="btn primary" disabled={!name.trim()} onClick={save}>Salvar atividade</button>
        </>
      }
    >
      <div className="row" style={{ gap: 12 }}>
        <span className="k-chip" style={{ background: color, width: 46, height: 46 }}><Icon name={icon} size={25} /></span>
        <label className="field grow"><span>Nome</span><input className="in" autoFocus placeholder="Ex.: Curso de inglês" value={name} onChange={(e) => setName(e.target.value)} /></label>
      </div>
      <div className="field">
        <span>Cor</span>
        <div className="rt-swatches">{ACT_COLORS.map((c, i) => <button key={c} style={{ background: c }} className={c === color ? 'on' : ''} aria-pressed={c === color} aria-label={`Cor ${i + 1}`} onClick={() => setColor(c)}>{c === color && <Icon name="check" size={16} />}</button>)}</div>
      </div>
      <div className="field">
        <span>Ícone</span>
        <div className="rt-swatches icons">{ACT_ICONS.map((x, i) => <button key={x} className={x === icon ? 'on' : ''} aria-pressed={x === icon} aria-label={`Ícone ${i + 1}`} onClick={() => setIcon(x)}><Icon name={x} size={20} /></button>)}</div>
      </div>
      <label className="check"><input type="checkbox" checked={tracked} onChange={(e) => setTracked(e.target.checked)} /><span>Comparar planejado e feito, como no treino e na leitura</span></label>
      {activity && <div className="xs muted">Nome, cor e ícone mudam em todos os dias. Se você excluir, os dias que já têm esta atividade continuam com ela.</div>}
    </Modal>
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
  const kinds = useKinds()
  const [act, setAct] = useState<Activity | 'nova' | null>(null)
  const activities = useStore((s) => s.activities)
  const own = activities[b.kind]
  const [choice, setChoice] = useState<'tirar' | 'empurrar' | null>(null)
  const mode = choice ?? (b.kind === 'fora' ? 'tirar' : 'empurrar')
  const next = useMemo(() => {
    if (!time) return null
    const full = { ...b, start: minutesOf(time), title: b.title.trim() || kinds.of(b.kind).l }
    if (!kinds.of(full.kind).tracked || full.kind === 'estudo') delete full.done
    return mode === 'tirar' ? takeOver(blocks, full) : place(blocks, full)
  }, [b, time, blocks, kinds, mode])
  const at = time ? minutesOf(time) : 0
  const clash = !!time && blocks.some((x) => x.id !== b.id && x.start < at + b.min && at < endOf(x))
  const gone = clash && next ? blocks.filter((x) => x.id !== b.id && !next.some((y) => y.id === x.id)) : []
  // o que muda nos outros blocos, para ela ver antes de salvar
  const moved = (next ?? []).filter((x) => x.id !== b.id && !blocks.some((o) => o.id === x.id && o.start === x.start && o.min === x.min))
  if (act) return <ActivityForm activity={act === 'nova' ? undefined : act} onClose={() => setAct(null)} onSaved={(id) => { if (id) up({ kind: id }); else if (own) up({ kind: 'pessoal' }); setAct(null) }} />
  return (
    <Modal
      title={isNew ? (block.kind === 'fora' ? 'Registrar imprevisto' : 'Novo bloco') : 'Ajustar bloco'}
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
        {kinds.list.map((k) => (
          <button key={k.v} className={b.kind === k.v ? 'on' : ''} aria-pressed={b.kind === k.v} onClick={() => up({ kind: k.v })}>
            <KindChip kind={k.v} size={24} /> {k.l}
          </button>
        ))}
        <button className="new" onClick={() => setAct('nova')}><Icon name="plus" size={16} /> Nova atividade</button>
      </div>
      {own && !own.deleted && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setAct(own)}><Icon name="edit" size={14} /> Editar a atividade {own.name}</button>}
      <label className="field"><span>Nome</span><input className="in" placeholder={b.kind === 'fora' ? 'Ex.: Dentista' : kinds.of(b.kind).l} value={b.title} onChange={(e) => up({ title: e.target.value })} /></label>
      <div className="row wrap" style={{ alignItems: 'flex-end', gap: 16 }}>
        <label className="field" style={{ width: 110 }}><span>Começa às</span><TimeField value={time} onChange={setTime} /></label>
        <div className="field"><span>Duração</span><Minutes label="Duração" value={b.min} min={15} onChange={(min) => up({ min })} /></div>
        {nowMin != null && <button className="btn" onClick={() => setTime(hm(nowMin - (nowMin % 5)))}><Icon name="play" size={14} /> Começar agora</button>}
      </div>
      {mark && b.kind === 'estudo' && <div className="small muted">Feito: <b>{fmtMin(studied ?? 0)}</b>. Este tempo vem dos seus registros de estudo.</div>}
      {mark && kinds.of(b.kind).tracked && b.kind !== 'estudo' && (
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
      {clash && (
        <div className="field">
          <span>E o que já estava nesse horário?</span>
          <div className="tabs" style={{ alignSelf: 'flex-start' }}>
            <button className={mode === 'tirar' ? 'on' : ''} aria-pressed={mode === 'tirar'} onClick={() => setChoice('tirar')}>Sai do dia</button>
            <button className={mode === 'empurrar' ? 'on' : ''} aria-pressed={mode === 'empurrar'} onClick={() => setChoice('empurrar')}>Fica para depois</button>
          </div>
        </div>
      )}
      {!next && <div className="small" style={{ color: 'var(--bad)' }}>{time ? 'Assim o dia passa da meia-noite. Comece mais cedo ou encurte o bloco.' : 'Escolha a hora de começar.'}</div>}
      {moved.length + gone.length > 0 && (
        <div className="shared-note" style={{ flexDirection: 'column', gap: 2 }}>
          <b>O dia se ajusta:</b>
          {gone.map((x) => <span key={x.id}>{x.title} ({fmtMin(x.min)}) sai do dia</span>)}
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
