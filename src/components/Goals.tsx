import { useMemo, useState } from 'react'
import { useStore, live } from '../store'
import { useScope, useSubjectsInScope } from '../hooks'
import { useUI } from '../uiStore'
import { Modal } from './ui'
import { Icon } from './Icon'
import { TopicSelect } from './TopicSelect'
import { addDays, fmtDate, fmtMin, today, weekday, WEEKDAYS } from '../lib/date'
import { byDateOrder, isPending, isStudyDay, nextStudyDay, pushSchedule, reschedule, rulesOf, studyDayFrom, type Changes } from '../lib/goals'
import type { Data, Goal, GoalKind, StudyType } from '../types'
import { effectiveReviews, reviewsInScope, type Scope } from '../lib/stats'
import { ReviewItem } from '../pages/Reviews'
import { overdueGoals } from '../lib/goals'
import { Picker } from './Picker'
import { goalVisible, holdOf } from '../lib/hold'
import { HoldNotice } from './PlanStatus'

export const GOAL_KINDS: { v: GoalKind; l: string; color: string }[] = [
  { v: 'estudo', l: 'Estudo', color: 'var(--primary)' },
  { v: 'questoes', l: 'Questões', color: 'var(--ok)' },
  { v: 'revisao', l: 'Revisão', color: 'var(--accent)' },
  { v: 'resumo', l: 'Resumo', color: '#e0607e' },
  { v: 'especial', l: 'Meta especial', color: 'var(--muted)' },
]
export const KIND = Object.fromEntries(GOAL_KINDS.map((k) => [k.v, k])) as Record<GoalKind, (typeof GOAL_KINDS)[number]>
const STUDY_TYPE: Record<GoalKind, StudyType> = { estudo: 'teoria', questoes: 'questoes', revisao: 'revisao', resumo: 'leitura', especial: 'teoria' }

/** metas do escopo atual: sem plano, ou do plano ativo (sem as pendentes de planos parados ou encerrados) */
export function goalsInScope(data: Data, scope: Scope): Goal[] {
  return live(data.goals).filter((g) => goalVisible(data, g)).filter((g) => !scope.plan || !g.planId || g.planId === scope.plan.id)
}

export function goalLabel(data: Data, g: Goal): string {
  const s = g.subjectId ? data.subjects[g.subjectId]?.name : ''
  return g.title || [s, g.topicId ? data.topics[g.topicId]?.title : ''].filter(Boolean).join(' · ') || KIND[g.kind].l
}

export function GoalItem({ g, onEdit }: { g: Goal; onEdit?: (g: Goal) => void }) {
  const { data } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const t = today()
  const late = isPending(g) && g.date < t
  const subj = g.subjectId ? data.subjects[g.subjectId] : undefined
  const topic = g.topicId ? data.topics[g.topicId] : undefined
  return (
    <div className={'goal' + (g.done ? ' done' : '') + (late ? ' late' : '')} style={{ borderLeftColor: KIND[g.kind].color }}>
      <input type="checkbox" checked={!!g.done} onChange={() => st.setGoalDone(g.id, !g.done)} aria-label="Cumprida" />
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="tag" style={{ color: KIND[g.kind].color }}>{KIND[g.kind].l} · {fmtMin(g.minutes)}</span>
          {g.done && <span className="tag ok">Cumprida</span>}
          {late && <span className="tag bad">Atrasada · {fmtDate(g.date)}</span>}
        </div>
        <div className="small" style={{ fontWeight: 600, marginTop: 4 }}>{g.title || subj?.name || KIND[g.kind].l}</div>
        {g.title && subj && <div className="xs muted">{subj.name}</div>}
        {topic && <div className="xs muted">{topic.title}</div>}
        {g.note && <div className="xs muted" style={{ whiteSpace: 'pre-wrap' }}>{g.note}</div>}
      </div>
      <div className="row" style={{ gap: 2 }}>
        {!g.done && g.subjectId && (
          <button className="btn icon ghost" title="Registrar estudo desta meta" onClick={() => openStudy({ date: t, subjectId: g.subjectId!, topicId: g.topicId, type: STUDY_TYPE[g.kind], minutes: g.minutes, goalId: g.id })}>
            <Icon name="play" size={14} />
          </button>
        )}
        {onEdit && <button className="btn icon ghost" title="Editar" onClick={() => onEdit(g)}><Icon name="edit" size={14} /></button>}
      </div>
    </div>
  )
}

export function GoalForm({ goal, date, onClose }: { goal?: Goal; date: string; onClose: () => void }) {
  const { data, scope } = useScope()
  const st = useStore()
  const subjects = useSubjectsInScope()
  const [d, setD] = useState(goal?.date ?? date)
  const [kind, setKind] = useState<GoalKind>(goal?.kind ?? 'estudo')
  const [subjectId, setSubjectId] = useState<string | null>(goal ? goal.subjectId : subjects[0]?.id ?? null)
  const [topicId, setTopicId] = useState<string | null>(goal?.topicId ?? null)
  const [title, setTitle] = useState(goal?.title ?? '')
  const [h, setH] = useState(String(Math.floor((goal?.minutes ?? 60) / 60)))
  const [m, setM] = useState(String((goal?.minutes ?? 60) % 60))
  const [note, setNote] = useState(goal?.note ?? '')
  const minutes = (parseInt(h) || 0) * 60 + (parseInt(m) || 0)
  const valid = minutes > 0 && (!!subjectId || !!title.trim())

  function save() {
    if (!valid) return
    const sameDay = live(data.goals).filter((x) => x.date === d && x.id !== goal?.id)
    const order = goal && goal.date === d ? goal.order : sameDay.reduce((mx, x) => Math.max(mx, x.order + 1), 0)
    st.saveGoal({ ...goal, id: goal?.id, date: d, order, kind, subjectId, topicId, title: title.trim(), minutes, note, planId: goal ? goal.planId : scope.plan?.id, done: goal?.done, doneAt: goal?.doneAt })
    onClose()
  }

  return (
    <Modal
      title={goal ? 'Editar meta' : 'Nova meta'}
      onClose={onClose}
      footer={
        <>
          {goal && <button className="btn ghost" style={{ color: 'var(--bad)', marginRight: 'auto' }} onClick={() => { st.remove('goals', goal.id); onClose() }}><Icon name="trash" size={15} /> Excluir</button>}
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!valid} onClick={save}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <div className="grid g2">
        <label className="field"><span>Data</span><input className="in" type="date" value={d} onChange={(e) => e.target.value && setD(e.target.value)} /></label>
        <label className="field">
          <span>Tipo</span>
          <Picker value={kind} options={GOAL_KINDS.map((k) => ({ value: k.v, label: k.l }))} onChange={(v) => v && setKind(v as GoalKind)} placeholder="Tipo" search={false} />
        </label>
      </div>
      <label className="field">
        <span>Disciplina</span>
        <Picker value={subjectId} options={subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => { setSubjectId(v); setTopicId(null) }} placeholder="Nenhuma (meta livre)" emptyLabel="Nenhuma (meta livre)" searchPlaceholder="Buscar disciplina" />
      </label>
      {subjectId && (
        <label className="field"><span>Tópico</span><TopicSelect data={data} scope={scope} subjectId={subjectId} value={topicId} onChange={setTopicId} /></label>
      )}
      <label className="field"><span>Título {subjectId ? '(opcional)' : ''}</span><input className="in" value={title} placeholder="Ex.: Revisão das 24h, Caderno TEC de Adm" onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field">
        <span>Tempo previsto</span>
        <div className="row">
          <input className="in" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value.replace(/\D/g, ''))} aria-label="horas" />
          <span className="muted">h</span>
          <input className="in" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value.replace(/\D/g, ''))} aria-label="minutos" />
          <span className="muted">min</span>
        </div>
      </label>
      <label className="field"><span>Orientações</span><textarea className="in" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Material, filtro do TEC, artigos da lei…" /></label>
    </Modal>
  )
}

/** Remarcar metas de um dia (ou as atrasadas) para o próximo dia de estudo ou uma data escolhida. */
export function RescheduleModal({ date, initial, onClose, onDone }: { date: string; initial: Goal[]; onClose: () => void; onDone: (prev: Changes, msg: string) => void }) {
  const { data, scope } = useScope()
  const st = useStore()
  const rules = rulesOf(data.settings)
  const t = today()
  const all = useMemo(() => goalsInScope(data, scope), [data, scope])
  const options = initial.filter(isPending).sort(byDateOrder)
  const [sel, setSel] = useState<Set<string>>(() => new Set(options.map((g) => g.id)))
  const base = date < t ? t : date
  const next = date < t ? studyDayFrom(t, rules.restDays) : nextStudyDay(date, rules.restDays)
  const [mode, setMode] = useState<'next' | 'date' | 'push'>('next')
  const [target, setTarget] = useState(addDays(base, 1))
  const [days, setDays] = useState('1')

  const changes = useMemo(() => {
    if (mode === 'push') return pushSchedule(all, date, parseInt(days) || 0, rules)
    return reschedule(all, [...sel], mode === 'next' ? next : target, rules)
  }, [all, sel, mode, target, days, next, date, rules.capacity, rules.restDays.join()])
  const ids = Object.keys(changes)
  const movedOthers = ids.filter((id) => !sel.has(id) && data.goals[id]?.date !== changes[id].date).length
  const lastDay = ids.reduce((mx, id) => (changes[id].date > mx ? changes[id].date : mx), '')

  function apply() {
    const prev = st.applyGoalChanges(changes)
    const n = Object.keys(prev).length
    onDone(prev, n ? `${n} ${n === 1 ? 'meta remarcada' : 'metas remarcadas'}.` : 'Nada mudou.')
    onClose()
  }

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <Modal
      title="Remarcar metas"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!ids.length} onClick={apply}><Icon name="calendar" size={15} /> Remarcar</button>
        </>
      }
    >
      <div className="tabs">
        <button className={mode === 'next' ? 'on' : ''} onClick={() => setMode('next')}>Próximo dia de estudo</button>
        <button className={mode === 'date' ? 'on' : ''} onClick={() => setMode('date')}>Escolher data</button>
        {date >= t && <button className={mode === 'push' ? 'on' : ''} onClick={() => setMode('push')}>Empurrar cronograma</button>}
      </div>

      {mode === 'push' ? (
        <div className="stack" style={{ gap: 8 }}>
          <div className="small">Todas as metas pendentes a partir de <b>{fmtDate(date)}</b> andam juntas, mantendo os dias como estão. Use para um imprevisto que tira um ou mais dias inteiros.</div>
          <label className="row small">Empurrar
            <input className="in" style={{ width: 70 }} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} />
            {parseInt(days) === 1 ? 'dia de estudo' : 'dias de estudo'}
          </label>
        </div>
      ) : (
        <>
          {mode === 'date' ? (
            <label className="field"><span>Nova data</span><input className="in" type="date" min={t} value={target} onChange={(e) => e.target.value && setTarget(e.target.value)} /></label>
          ) : (
            <div className="small">As metas vão para <b>{weekday(next)}, {fmtDate(next)}</b>.</div>
          )}
          {mode === 'date' && !isStudyDay(target, rules.restDays) && <div className="xs muted">{weekday(target)} é dia de folga: as metas vão para {fmtDate(studyDayFrom(target, rules.restDays))}.</div>}
          <div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="label">Metas a remarcar</span>
              <button className="btn sm ghost" onClick={() => setSel(sel.size === options.length ? new Set() : new Set(options.map((g) => g.id)))}>{sel.size === options.length ? 'Desmarcar todas' : 'Dia inteiro'}</button>
            </div>
            {options.map((g) => (
              <label key={g.id} className="check" style={{ padding: '6px 0' }}>
                <input type="checkbox" checked={sel.has(g.id)} onChange={() => toggle(g.id)} />
                <span className="dot" style={{ background: KIND[g.kind].color }} />
                <span className="grow small">{goalLabel(data, g)}</span>
                <span className="xs muted">{date < t ? fmtDate(g.date) + ' · ' : ''}{fmtMin(g.minutes)}</span>
              </label>
            ))}
            {!options.length && <div className="small muted">Não há metas pendentes neste dia.</div>}
          </div>
        </>
      )}

      <div className="shared-note">
        <Icon name="calendar" size={16} />
        <span>
          {!ids.length
            ? 'Escolha as metas e o destino.'
            : mode === 'push'
              ? `${ids.length} metas mudam de data. A última passa a ser em ${fmtDate(lastDay, true)}.`
              : movedOthers
                ? `Para não passar de ${fmtMin(rules.capacity)} por dia, ${movedOthers} ${movedOthers === 1 ? 'meta seguinte também anda' : 'metas seguintes também andam'}. A última remarcada fica em ${fmtDate(lastDay, true)}.`
                : 'Cabe no dia escolhido sem empurrar outras metas.'}
        </span>
      </div>
    </Modal>
  )
}

/** limite diário e dias de folga usados na remarcação */
export function GoalRoutine() {
  const { data } = useScope()
  const st = useStore()
  const rules = rulesOf(data.settings)
  const [h, setH] = useState(String(+(rules.capacity / 60).toFixed(2)).replace('.', ','))
  const save = (p: { goalDayMin?: number; restDays?: number[] }) => st.updateSettings(p)
  return (
    <div className="stack" style={{ gap: 10 }}>
      <label className="row small" style={{ flexWrap: 'wrap' }}>
        Limite de metas por dia
        <input className="in" style={{ width: 70 }} value={h} onChange={(e) => setH(e.target.value)} onBlur={() => { const v = Math.round((parseFloat(h.replace(',', '.')) || 0) * 60); if (v > 0) save({ goalDayMin: v }) }} />
        horas
      </label>
      <div className="small">Dias sem estudo</div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {WEEKDAYS.map((w, i) => {
          const on = rules.restDays.includes(i)
          return (
            <button key={w} className={'btn sm' + (on ? ' primary' : '')} onClick={() => save({ restDays: on ? rules.restDays.filter((x) => x !== i) : [...rules.restDays, i].sort() })}>{w}</button>
          )
        })}
      </div>
      <div className="xs muted">Ao remarcar, as metas que não couberem no limite passam para o próximo dia de estudo, pulando as folgas.</div>
    </div>
  )
}

/**
 * Bloco "Hoje": metas do dia (ou as próximas, se hoje não tem meta), metas atrasadas e revisões do dia.
 * Usado no Início e no Ciclo; tudo vem das mesmas metas do calendário.
 */
export function TodayPanel({ maxReviews = 5 }: { maxReviews?: number }) {
  const { data, scope } = useScope()
  const go = useUI((s) => s.go)
  const t = today()
  const [form, setForm] = useState<{ goal?: Goal; date: string } | null>(null)
  const [resch, setResch] = useState<Goal[] | null>(null)
  const notify = useUI((s) => s.notify)
  const goals = useMemo(() => goalsInScope(data, scope).sort(byDateOrder), [data, scope])
  const todays = goals.filter((g) => g.date === t)
  // as metas de um plano pausado só aparecem aqui no dia da volta
  const onHold = (g: Goal) => !!g.planId && !!holdOf(data.plans[g.planId], t)
  const late = overdueGoals(goals, t)
  const nextDate = todays.length ? t : goals.find((g) => g.date > t && isPending(g) && !onHold(g))?.date
  const shown = nextDate ? goals.filter((g) => g.date === nextDate && (nextDate === t || !onHold(g))) : []
  const reviews = useMemo(
    () => effectiveReviews(reviewsInScope(data, scope), t).filter((r) => r.status === 'pendente' && r.dueDate <= t).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1)),
    [data, scope, t]
  )
  const doneN = todays.filter((g) => g.done).length
  const mins = shown.reduce((a, g) => a + g.minutes, 0)

  return (
    <div className="card">
      <div className="card-h">
        <span className="label">
          {todays.length ? `Hoje · ${weekday(t)}, ${fmtDate(t)} · ${doneN}/${todays.length} metas · ${fmtMin(mins)}` : nextDate ? `Próximas metas · ${weekday(nextDate)}, ${fmtDate(nextDate)} · ${fmtMin(mins)}` : `Hoje · ${weekday(t)}, ${fmtDate(t)}`}
        </span>
        <div className="row" style={{ gap: 4 }}>
          <button className="btn sm ghost" onClick={() => setForm({ date: nextDate ?? t })}><Icon name="plus" size={14} /> Meta</button>
          <button className="btn sm ghost" onClick={() => go('calendario')}>Calendário <Icon name="right" size={14} /></button>
        </div>
      </div>
      <HoldNotice />
      {late.length > 0 && (
        <div className="late-banner">
          <span className="grow small"><b>{late.length} {late.length === 1 ? 'meta atrasada' : 'metas atrasadas'}</b> de dias anteriores ({fmtMin(late.reduce((a, g) => a + g.minutes, 0))}).</span>
          <button className="btn sm primary" onClick={() => setResch(late)}>Replanejar</button>
        </div>
      )}
      {!todays.length && nextDate && <div className="small muted">Nenhuma meta para hoje. Estas são as próximas; dá para adiantar.</div>}
      {shown.map((g) => <GoalItem key={g.id} g={g} onEdit={(goal) => setForm({ goal, date: goal.date })} />)}
      {!goals.length && !holdOf(scope.plan, t) && <div className="small muted">Nenhuma meta no calendário ainda. Crie metas em Calendário ou pelo botão + Meta.</div>}

      <div className="label mt">Revisões de hoje{reviews.length ? ` · ${reviews.length}` : ''}</div>
      {reviews.length ? reviews.slice(0, maxReviews).map((r) => <ReviewItem key={r.id} r={r} />) : <div className="small muted">Nenhuma revisão pendente para hoje.</div>}
      {reviews.length > maxReviews && <button className="btn sm ghost mt" onClick={() => go('revisoes')}>+ {reviews.length - maxReviews} revisões <Icon name="right" size={14} /></button>}

      {form && <GoalForm goal={form.goal} date={form.date} onClose={() => setForm(null)} />}
      {resch && <RescheduleModal date={resch[0].date} initial={resch} onClose={() => setResch(null)} onDone={(_p, msg) => notify(msg)} />}
    </div>
  )
}
