import { useEffect, useMemo, useRef, useState } from 'react'
import { useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { TYPE_LABEL } from '../components/StudyForm'
import { ReviewItem } from './Reviews'
import { effectiveReviews, scopedLogs, reviewsInScope, sumBy, planSubjectOf } from '../lib/stats'
import { addDays, fmtDate, fmtMin, MONTHS, parseISO, startOfWeek, toISO, today, WEEKDAYS, weekday } from '../lib/date'
import type { CalEvent, Data, Goal, Review, StudyLog } from '../types'
import type { Scope } from '../lib/stats'
import { GoalForm, GoalItem, GoalRoutine, RescheduleModal, goalsInScope } from '../components/Goals'
import { ReminderForm, ReminderRow } from '../components/Reminders'
import { byDateOrder, overdueGoals, rulesOf, type Changes } from '../lib/goals'
import { byWhen } from '../lib/reminders'
import { daySlots, hm, logEnd } from '../lib/agenda'

type View = 'mes' | 'semana' | 'dia'
const HOUR = 44
const FULL_DAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']

interface DayInfo {
  logs: StudyLog[]
  events: CalEvent[]
  goals: Goal[]
  reviews: Review[]
}

export default function CalendarPage() {
  const { data, scope } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const t = today()
  const [view, setView] = useState<View>(() => (localStorage.getItem('lume-cal-view') as View) || 'mes')
  const [sel, setSel] = useState(t)
  const [goalForm, setGoalForm] = useState<{ goal?: Goal; date: string } | null>(null)
  const [remForm, setRemForm] = useState<{ event?: CalEvent; date: string } | null>(null)
  const [resch, setResch] = useState<{ date: string; goals: Goal[] } | null>(null)
  const [undo, setUndo] = useState<Changes | null>(null)
  const notify = useUI((s) => s.notify)
  useEffect(() => localStorage.setItem('lume-cal-view', view), [view])

  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const minByDay = useMemo(() => sumBy(logs, (l) => l.date, (l) => l.minutes), [logs])
  const reviews = useMemo(() => effectiveReviews(reviewsInScope(data, scope), t).filter((r) => r.status !== 'ignorada'), [data, scope, t])
  const events = useMemo(() => {
    const ev = live(data.events).filter((e) => !scope.plan || !e.planId || e.planId === scope.plan.id)
    const exams = live(data.plans)
      .filter((p) => p.examDate && !p.archived && (!scope.plan || p.id === scope.plan.id))
      .map((p): CalEvent => ({ id: 'plan-' + p.id, date: p.examDate!, title: p.name, kind: 'prova', updatedAt: 0, planId: p.id }))
    return [...ev, ...exams].sort(byWhen)
  }, [data, scope])
  const goals = useMemo(() => goalsInScope(data, scope).sort(byDateOrder), [data, scope])
  const rules = rulesOf(data.settings)
  const overdue = useMemo(() => overdueGoals(goals, t), [goals, t])

  const info = (d: string): DayInfo => ({
    logs: logs.filter((l) => l.date === d).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)),
    events: events.filter((e) => e.date === d),
    goals: goals.filter((g) => g.date === d),
    reviews: reviews.filter((r) => r.status === 'pendente' && (r.dueDate < t ? t : r.dueDate) === d),
  })

  // navegação
  const month = sel.slice(0, 7)
  const first = parseISO(month + '-01')
  const wk = addDays(sel, -parseISO(sel).getDay()) // semana de domingo a sábado
  const shift = (n: number) => {
    if (view === 'mes') {
      const d = new Date(first.getFullYear(), first.getMonth() + n, 1)
      setSel(toISO(d))
    } else setSel(addDays(sel, view === 'semana' ? 7 * n : n))
  }
  const title =
    view === 'mes'
      ? `${MONTHS[first.getMonth()]} ${first.getFullYear()}`
      : view === 'semana'
        ? `${fmtDate(wk)} – ${fmtDate(addDays(wk, 6))} de ${parseISO(addDays(wk, 6)).getFullYear()}`
        
          : `${FULL_DAYS[parseISO(sel).getDay()]}, ${parseISO(sel).getDate()} de ${MONTHS[parseISO(sel).getMonth()]} de ${parseISO(sel).getFullYear()}`
  const openDay = (d: string) => {
    setSel(d)
    setView('dia')
  }

  const toolbar = (
    <div className="cal-bar">
      <div className="row" style={{ gap: 6 }}>
        <button className="btn sm" onClick={() => setSel(t)}>Hoje</button>
        <button className="btn sm primary" onClick={() => setRemForm({ date: sel })}><Icon name="bell" size={14} /> Criar lembrete</button>
        <button className="btn sm" onClick={() => setGoalForm({ date: sel })}><Icon name="plus" size={14} /> Meta</button>
      </div>
      <div className="tabs">
        {(['mes', 'semana', 'dia'] as View[]).map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v === 'mes' ? 'Mês' : v === 'semana' ? 'Semana' : 'Dia'}</button>
        ))}
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn icon" onClick={() => shift(-1)} aria-label="Anterior"><Icon name="left" /></button>
        <h2 className="cal-title" style={{ textTransform: view === 'mes' ? 'capitalize' : undefined }}>{title}</h2>
        <button className="btn icon" onClick={() => shift(1)} aria-label="Próximo"><Icon name="right" /></button>
      </div>
    </div>
  )

  const banner = overdue.length > 0 && (
    <div className="late-banner">
      <Icon name="calendar" size={16} />
      <span className="grow small"><b>{overdue.length} {overdue.length === 1 ? 'meta atrasada' : 'metas atrasadas'}</b> ({fmtMin(overdue.reduce((a, g) => a + g.minutes, 0))}) de dias anteriores.</span>
      <button className="btn sm primary" onClick={() => setResch({ date: overdue[0].date, goals: overdue })}>Replanejar</button>
    </div>
  )

  const dayCard = (d: string) => {
    const i = info(d)
    const goalMin = i.goals.reduce((a, g) => a + g.minutes, 0)
    const studied = i.logs.reduce((a, l) => a + l.minutes, 0)
    return (
      <div className="card">
        <div className="card-h">
          <b>{fmtDate(d, true)} · {weekday(d)}</b>
          <button className="btn sm primary" onClick={() => openStudy({ date: d })}><Icon name="plus" size={14} /> Estudo</button>
        </div>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <span className="label">Lembretes e provas</span>
          <button className="btn sm" onClick={() => setRemForm({ date: d })}><Icon name="plus" size={14} /> Lembrete</button>
        </div>
        {i.events.map((e) => <ReminderRow key={e.id} e={e} onEdit={(ev) => setRemForm({ event: ev, date: ev.date })} />)}
        {!i.events.length && <div className="small muted" style={{ marginBottom: 8 }}>Nenhum lembrete neste dia.</div>}

        <div className="row mt" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <span className="label">Metas{i.goals.length > 0 && ` · ${fmtMin(goalMin)}`}</span>
          <div className="row" style={{ gap: 4 }}>
            {i.goals.some((g) => !g.done) && <button className="btn sm" onClick={() => setResch({ date: d, goals: i.goals })}>Remarcar</button>}
            <button className="btn sm" onClick={() => setGoalForm({ date: d })}><Icon name="plus" size={14} /> Meta</button>
          </div>
        </div>
        {undo && (
          <div className="row small" style={{ background: 'var(--soft)', borderRadius: 8, padding: '6px 10px', marginBottom: 6 }}>
            <span className="grow">Remarcação feita.</span>
            <button className="btn sm ghost" onClick={() => { st.applyGoalChanges(undo); setUndo(null); notify('Remarcação desfeita.') }}>Desfazer</button>
          </div>
        )}
        {i.goals.map((g) => <GoalItem key={g.id} g={g} onEdit={(goal) => setGoalForm({ goal, date: goal.date })} />)}
        {!i.goals.length && <div className="small muted" style={{ marginBottom: 8 }}>Nenhuma meta neste dia.</div>}

        <div className="label mt">Estudado{studied > 0 && ` · ${fmtMin(studied)}`}</div>
        {i.logs.map((l) => <LogRow key={l.id} l={l} data={data} scope={scope} />)}
        {!i.logs.length && <div className="small muted">Nenhum estudo registrado.</div>}

        {i.reviews.length > 0 && <div className="label mt">Revisões</div>}
        {i.reviews.map((r) => <ReviewItem key={r.id} r={r} />)}
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="card">
        {toolbar}
        {banner}
        {view === 'mes' && (
          <MonthGrid month={month} sel={sel} t={t} restDays={rules.restDays} onPick={setSel} onOpen={openDay} minByDay={minByDay} info={info} />
        )}
        {view === 'semana' && (
          <TimeGrid days={Array.from({ length: 7 }, (_, i) => addDays(wk, i))} t={t} info={info} data={data} scope={scope} onHeader={openDay} onEvent={(e) => setRemForm({ event: e, date: e.date })} onNew={(d, time) => setRemForm({ date: d, event: time ? ({ date: d, time } as CalEvent) : undefined })} />
        )}
        {view === 'dia' && (
          <TimeGrid days={[sel]} t={t} info={info} data={data} scope={scope} onEvent={(e) => setRemForm({ event: e, date: e.date })} onNew={(d, time) => setRemForm({ date: d, event: time ? ({ date: d, time } as CalEvent) : undefined })} />
        )}
        <Legend />
      </div>

      <div className="grid g-main">
        {dayCard(sel)}
        <details className="card" style={{ alignSelf: 'start' }}>
          <summary className="label" style={{ cursor: 'pointer' }}>Rotina para remarcar metas</summary>
          <div className="mt"><GoalRoutine /></div>
        </details>
      </div>

      {goalForm && <GoalForm goal={goalForm.goal} date={goalForm.date} onClose={() => setGoalForm(null)} />}
      {remForm && <ReminderForm event={remForm.event?.id ? remForm.event : undefined} date={remForm.event?.date ?? remForm.date} time={remForm.event?.id ? undefined : remForm.event?.time} onClose={() => setRemForm(null)} />}
      {resch && (
        <RescheduleModal date={resch.date} initial={resch.goals} onClose={() => setResch(null)} onDone={(prev, msg) => { setUndo(Object.keys(prev).length ? prev : null); notify(msg) }} />
      )}
    </div>
  )
}

function Legend() {
  return (
    <div className="cal-legend xs muted">
      <span><i style={{ background: 'var(--primary-soft)', borderColor: 'var(--primary)' }} /> Estudo registrado</span>
      <span><i style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }} /> Lembrete</span>
      <span><i style={{ background: 'var(--bad-soft)', borderColor: 'var(--bad)' }} /> Prova</span>
      <span><Icon name="target" size={11} /> Metas cumpridas</span>
    </div>
  )
}

function LogRow({ l, data, scope }: { l: StudyLog; data: Data; scope: Scope }) {
  const s = data.subjects[planSubjectOf(data, scope, l)]
  const end = logEnd(l)
  return (
    <div className="list-item small">
      <span className="dot" style={{ background: s?.color }} />
      <div className="grow" style={{ minWidth: 0 }}>
        <div>{s?.name}{l.topicId && <span className="muted"> · {data.topics[l.topicId]?.title}</span>}</div>
        <div className="xs muted">
          {TYPE_LABEL[l.type]}
          {l.qTotal > 0 && ` · ${l.qRight}/${l.qTotal} questões`}
          {l.createdAt && ` · registrado às ${hm(new Date(l.createdAt).getHours() * 60 + new Date(l.createdAt).getMinutes())}${end == null ? ` de ${fmtDate(toISO(new Date(l.createdAt)))}` : ''}`}
        </div>
      </div>
      <b>{fmtMin(l.minutes)}</b>
    </div>
  )
}

function MonthGrid({ month, sel, t, restDays, onPick, onOpen, minByDay, info }: { month: string; sel: string; t: string; restDays: number[]; onPick: (d: string) => void; onOpen: (d: string) => void; minByDay: Record<string, number>; info: (d: string) => DayInfo }) {
  const first = parseISO(month + '-01')
  const gridStart = addDays(toISO(first), -first.getDay())
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  return (
    <div className="cal">
      {WEEKDAYS.map((w) => <div key={w} className="wd">{w}</div>)}
      {days.map((d) => {
        const m = minByDay[d] ?? 0
        const i = info(d)
        const gDone = i.goals.filter((g) => g.done).length
        const gLate = d < t && gDone < i.goals.length
        return (
          <div key={d} className={'day' + (d.slice(0, 7) !== month ? ' out' : '') + (d === t ? ' today' : '') + (d === sel ? ' sel' : '') + (restDays.includes(parseISO(d).getDay()) ? ' rest' : '')} onClick={() => onPick(d)} onDoubleClick={() => onOpen(d)}>
            <span className="d">{parseISO(d).getDate()}{m > 0 && <span className="studied" title={`Estudou ${fmtMin(m)}`}><Icon name="check" size={11} /></span>}</span>
            {m > 0 && <span className="pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>{fmtMin(m)}</span>}
            {i.goals.length > 0 && <span className="pill" style={gLate ? { background: 'var(--bad-soft)', color: 'var(--bad)' } : gDone === i.goals.length ? { background: 'var(--ok-soft)', color: 'var(--ok)' } : { background: 'var(--soft)' }}><Icon name="target" size={10} /> {gDone}/{i.goals.length}</span>}
            {i.reviews.length > 0 && <span className="pill" style={{ background: 'var(--soft)' }}>{i.reviews.length} rev.</span>}
            {i.events.map((e) => (
              <span key={e.id} className="pill" style={{ background: e.kind === 'prova' ? 'var(--bad-soft)' : 'var(--accent-soft)', color: e.kind === 'prova' ? 'var(--bad)' : undefined, textDecoration: e.done ? 'line-through' : undefined }}>
                {e.time && <b>{e.time} </b>}{e.kind === 'prova' ? 'Prova: ' : ''}{e.title}
              </span>
            ))}
            <span className="dots" style={{ display: 'none', gap: 2 }}>
              {i.goals.length > 0 && <i className="dot" style={{ background: gLate ? 'var(--bad)' : gDone === i.goals.length ? 'var(--ok)' : 'var(--muted)', width: 6, height: 6, borderRadius: 2 }} />}
              {m > 0 && <i className="dot" style={{ background: 'var(--primary)', width: 6, height: 6 }} />}
              {i.events.length > 0 && <i className="dot" style={{ background: 'var(--accent)', width: 6, height: 6 }} />}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function TimeGrid({ days, t, info, data, scope, onHeader, onEvent, onNew }: { days: string[]; t: string; info: (d: string) => DayInfo; data: Data; scope: Scope; onHeader?: (d: string) => void; onEvent: (e: CalEvent) => void; onNew: (d: string, time?: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])
  const infos = days.map((d) => ({ d, i: info(d) }))
  const slots = infos.map(({ i }) => daySlots(i.logs, i.events))
  const firstMin = Math.min(7 * 60, ...slots.flat().map((s) => s.start))
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, (firstMin / 60) * HOUR - 8)
  }, [days.join(), firstMin])
  const cols = `52px repeat(${days.length}, minmax(${days.length > 1 ? 110 : 0}px, 1fr))`
  const nowMin = now.getHours() * 60 + now.getMinutes()

  return (
    <div className="tg">
      <div className="tg-inner">
        <div className="tg-head" style={{ gridTemplateColumns: cols }}>
          <span />
          {infos.map(({ d, i }) => {
            const m = i.logs.reduce((a, l) => a + l.minutes, 0)
            return (
              <button key={d} className={'tg-dh' + (d === t ? ' today' : '')} onClick={() => onHeader?.(d)} disabled={!onHeader}>
                <b>{days.length > 1 ? `${weekday(d)} ${fmtDate(d)}` : FULL_DAYS[parseISO(d).getDay()]}</b>
                {m > 0 && <span className="xs"><Icon name="check" size={11} /> {fmtMin(m)}</span>}
              </button>
            )
          })}
        </div>
        <div className="tg-allday" style={{ gridTemplateColumns: cols }}>
          <span className="xs muted tg-hl">dia inteiro</span>
          {infos.map(({ d, i }) => {
            const untimedEv = i.events.filter((e) => !e.time)
            const untimedLogs = i.logs.filter((l) => logEnd(l) == null)
            const gDone = i.goals.filter((g) => g.done).length
            return (
              <div key={d} className={'tg-ad' + (d === t ? ' today' : '')}>
                {untimedEv.map((e) => (
                  <button key={e.id} className={'tg-chip ' + (e.kind === 'prova' ? 'exam' : 'rem') + (e.done ? ' done' : '')} onClick={() => !e.id.startsWith('plan-') && onEvent(e)}>
                    {e.kind === 'prova' ? 'Prova: ' : ''}{e.title}
                  </button>
                ))}
                {i.goals.length > 0 && <span className={'tg-chip goal' + (gDone === i.goals.length ? ' ok' : d < t ? ' late' : '')}><Icon name="target" size={10} /> {gDone}/{i.goals.length} metas</span>}
                {i.reviews.length > 0 && <span className="tg-chip">{i.reviews.length} rev.</span>}
                {untimedLogs.length > 0 && <span className="tg-chip study" title="Estudos registrados sem horário (registros antigos ou feitos em outro dia)">{fmtMin(untimedLogs.reduce((a, l) => a + l.minutes, 0))} sem horário</span>}
              </div>
            )
          })}
        </div>
        <div className="tg-body" ref={scroller}>
          <div className="tg-grid" style={{ gridTemplateColumns: cols, height: 24 * HOUR }}>
            <div className="tg-hours">
              {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ top: h * HOUR }}>{String(h).padStart(2, '0')}</span>)}
            </div>
            {infos.map(({ d }, ci) => (
              <div key={d} className={'tg-col' + (d === t ? ' today' : '')} onDoubleClick={(ev) => {
                const y = ev.clientY - (ev.currentTarget as HTMLElement).getBoundingClientRect().top
                const m = Math.floor((y / HOUR) * 2) * 30
                onNew(d, hm(Math.min(m, 1410)))
              }}>
                {d === t && <i className="tg-now" style={{ top: (nowMin / 60) * HOUR }} />}
                {slots[ci].map((s) => {
                  const style = { top: (s.start / 60) * HOUR, height: ((s.end - s.start) / 60) * HOUR - 2, left: `calc(${(100 * s.lane) / s.lanes}% + 2px)`, width: `calc(${100 / s.lanes}% - 4px)` }
                  if (s.item.event) {
                    const e = s.item.event
                    return (
                      <button key={e.id} className={'tg-item ' + (e.kind === 'prova' ? 'exam' : 'rem') + (e.done ? ' done' : '')} style={style} onClick={() => !e.id.startsWith('plan-') && onEvent(e)} title={`${e.time} · ${e.title}`}>
                        <b>{e.time}</b> {e.notify && <Icon name="bell" size={10} />} {e.title}
                      </button>
                    )
                  }
                  const l = s.item.log!
                  const subj = data.subjects[planSubjectOf(data, scope, l)]
                  const topic = l.topicId ? data.topics[l.topicId]?.title : ''
                  return (
                    <div key={l.id} className={'tg-item study' + (s.end - s.start >= 50 ? ' tall' : '')} style={{ ...style, borderLeftColor: subj?.color }} title={`${hm(s.start)}–${hm(s.end)} · ${subj?.name ?? ''}${topic ? ' · ' + topic : ''} · ${fmtMin(l.minutes)} (registrado às ${hm(s.end)})`}>
                      <b>{hm(s.start)}–{hm(s.end)}</b> {subj?.name}{topic && <span className="muted"> · {topic}</span>}
                      <span className="muted"> · {TYPE_LABEL[l.type]}{l.qTotal > 0 && ` · ${l.qRight}/${l.qTotal}`}</span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="xs muted" style={{ marginTop: 6 }}>Os estudos aparecem no horário em que foram registrados (terminando na hora do registro). Dois cliques num horário criam um lembrete.</div>
    </div>
  )
}
