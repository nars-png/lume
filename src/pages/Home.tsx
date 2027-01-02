import { useMemo, useState } from 'react'
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useColors, useScope } from '../hooks'
import { useUI } from '../uiStore'
import { useStore, live } from '../store'
import { Icon } from '../components/Icon'
import { Bar, PctTag, Empty } from '../components/ui'
import { addDays, diffDays, fmtDate, fmtMin, longWeekday, startOfWeek, today, WEEKDAYS, parseISO } from '../lib/date'
import { editalProgress, scopedLogs, streak, totals, sumBy, planSubjectOf } from '../lib/stats'
import { cycleProgress } from './Cycle'
import { TodayPanel, goalsInScope } from '../components/Goals'
import { RoutineNowCard } from '../components/DayBlocks'
import { RemindersCard } from '../components/Reminders'
import { BulletinCard } from '../components/Bulletins'
import { AwardsCard } from '../components/Challenges'
import { SundayBalance } from '../components/Balance'
import { BackupNotice } from '../components/Backup'
import { isSunday } from '../lib/balance'
import { WeeklyGoalsModal } from '../components/WeeklyGoals'
import { weeklyTargets } from '../lib/weekly'
import { holdOf } from '../lib/hold'
import { quoteOfDay } from '../lib/quotes'
import { bestStreak, dayMarks, minutesByDay } from '../lib/consistency'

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
  const nextExam = [
    ...live(data.events).filter((e) => e.kind === 'prova'),
    ...live(data.plans).filter((p) => p.examDate && !p.archived).map((p) => ({ id: p.id, date: p.examDate!, title: p.name, planId: p.id })),
  ]
    .filter((e) => e.date >= t && (!scope.plan || !e.planId || e.planId === scope.plan.id))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0]
  const cycle = scope.plan ? live(data.cycles).find((c) => c.planId === scope.plan!.id) : undefined
  const cyc = cycle ? cycleProgress(data, scope, cycle) : null
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const setStatsTab = useUI((s) => s.setStatsTab)
  const quote = quoteOfDay(t)
  const studiedDays = useMemo(() => minutesByDay(logs), [logs])
  const record = bestStreak(studiedDays)
  const scopedGoals = goalsInScope(data, scope)
  const target = weeklyTargets(data.settings, scopedGoals, logs, wk, t)
  const autoTarget = weeklyTargets({ ...data.settings, weeklyGoalMode: 'auto' }, scopedGoals, logs, wk, t)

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
        <div className="card quote">
          <span className="q">“</span>
          <div>
            <p className="small">{quote.text}</p>
            {quote.author && <div className="xs muted" style={{ marginTop: 4 }}>— {quote.author}</div>}
          </div>
        </div>
      </div>

      {isSunday(t) ? <SundayBalance /> : <BackupNotice />}

      <div className="card">
        <div className="card-h">
          <span className="label">Constância nos últimos 30 dias</span>
          <button className="btn sm ghost" onClick={() => { setStatsTab('constancia'); go('estatisticas') }}>Ver detalhes <Icon name="right" size={14} /></button>
        </div>
        <div className="small" style={{ marginBottom: 10 }}>
          <Icon name="flame" size={15} /> <b>{st} {st === 1 ? 'dia seguido' : 'dias seguidos'}</b>. Seu recorde é de <b>{record} {record === 1 ? 'dia' : 'dias'}</b>.
        </div>
        <div className="streak marks">
          {dayMarks(studiedDays, t, 30, data.settings.restDays ?? []).map(({ date: d, mark }) => {
            const m = byDay[d] ?? 0
            const head = `${longWeekday(d)}, ${fmtDate(d)}`
            const tip = mark === 'ok' || m > 0 ? `${head}\n${fmtMin(m)} estudados` : mark === 'miss' ? `${head}\nsem estudo` : mark === 'rest' ? `${head}\nfolga` : `${head}\nnada registrado ainda`
            return (
              <i key={d} className={mark + (d === t ? ' today' : '')} title={tip}>
                {mark === 'ok' && <Icon name="check" size={13} />}
                {mark === 'miss' && <Icon name="x" size={11} />}
              </i>
            )
          })}
        </div>
      </div>

      <div className="grid g-main">
        <div className="stack">
          <RoutineNowCard />
          <TodayPanel />
          <BulletinCard />
          {cyc && cyc.next && !holdOf(scope.plan, t) && (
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
          <RemindersCard />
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
              <div className="row" style={{ gap: 6 }}>
                <span className="tag">{target.mode === 'auto' ? (target.hasPlan ? 'automática' : 'automática · sem metas na semana') : 'manual'}</span>
                <button className="btn sm ghost" aria-label="Configurar metas da semana" onClick={() => setWeeklyOpen(true)}><Icon name="settings" size={14} /></button>
              </div>
            </div>
            <div className="small">Horas de estudo: <b>{fmtMin(week.minutes)}</b> / {target.minutes ? fmtMin(target.minutes) : 'sem meta'}</div>
            <div className="mt" style={{ marginTop: 6 }}><Bar pct={target.minutes ? (100 * week.minutes) / target.minutes : 0} /></div>
            <div className="small mt">Questões: <b>{week.qTotal}</b> / {target.questions || 'sem meta'}</div>
            <div style={{ marginTop: 6 }}><Bar pct={target.questions ? (100 * week.qTotal) / target.questions : 0} kind="accent" /></div>
            {weeklyOpen && <WeeklyGoalsModal settings={data.settings} auto={autoTarget} onClose={() => setWeeklyOpen(false)} />}
          </div>
          <AwardsCard />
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
