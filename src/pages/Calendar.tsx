import { useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { TYPE_LABEL } from '../components/StudyForm'
import { ReviewItem } from './Reviews'
import { effectiveReviews, scopedLogs, reviewsInScope, sumBy, planSubjectOf } from '../lib/stats'
import { addDays, fmtDate, fmtMin, MONTHS, parseISO, toISO, today, WEEKDAYS, weekday } from '../lib/date'
import type { CalEvent } from '../types'

export default function CalendarPage() {
  const { data, scope } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const t = today()
  const [month, setMonth] = useState(t.slice(0, 7))
  const [sel, setSel] = useState(t)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<CalEvent['kind']>('lembrete')

  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const minByDay = useMemo(() => sumBy(logs, (l) => l.date, (l) => l.minutes), [logs])
  const reviews = useMemo(() => effectiveReviews(reviewsInScope(data, scope), t).filter((r) => r.status !== 'ignorada'), [data, scope, t])
  const revByDay = useMemo(() => sumBy(reviews.filter((r) => r.status === 'pendente'), (r) => (r.dueDate < t ? t : r.dueDate), () => 1), [reviews])
  const events = useMemo(() => {
    const ev = live(data.events).filter((e) => !scope.plan || !e.planId || e.planId === scope.plan.id)
    const exams = live(data.plans)
      .filter((p) => p.examDate && !p.archived && (!scope.plan || p.id === scope.plan.id))
      .map((p): CalEvent => ({ id: 'plan-' + p.id, date: p.examDate!, title: `Prova: ${p.name}`, kind: 'prova', updatedAt: 0, planId: p.id }))
    return [...ev, ...exams]
  }, [data, scope])

  const first = parseISO(month + '-01')
  const gridStart = addDays(toISO(first), -first.getDay())
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const shift = (n: number) => {
    const d = new Date(first.getFullYear(), first.getMonth() + n, 1)
    setMonth(toISO(d).slice(0, 7))
  }

  const dayLogs = logs.filter((l) => l.date === sel)
  const dayReviews = reviews.filter((r) => r.status === 'pendente' && (r.dueDate < t ? t : r.dueDate) === sel)
  const dayEvents = events.filter((e) => e.date === sel)

  return (
    <div className="grid g-main">
      <div className="card">
        <div className="card-h">
          <div className="row">
            <button className="btn icon" onClick={() => shift(-1)}><Icon name="left" /></button>
            <h2 style={{ minWidth: 160, textAlign: 'center', textTransform: 'capitalize' }}>{MONTHS[first.getMonth()]} {first.getFullYear()}</h2>
            <button className="btn icon" onClick={() => shift(1)}><Icon name="right" /></button>
          </div>
          <button className="btn sm" onClick={() => { setMonth(t.slice(0, 7)); setSel(t) }}>Hoje</button>
        </div>
        <div className="cal">
          {WEEKDAYS.map((w) => <div key={w} className="wd">{w}</div>)}
          {days.map((d) => {
            const m = minByDay[d] ?? 0
            const rv = revByDay[d] ?? 0
            const ev = events.filter((e) => e.date === d)
            return (
              <div key={d} className={'day' + (d.slice(0, 7) !== month ? ' out' : '') + (d === t ? ' today' : '') + (d === sel ? ' sel' : '')} onClick={() => setSel(d)}>
                <span className="d">{parseISO(d).getDate()}</span>
                {m > 0 && <span className="pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>{fmtMin(m)}</span>}
                {rv > 0 && <span className="pill" style={{ background: 'var(--accent-soft)' }}>{rv} rev.</span>}
                {ev.map((e) => <span key={e.id} className="pill" style={{ background: e.kind === 'prova' ? 'var(--bad-soft)' : 'var(--soft)', color: e.kind === 'prova' ? 'var(--bad)' : undefined, textDecoration: e.done ? 'line-through' : undefined }}>{e.title}</span>)}
                <span className="dots" style={{ display: 'none', gap: 2 }}>
                  {m > 0 && <i className="dot" style={{ background: 'var(--primary)', width: 6, height: 6 }} />}
                  {rv > 0 && <i className="dot" style={{ background: 'var(--accent)', width: 6, height: 6 }} />}
                  {ev.length > 0 && <i className="dot" style={{ background: 'var(--bad)', width: 6, height: 6 }} />}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="stack">
        <div className="card">
          <div className="card-h">
            <b>{fmtDate(sel, true)} · {weekday(sel)}</b>
            <button className="btn sm primary" onClick={() => openStudy({ date: sel })}><Icon name="plus" size={14} /> Estudo</button>
          </div>
          {dayEvents.map((e) => (
            <div key={e.id} className="list-item">
              {e.kind === 'lembrete' && !e.id.startsWith('plan-') && <input type="checkbox" checked={!!e.done} onChange={() => st.saveEvent({ ...(e as CalEvent), done: !e.done })} />}
              <Icon name={e.kind === 'prova' ? 'target' : 'calendar'} size={16} />
              <span className="grow small" style={{ textDecoration: e.done ? 'line-through' : undefined }}>{e.title}</span>
              {!e.id.startsWith('plan-') && <button className="btn icon ghost" onClick={() => st.remove('events', e.id)}><Icon name="trash" size={14} /></button>}
            </div>
          ))}
          {dayLogs.map((l) => {
            const s = data.subjects[planSubjectOf(data, scope, l)]
            return (
              <div key={l.id} className="list-item small">
                <span className="dot" style={{ background: s?.color }} />
                <span className="grow">{s?.name}{l.topicId && <span className="muted"> · {data.topics[l.topicId]?.title}</span>}</span>
                <span className="tag">{TYPE_LABEL[l.type]}</span>
                <b>{fmtMin(l.minutes)}</b>
              </div>
            )
          })}
          {dayReviews.length > 0 && <div className="label mt">Revisões</div>}
          {dayReviews.map((r) => <ReviewItem key={r.id} r={r} />)}
          {!dayEvents.length && !dayLogs.length && !dayReviews.length && <div className="small muted">Nada neste dia.</div>}
        </div>
        <div className="card">
          <span className="label">Novo lembrete ou prova</span>
          <div className="stack mt" style={{ gap: 10 }}>
            <input className="in" placeholder="Ex.: Pagar inscrição, Prova TRT" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="row">
              <div className="tabs">
                <button className={kind === 'lembrete' ? 'on' : ''} onClick={() => setKind('lembrete')}>Lembrete</button>
                <button className={kind === 'prova' ? 'on' : ''} onClick={() => setKind('prova')}>Prova</button>
              </div>
              <div className="grow" />
              <button className="btn primary" disabled={!title.trim()} onClick={() => { st.saveEvent({ date: sel, title: title.trim(), kind, planId: scope.plan?.id }); setTitle('') }}>Adicionar em {fmtDate(sel)}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
