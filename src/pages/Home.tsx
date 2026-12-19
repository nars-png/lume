import { useMemo } from 'react'
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useColors, useScope } from '../hooks'
import { useUI } from '../uiStore'
import { useStore, live } from '../store'
import { Icon } from '../components/Icon'
import { Bar, PctTag, Empty } from '../components/ui'
import { addDays, diffDays, fmtDate, fmtMin, startOfWeek, today, WEEKDAYS, parseISO } from '../lib/date'
import { effectiveReviews, editalProgress, reviewsInScope, scopedLogs, streak, totals, sumBy, planSubjectOf } from '../lib/stats'
import { cycleProgress } from './Cycle'
import { ReviewItem } from './Reviews'
import { GoalItem, goalsInScope } from '../components/Goals'
import { byDateOrder, overdueGoals } from '../lib/goals'

export default function Home() {
  const { data, scope } = useScope()
  const go = useUI((s) => s.go)
  const openStudy = useUI((s) => s.openStudy)
  const loadDemo = useStore((s) => s.loadDemo)
  const col = useColors()
  const t = today()
  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const all = totals(logs)
  const month = totals(logs.filter((l) => l.date.slice(0, 7) === t.slice(0, 7)))
  const prog = editalProgress(data, scope)
  const st = streak(logs, t, addDays)
  const wk = startOfWeek(t)
  const weekLogs = logs.filter((l) => l.date >= wk && l.date <= addDays(wk, 6))
  const week = totals(weekLogs)
  const prevWeek = totals(logs.filter((l) => l.date >= addDays(wk, -7) && l.date < wk))
  const byDay = sumBy(logs, (l) => l.date, (l) => l.minutes)
  const reviewsToday = effectiveReviews(reviewsInScope(data, scope), t)
    .filter((r) => r.status === 'pendente' && r.dueDate <= t)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
  const nextExam = [
    ...live(data.events).filter((e) => e.kind === 'prova'),
    ...live(data.plans).filter((p) => p.examDate && !p.archived).map((p) => ({ id: p.id, date: p.examDate!, title: p.name, planId: p.id })),
  ]
    .filter((e) => e.date >= t && (!scope.plan || !e.planId || e.planId === scope.plan.id))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0]
  const cycle = scope.plan ? live(data.cycles).find((c) => c.planId === scope.plan!.id) : undefined
  const cyc = cycle ? cycleProgress(data, scope, cycle) : null
  const goals = data.settings
  const scopedGoals = goalsInScope(data, scope).sort(byDateOrder)
  const goalsToday = scopedGoals.filter((g) => g.date === t)
  const lateGoals = overdueGoals(scopedGoals, t)

  const weekChart = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(wk, i)
    return { d: WEEKDAYS[parseISO(d).getDay()], min: byDay[d] ?? 0, h: +((byDay[d] ?? 0) / 60).toFixed(2), today: d === t }
  })
  const bySubjWeek = Object.entries(sumBy(weekLogs, (l) => planSubjectOf(data, scope, l), (l) => l.minutes)).sort((a, b) => b[1] - a[1])

  if (!live(data.subjects).length) {
    return (
      <div className="card">
        <Empty title="Vamos começar">
          <p>Crie um plano para cada concurso e cadastre ou importe o edital. Os tópicos que se repetem entre editais podem ser vinculados, e o estudo passa a contar para todos os planos.</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <button className="btn primary" onClick={() => go('planos')}><Icon name="plus" /> Criar primeiro plano</button>
            <button className="btn" onClick={loadDemo}>Ver com dados de exemplo</button>
          </div>
        </Empty>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="grid g4">
        <div className="card kpi">
          <div className="label">Tempo de estudo</div>
          <div className="v">{fmtMin(all.minutes)}</div>
          <div className="s">Neste mês: <b>{fmtMin(month.minutes)}</b></div>
        </div>
        <div className="card kpi">
          <div className="label">Desempenho</div>
          <div className="v">{all.pct ?? '—'}{all.pct != null && '%'} <small>({all.qTotal} questões)</small></div>
          <div className="s">Neste mês: <b>{month.pct ?? '—'}{month.pct != null && '%'}</b> ({month.qTotal} q)</div>
        </div>
        <div className="card kpi">
          <div className="label">Progresso no edital</div>
          <div className="v">{prog.pct}% <small>({prog.done} de {prog.total})</small></div>
          <div className="s"><Bar pct={prog.pct} kind="ok" /></div>
        </div>
        <div className="card kpi">
          <div className="label">Sequência</div>
          <div className="v" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon name="flame" size={24} className="" /> {st} <small>{st === 1 ? 'dia' : 'dias'}</small>
          </div>
          <div className="s">dias seguidos estudando</div>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="label">Constância nos últimos 30 dias</span>
          <button className="btn sm ghost" onClick={() => go('calendario')}>Calendário <Icon name="right" size={14} /></button>
        </div>
        <div className="streak">
          {Array.from({ length: 30 }, (_, i) => {
            const d = addDays(t, i - 29)
            const m = byDay[d] ?? 0
            const lvl = m === 0 ? '' : m < 60 ? 'l1' : m < 150 ? 'l2' : 'l3'
            return <i key={d} className={lvl} title={`${fmtDate(d)}: ${fmtMin(m)}`} />
          })}
        </div>
      </div>

      <div className="grid g-main">
        <div className="stack">
          {(goalsToday.length > 0 || lateGoals.length > 0) && (
            <div className="card">
              <div className="card-h">
                <span className="label">Metas de hoje · {goalsToday.filter((g) => g.done).length}/{goalsToday.length}</span>
                <button className="btn sm ghost" onClick={() => go('calendario')}>Calendário <Icon name="right" size={14} /></button>
              </div>
              {lateGoals.length > 0 && (
                <div className="late-banner">
                  <span className="grow small"><b>{lateGoals.length} {lateGoals.length === 1 ? 'meta atrasada' : 'metas atrasadas'}.</b> Replaneje no calendário.</span>
                  <button className="btn sm primary" onClick={() => go('calendario')}>Replanejar</button>
                </div>
              )}
              {goalsToday.map((g) => <GoalItem key={g.id} g={g} />)}
            </div>
          )}
          {cyc && cyc.next && (
            <div className="card">
              <div className="card-h">
                <span className="label">Próximo no ciclo</span>
                <button className="btn sm ghost" onClick={() => go('ciclo')}>Ver ciclo <Icon name="right" size={14} /></button>
              </div>
              <div className="row">
                <span className="dot" style={{ background: data.subjects[cyc.next.subjectId]?.color, width: 12, height: 12 }} />
                <div className="grow">
                  <b>{data.subjects[cyc.next.subjectId]?.name}</b>
                  <div className="small muted">faltam {fmtMin(cyc.next.minutes - cyc.next.done)} de {fmtMin(cyc.next.minutes)} · volta {cyc.pct}% concluída</div>
                </div>
                <button className="btn primary sm" onClick={() => openStudy({ subjectId: cyc.next!.subjectId })}>Registrar</button>
              </div>
            </div>
          )}
          <div className="card">
            <div className="card-h">
              <span className="label">Revisões de hoje</span>
              <button className="btn sm ghost" onClick={() => go('revisoes')}>Todas <Icon name="right" size={14} /></button>
            </div>
            {reviewsToday.length ? (
              reviewsToday.slice(0, 5).map((r) => <ReviewItem key={r.id} r={r} />)
            ) : (
              <div className="muted small">Nenhuma revisão pendente para hoje.</div>
            )}
            {reviewsToday.length > 5 && <div className="small muted mt">+ {reviewsToday.length - 5} revisões</div>}
          </div>
          <div className="card">
            <div className="card-h">
              <span className="label">Estudo na semana</span>
              <span className="small muted">
                {fmtMin(week.minutes)}
                {prevWeek.minutes > 0 && (
                  <> · {week.minutes >= prevWeek.minutes ? '▲' : '▼'} {Math.abs(Math.round((100 * (week.minutes - prevWeek.minutes)) / prevWeek.minutes))}% vs. semana anterior</>
                )}
              </span>
            </div>
            <div style={{ height: 200 }}>
              <ResponsiveContainer>
                <BarChart data={weekChart} margin={{ top: 10, right: 0, left: -24, bottom: 0 }}>
                  <XAxis dataKey="d" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} tickFormatter={(v) => `${v}h`} />
                  <Tooltip formatter={(_v, _n, p) => [fmtMin((p.payload as { min: number }).min), 'Tempo']} cursor={{ fill: 'var(--soft)' }} />
                  <RBar dataKey="h" radius={[6, 6, 0, 0]} fill={col.c1} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <span className="label">Próxima prova</span>
            {nextExam ? (
              <div className="row mt">
                <Icon name="target" size={30} />
                <div>
                  <b>{nextExam.title}</b>
                  <div className="small muted">{fmtDate(nextExam.date, true)} · faltam <b>{diffDays(nextExam.date, t)}</b> dias</div>
                </div>
              </div>
            ) : (
              <div className="small muted mt">Cadastre a data da prova no <a href="#calendario" onClick={() => go('calendario')}>calendário</a> para ver a contagem regressiva.</div>
            )}
          </div>
          <div className="card">
            <div className="card-h">
              <span className="label">Metas da semana</span>
              <button className="btn sm ghost" onClick={() => go('ajustes')}><Icon name="settings" size={14} /></button>
            </div>
            <div className="small">Horas de estudo: <b>{fmtMin(week.minutes)}</b> / {goals.weeklyGoalMin ? fmtMin(goals.weeklyGoalMin) : 'sem meta'}</div>
            <div className="mt" style={{ marginTop: 6 }}><Bar pct={goals.weeklyGoalMin ? (100 * week.minutes) / goals.weeklyGoalMin : 0} /></div>
            <div className="small mt">Questões: <b>{week.qTotal}</b> / {goals.weeklyQuestionsGoal || 'sem meta'}</div>
            <div style={{ marginTop: 6 }}><Bar pct={goals.weeklyQuestionsGoal ? (100 * week.qTotal) / goals.weeklyQuestionsGoal : 0} kind="accent" /></div>
          </div>
          <div className="card">
            <span className="label">Disciplinas na semana</span>
            <div className="mt">
              {bySubjWeek.length ? (
                bySubjWeek.map(([sid, min]) => {
                  const s = data.subjects[sid]
                  const tt = totals(weekLogs.filter((l) => planSubjectOf(data, scope, l) === sid))
                  return (
                    <div key={sid} className="row small" style={{ padding: '5px 0' }}>
                      <span className="dot" style={{ background: s?.color }} />
                      <span className="grow">{s?.name}</span>
                      <PctTag pct={tt.pct} />
                      <b style={{ minWidth: 56, textAlign: 'right' }}>{fmtMin(min)}</b>
                    </div>
                  )
                })
              ) : (
                <div className="small muted">Nada registrado nesta semana ainda.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
