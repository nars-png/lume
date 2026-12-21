import { useEffect, useMemo, useRef, useState } from 'react'
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid } from 'recharts'
import { useColors, useScope } from '../hooks'
import { Icon } from '../components/Icon'
import { Empty } from '../components/ui'
import { goalsInScope } from '../components/Goals'
import { scopedLogs, streak } from '../lib/stats'
import { addDays, fmtDate, fmtMin, MONTHS, parseISO, startOfWeek, toISO, today, WEEKDAYS, longWeekday } from '../lib/date'
import { bestStreak, byWeekday, lastWeeks, minutesByDay, monthsOfYear, runs } from '../lib/consistency'

const MON = MONTHS.map((m) => m.slice(0, 3))
const lvl = (m: number) => (m <= 0 ? '' : m < 60 ? 'l1' : m < 150 ? 'l2' : 'l3')

/** Mapa comportamental: como está a rotina de estudos por dia, semana, mês e ano. */
export default function Consistency() {
  const { data, scope } = useScope()
  const col = useColors()
  const t = today()
  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const studied = useMemo(() => minutesByDay(logs), [logs])
  const goals = useMemo(() => goalsInScope(data, scope), [data, scope])
  const [year, setYear] = useState(Number(t.slice(0, 4)))
  const heatRef = useRef<HTMLDivElement>(null)
  // no celular o mapa rola: começa mostrando os meses mais recentes
  useEffect(() => {
    if (heatRef.current) heatRef.current.scrollLeft = heatRef.current.scrollWidth
  }, [year, studied.size])

  if (!studied.size) return <div className="card"><Empty title="Sem dados ainda">A constância aparece depois dos primeiros registros de estudo.</Empty></div>

  const first = [...studied.keys()].sort()[0]
  const cur = streak(logs, t, addDays)
  const best = bestStreak(studied)
  const months = monthsOfYear(studied, year)
  const monthSeries = months.map((m) => ({ m: MON[m.month], h: +(m.minutes / 60).toFixed(1), dias: m.days }))
  const yearMin = months.reduce((a, m) => a + m.minutes, 0)
  const yearDays = months.reduce((a, m) => a + m.days, 0)
  const weeks = lastWeeks(studied, goals, t, 12).filter((w) => w.start >= startOfWeek(first))

  // heatmap do ano: colunas = semanas (começando no domingo), linhas = dias da semana
  const jan1 = `${year}-01-01`
  const gridStart = addDays(jan1, -parseISO(jan1).getDay())
  const cols = Math.ceil((parseISO(`${year}-12-31`).getTime() - parseISO(gridStart).getTime()) / 86400000 / 7) + 1
  const heat = Array.from({ length: cols }, (_, c) => Array.from({ length: 7 }, (_, r) => addDays(gridStart, c * 7 + r)))

  // linha de sequências: últimos 90 dias (ou desde o primeiro estudo)
  const seqFrom = first > addDays(t, -89) ? first : addDays(t, -89)
  const seq = runs(studied, seqFrom, t)
  const seqTotal = seq.reduce((a, r) => a + r.days, 0)

  // ritmo por dia da semana: últimos 90 dias
  const wd = byWeekday(studied, seqFrom, t)
  const wdSeries = WEEKDAYS.map((w, i) => ({ w, h: +((wd[i].total ? wd[i].minutes / wd[i].total : 0) / 60).toFixed(2), pct: wd[i].total ? Math.round((100 * wd[i].days) / wd[i].total) : 0 }))
  const bestWd = wdSeries.reduce((a, b) => (b.h > a.h ? b : a), wdSeries[0])
  const worstWd = wdSeries.reduce((a, b) => (b.pct < a.pct ? b : a), wdSeries[0])

  return (
    <div className="stack">
      <div className="grid g4">
        <div className="card kpi"><div className="label">Sequência atual</div><div className="v"><Icon name="flame" size={22} /> {cur} <small>{cur === 1 ? 'dia' : 'dias'}</small></div><div className="s">Recorde: <b>{best} {best === 1 ? 'dia' : 'dias'}</b></div></div>
        <div className="card kpi"><div className="label">Dias estudados em {year}</div><div className="v">{yearDays}</div><div className="s">{fmtMin(yearMin)} no ano</div></div>
        <div className="card kpi"><div className="label">Média por dia estudado</div><div className="v">{fmtMin(yearDays ? yearMin / yearDays : 0)}</div><div className="s">em {year}</div></div>
        <div className="card kpi"><div className="label">Últimos 90 dias</div><div className="v">{Math.round((100 * seq.filter((r) => r.studying).reduce((a, r) => a + r.days, 0)) / (seqTotal || 1))}%</div><div className="s">dos dias com estudo</div></div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="label">Produtividade mensal · {year}</span>
          <div className="row">
            <button className="btn icon sm" aria-label="Ano anterior" onClick={() => setYear(year - 1)}><Icon name="left" size={14} /></button>
            <b>{year}</b>
            <button className="btn icon sm" aria-label="Próximo ano" disabled={year >= Number(t.slice(0, 4))} onClick={() => setYear(year + 1)}><Icon name="right" size={14} /></button>
          </div>
        </div>
        <div style={{ height: 220 }}>
          <ResponsiveContainer>
            <AreaChart data={monthSeries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} tickFormatter={(v) => `${v}h`} />
              <Tooltip formatter={(v, _n, p) => [`${v}h em ${(p.payload as { dias: number }).dias} dias`, 'Estudo']} />
              <Area type="monotone" dataKey="h" stroke={col.primary} fill={col['primary-soft']} strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div className="card-h"><span className="label">Mapa do ano · {year}</span><span className="xs muted">quanto mais forte, mais horas no dia</span></div>
        <div className="heat-wrap" ref={heatRef}>
          <div className="heat" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {heat.map((week, c) => week.map((d, r) => (
              <i key={d} style={{ gridColumn: c + 1, gridRow: r + 1 }} className={d.startsWith(String(year)) ? lvl(studied.get(d) ?? 0) + (d > t ? ' fut' : '') : 'out'} title={`${longWeekday(d)}, ${fmtDate(d, true)}\n${fmtMin(studied.get(d) ?? 0)} estudados`} />
            )))}
          </div>
        </div>
        <div className="row xs muted" style={{ justifyContent: 'flex-end', gap: 4, marginTop: 8 }}>
          menos <span className="streak" style={{ display: 'inline-flex', gap: 3 }}><i style={{ width: 11, height: 11 }} /><i className="l1" style={{ width: 11, height: 11 }} /><i className="l2" style={{ width: 11, height: 11 }} /><i className="l3" style={{ width: 11, height: 11 }} /></span> mais
        </div>
      </div>

      <div className="card">
        <div className="card-h"><span className="label">Sequências e intervalos · desde {fmtDate(seqFrom)}</span><span className="tag warn">Maior: {Math.max(0, ...seq.filter((r) => r.studying).map((r) => r.days))} dias</span></div>
        <div className="seq">
          {seq.map((r) => (
            <span key={r.start} className={r.studying ? 'on' : ''} style={{ flexGrow: r.days }} title={`${fmtDate(r.start)} a ${fmtDate(r.end)}: ${r.days} ${r.days === 1 ? 'dia' : 'dias'} ${r.studying ? 'estudando' : 'sem estudo'}`}>
              {r.days >= 3 ? `${r.days}d` : ''}
            </span>
          ))}
        </div>
        <div className="row xs muted mt" style={{ gap: 14 }}><span><i className="dot" style={{ background: 'var(--primary)' }} /> estudando</span><span><i className="dot" style={{ background: 'var(--soft)' }} /> intervalo</span></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <span className="label">Ritmo por dia da semana · últimos 90 dias</span>
          <div style={{ height: 200 }} className="mt">
            <ResponsiveContainer>
              <BarChart data={wdSeries} margin={{ top: 10, right: 0, left: -24, bottom: 0 }}>
                <XAxis dataKey="w" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={11} tickFormatter={(v) => `${v}h`} />
                <Tooltip formatter={(v, _n, p) => [`${fmtMin(Number(v) * 60)} em média · estudou em ${(p.payload as { pct: number }).pct}% desses dias`, '']} cursor={{ fill: 'var(--soft)' }} />
                <RBar dataKey="h" fill={col.c2} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="small muted">Seu dia mais forte é <b>{bestWd.w}</b> ({fmtMin(bestWd.h * 60)} em média). O dia em que você mais falha é <b>{worstWd.w}</b> (estudou em {worstWd.pct}% deles).</div>
        </div>

        <div className="card">
          <span className="label">Semanas · últimas {weeks.length}</span>
          <table className="t mt">
            <thead><tr><th>Semana</th><th>Dias</th><th>Horas</th><th>Metas</th></tr></thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.start}>
                  <td>{fmtDate(w.start)} a {fmtDate(addDays(w.start, 6))}</td>
                  <td><span className={'tag ' + (w.days >= 6 ? 'ok' : w.days >= 4 ? 'warn' : w.days ? 'bad' : '')}>{w.days}/7</span></td>
                  <td>{fmtMin(w.minutes)}</td>
                  <td>{w.goalsTotal ? `${w.goalsDone}/${w.goalsTotal}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <span className="label">Comparativo mensal · {year}</span>
        <div className="months mt">
          {months.map((m, i) => {
            const prev = i ? months[i - 1].minutes : 0
            const var_ = prev ? Math.round((100 * (m.minutes - prev)) / prev) : null
            const future = toISO(new Date(year, m.month, 1)) > t
            return (
              <div key={m.month} className={'month' + (future ? ' fut' : '')}>
                <div className="label">{MON[m.month]}</div>
                <div><b style={{ fontSize: '1.3rem' }}>{m.days}</b> <span className="small muted">dias</span></div>
                <div className="small">{fmtMin(m.minutes)}</div>
                {var_ != null && m.minutes > 0 && <div className={'xs ' + (var_ >= 0 ? 'up' : 'down')}>{var_ >= 0 ? '▲' : '▼'} {Math.abs(var_)}% vs. mês anterior</div>}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
