import { useMemo, useState } from 'react'
import { useUI } from '../uiStore'
import Consistency from './Consistency'
import { BalancePage } from '../components/Balance'
import Thermometer from './Thermometer'
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, CartesianGrid, ComposedChart, Legend } from 'recharts'
import { useColors, useScope } from '../hooks'
import { live } from '../store'
import { Bar, PctTag, Empty } from '../components/ui'
import { TYPE_LABEL } from '../components/StudyForm'
import { scopedLogs, totals, sumBy, planSubjectOf, editalProgress, countableTopics } from '../lib/stats'
import { addDays, diffDays, fmtDate, fmtMin, parseISO, relDays, today, WEEKDAYS } from '../lib/date'
import type { StudyType } from '../types'

const PERIODS = [
  { k: 7, l: '7 dias' },
  { k: 30, l: '30 dias' },
  { k: 90, l: '90 dias' },
  { k: 0, l: 'Desde o início' },
]

export default function Stats() {
  const tab = useUI((s) => s.statsTab)
  const setTab = useUI((s) => s.setStatsTab)
  return (
    <div className="stack">
      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        <button className={tab === 'desempenho' ? 'on' : ''} onClick={() => setTab('desempenho')}>Desempenho</button>
        <button className={tab === 'constancia' ? 'on' : ''} onClick={() => setTab('constancia')}>Constância</button>
        <button className={tab === 'balanco' ? 'on' : ''} onClick={() => setTab('balanco')}>Balanço e boletim</button>
        <button className={tab === 'termometro' ? 'on' : ''} onClick={() => setTab('termometro')}>Termômetro</button>
      </div>
      {tab === 'constancia' ? <Consistency /> : tab === 'balanco' ? <BalancePage /> : tab === 'termometro' ? <Thermometer /> : <Performance />}
    </div>
  )
}

function Performance() {
  const { data, scope } = useScope()
  const [period, setPeriod] = useState(30)
  const col = useColors()
  const TYPE_COLORS: Record<StudyType, string> = { teoria: col.c1, questoes: col.c2, revisao: col.bad, leitura: col.c3, videoaula: col.primary }
  const t = today()
  const allLogs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const firstDate = allLogs.length ? allLogs[allLogs.length - 1].date : t
  const from = period ? addDays(t, -(period - 1)) : firstDate
  const logs = allLogs.filter((l) => l.date >= from && l.date <= t)
  const tt = totals(logs)
  const nDays = diffDays(t, from) + 1
  const studiedDays = new Set(logs.filter((l) => l.minutes > 0).map((l) => l.date)).size
  const prog = editalProgress(data, scope)
  const doneInPeriod = countableTopics(data, scope).filter((x) => x.done && x.doneAt && x.doneAt >= from).length

  const days = Array.from({ length: Math.min(nDays, 400) }, (_, i) => addDays(from, i))
  const byDay = sumBy(logs, (l) => l.date, (l) => l.minutes)
  const qByDay = sumBy(logs, (l) => l.date, (l) => l.qTotal)
  const qrByDay = sumBy(logs, (l) => l.date, (l) => l.qRight)
  const series = days.map((d) => ({ d: fmtDate(d), h: +((byDay[d] ?? 0) / 60).toFixed(2), q: qByDay[d] ?? 0, pct: qByDay[d] ? Math.round((100 * (qrByDay[d] ?? 0)) / qByDay[d]) : null }))

  const subjIds = Array.from(new Set(logs.map((l) => planSubjectOf(data, scope, l))))
  const bySubj = subjIds
    .map((sid) => ({ s: data.subjects[sid], t: totals(logs.filter((l) => planSubjectOf(data, scope, l) === sid)) }))
    .filter((x) => x.s)
    .sort((a, b) => b.t.minutes - a.t.minutes)
  const maxMin = Math.max(1, ...bySubj.map((x) => x.t.minutes))
  const byType = Object.entries(sumBy(logs, (l) => l.type, (l) => l.minutes)).map(([k, v]) => ({ k: k as StudyType, v })).filter((x) => x.v > 0)
  const wd = sumBy(logs, (l) => String(parseISO(l.date).getDay()), (l) => l.minutes)
  const weekly = WEEKDAYS.map((w, i) => ({ w, h: +((wd[i] ?? 0) / 60).toFixed(2) }))
  const best = weekly.reduce((a, b) => (b.h > a.h ? b : a), weekly[0])

  const topicIds = Array.from(new Set(logs.filter((l) => l.topicId).map((l) => l.topicId!)))
  const byTopic = topicIds
    .map((id) => {
      const tl = logs.filter((l) => l.topicId === id)
      return { id, t: totals(tl), last: tl[0].date, sid: planSubjectOf(data, scope, tl[0]) }
    })
    .filter((x) => x.t.qTotal > 0)
    .sort((a, b) => (a.t.pct ?? 0) - (b.t.pct ?? 0))
  // avanço no edital: por disciplina (acumulado) e ao longo do tempo (concluídos por dia + total acumulado)
  const planSubjIds = scope.plan ? scope.plan.subjects.map((ps) => ps.subjectId) : live(data.subjects).map((x) => x.id)
  const advBySubj = planSubjIds
    .map((sid) => ({ s: data.subjects[sid], p: editalProgress(data, scope, sid) }))
    .filter((x) => x.s && !x.s.deleted && x.p.total > 0)
    .sort((a, b) => b.p.pct - a.p.pct || a.s.name.localeCompare(b.s.name))
  const doneTopics = countableTopics(data, scope).filter((x) => x.done && x.doneAt)
  const doneByDay = sumBy(doneTopics, (x) => x.doneAt!.slice(0, 10), () => 1)
  let acc = doneTopics.filter((x) => x.doneAt!.slice(0, 10) < from).length
  const advSeries = days.map((d) => {
    acc += doneByDay[d] ?? 0
    return { d: fmtDate(d), n: doneByDay[d] ?? 0, acc }
  })
  const errTotal = byTopic.reduce((a, x) => a + (x.t.qTotal - x.t.qRight), 0)
  const top3 = [...byTopic].sort((a, b) => b.t.qTotal - b.t.qRight - (a.t.qTotal - a.t.qRight)).slice(0, 3)
  const top3err = top3.reduce((a, x) => a + (x.t.qTotal - x.t.qRight), 0)

  if (!live(data.logs).length) return <div className="card"><Empty title="Sem dados ainda">As estatísticas aparecem depois dos primeiros registros de estudo.</Empty></div>

  return (
    <div className="stack">
      <div className="row wrap between">
        <div className="tabs">{PERIODS.map((p) => <button key={p.k} className={period === p.k ? 'on' : ''} onClick={() => setPeriod(p.k)}>{p.l}</button>)}</div>
        <span className="small muted">{fmtDate(from, true)} a {fmtDate(t, true)}</span>
      </div>
      {errTotal > 0 && top3.length > 0 && (
        <div className="shared-note">
          <span>⚠</span>
          <span>{top3.length} tópicos concentram {Math.round((100 * top3err) / errTotal)}% dos seus erros. O primeiro é <b>{data.topics[top3[0].id]?.title}</b>.</span>
        </div>
      )}
      <div className="grid g4">
        <div className="card kpi"><div className="label">Desempenho</div><div className="v">{tt.pct ?? '—'}{tt.pct != null && '%'}</div><div className="s">{tt.qTotal} questões · {tt.qRight} certas</div></div>
        <div className="card kpi"><div className="label">Tempo de estudo</div><div className="v">{fmtMin(tt.minutes)}</div><div className="s">{fmtMin(studiedDays ? tt.minutes / studiedDays : 0)} por dia estudado</div></div>
        <div className="card kpi"><div className="label">Constância</div><div className="v">{Math.round((100 * studiedDays) / nDays)}%</div><div className="s">{studiedDays} de {nDays} dias com estudo</div></div>
        <div className="card kpi"><div className="label">Progresso no edital</div><div className="v">{prog.pct}%</div><div className="s">+{doneInPeriod} concluídos no período · {prog.total - prog.done} pendentes</div></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <span className="label">Horas estudadas por dia</span>
          <div style={{ height: 220, marginTop: 10 }}>
            <ResponsiveContainer>
              <BarChart data={series} margin={{ left: -20, right: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="d" fontSize={10} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}h`} />
                <Tooltip formatter={(v) => [fmtMin(Number(v) * 60), 'Tempo']} cursor={{ fill: 'var(--soft)' }} />
                <RBar dataKey="h" fill={col.c1} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <span className="label">Questões resolvidas por dia</span>
          <div style={{ height: 220, marginTop: 10 }}>
            <ResponsiveContainer>
              <BarChart data={series} margin={{ left: -20, right: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="d" fontSize={10} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip formatter={(v) => [v, 'Questões']} cursor={{ fill: 'var(--soft)' }} />
                <RBar dataKey="q" fill={col.c2} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <span className="label">Desempenho ao longo do tempo</span>
        <div style={{ height: 220, marginTop: 10 }}>
          <ResponsiveContainer>
            <LineChart data={series} margin={{ left: -20, right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="d" fontSize={10} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis domain={[0, 100]} fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip formatter={(v) => [`${v}%`, 'Acertos']} />
              <Line dataKey="pct" stroke={col.primary} strokeWidth={2} connectNulls dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <span className="label">Horas por disciplina</span>
          <div className="mt">
            {bySubj.map((x) => (
              <div key={x.s.id} className="row small" style={{ padding: '6px 0' }}>
                <span style={{ width: '38%' }} className="grow">{x.s.name}</span>
                <div style={{ width: '40%' }}><Bar pct={(100 * x.t.minutes) / maxMin} color={x.s.color} /></div>
                <b style={{ width: 64, textAlign: 'right' }}>{fmtMin(x.t.minutes)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <span className="label">Desempenho por disciplina</span>
          <div className="mt">
            {bySubj.filter((x) => x.t.qTotal).map((x) => (
              <div key={x.s.id} className="row small" style={{ padding: '6px 0' }}>
                <span style={{ width: '38%' }} className="grow">{x.s.name}</span>
                <div style={{ width: '40%' }}><Bar pct={x.t.pct ?? 0} kind="ok" /></div>
                <span style={{ width: 64, textAlign: 'right' }}><PctTag pct={x.t.pct} /></span>
              </div>
            ))}
            {!bySubj.some((x) => x.t.qTotal) && <div className="small muted">Registre questões para ver o desempenho.</div>}
          </div>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="row between"><span className="label">Avanço no edital por disciplina</span><span className="xs muted">Acumulado</span></div>
          <div className="mt">
            {advBySubj.map((x) => (
              <div key={x.s.id} className="row small" style={{ padding: '6px 0' }} title={`${x.s.name}\n${x.p.done} de ${x.p.total} tópicos concluídos`}>
                <span style={{ width: '38%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} className="grow">{x.s.name}</span>
                <div style={{ width: '40%' }}><Bar pct={x.p.pct} color={x.s.color} /></div>
                <b style={{ width: 48, textAlign: 'right' }}>{x.p.pct}%</b>
              </div>
            ))}
            {!advBySubj.length && <div className="small muted">Monte um plano com tópicos para ver o avanço.</div>}
          </div>
        </div>
        <div className="card">
          <div className="row between"><span className="label">Avanço no edital ao longo do tempo</span><span className="xs muted">Concluídos por dia e no acumulado</span></div>
          <div style={{ height: 240, marginTop: 10 }}>
            <ResponsiveContainer>
              <ComposedChart data={advSeries} margin={{ left: -20, right: -12 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="d" fontSize={10} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis yAxisId="n" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis yAxisId="acc" orientation="right" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'var(--soft)' }} formatter={(v, n) => [`${v} ${Number(v) === 1 ? 'tópico' : 'tópicos'}`, n === 'n' ? 'Concluídos no dia' : 'Total acumulado']} />
                <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="xs" style={{ color: 'var(--muted)' }}>{v === 'n' ? 'Concluídos no período' : 'Total acumulado'}</span>} />
                <RBar yAxisId="n" dataKey="n" fill={col.c1} radius={[4, 4, 0, 0]} />
                <Line yAxisId="acc" dataKey="acc" stroke={col.c3} strokeWidth={2} dot={false} type="monotone" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <span className="label">Ritmo semanal</span>
          <div style={{ height: 200, marginTop: 10 }}>
            <ResponsiveContainer>
              <BarChart data={weekly} margin={{ left: -20, right: 4 }}>
                <XAxis dataKey="w" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}h`} />
                <Tooltip formatter={(v) => [fmtMin(Number(v) * 60), 'Tempo']} cursor={{ fill: 'var(--soft)' }} />
                <RBar dataKey="h" fill={col.c3} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {best.h > 0 && <div className="small muted" style={{ textAlign: 'center' }}>Seu melhor dia é <b>{best.w}</b>, com {fmtMin(best.h * 60)} no período.</div>}
        </div>
        <div className="card">
          <span className="label">Tempo por tipo de estudo</span>
          <div className="row" style={{ marginTop: 10 }}>
            <div style={{ width: 170, height: 170 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie isAnimationActive={false} data={byType} dataKey="v" nameKey="k" innerRadius={48} outerRadius={78} paddingAngle={2} stroke="none">
                    {byType.map((x) => <Cell key={x.k} fill={TYPE_COLORS[x.k]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grow">
              {byType.map((x) => (
                <div key={x.k} className="row small" style={{ padding: '4px 0' }}>
                  <span className="dot" style={{ background: TYPE_COLORS[x.k] }} />
                  <span className="grow">{TYPE_LABEL[x.k]}</span>
                  <b>{Math.round((100 * x.v) / (tt.minutes || 1))}%</b>
                  <span className="muted" style={{ width: 56, textAlign: 'right' }}>{fmtMin(x.v)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card flush">
        <div style={{ padding: '16px 20px 8px' }}>
          <span className="label">Desempenho por tópico</span>
          <div className="xs muted">Do pior aproveitamento para o melhor</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="t">
            <thead><tr><th className="hide-m">Disciplina</th><th>Tópico</th><th className="num">Tempo</th><th className="num">Questões</th><th className="num">Acertos</th><th className="num hide-m">Último estudo</th></tr></thead>
            <tbody>
              {byTopic.slice(0, 25).map((x) => (
                <tr key={x.id}>
                  <td className="hide-m muted">{data.subjects[x.sid]?.name}</td>
                  <td>{data.topics[x.id]?.title}</td>
                  <td className="num">{fmtMin(x.t.minutes)}</td>
                  <td className="num">{x.t.qTotal}</td>
                  <td className="num"><PctTag pct={x.t.pct} /></td>
                  <td className="num hide-m muted">{relDays(x.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!byTopic.length && <div className="empty small">Nenhuma questão registrada no período.</div>}
        </div>
      </div>
    </div>
  )
}
