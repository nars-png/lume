import { useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Empty } from '../components/ui'
import { MockForm } from '../components/MockForm'
import { scopedLogs, totals } from '../lib/stats'
import { addDays, fmtDate, fmtMin, today, WEEKDAYS } from '../lib/date'
import { CAUSE, causeSummary, pendingErrors, routineOf, topicPriority, type PendingError } from '../lib/routine'

const PERIODS = [{ k: 7, l: '7 dias' }, { k: 30, l: '30 dias' }, { k: 90, l: '90 dias' }]
/** tempo médio por assunto no caderno, para sugerir quantos cabem na sessão */
const PER_TOPIC_MIN = 15

export default function Errors() {
  const { data, scope } = useScope()
  const openStudy = useUI((s) => s.openStudy)
  const [period, setPeriod] = useState(30)
  const [all, setAll] = useState(false)
  const [mock, setMock] = useState(false)
  const t = today()
  const rt = routineOf(data.settings)
  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const pending = useMemo(() => pendingErrors(logs, t, topicPriority(data, scope.plan, t)), [data, scope, logs, t])
  const inPeriod = logs.filter((l) => l.date > addDays(t, -period) && l.date <= t)
  const sum = causeSummary(inPeriod)
  const fits = Math.max(1, Math.floor(rt.errorsMin / PER_TOPIC_MIN))
  const shown = all ? pending : pending.slice(0, fits)

  // um simulado = os registros do mesmo dia, inclusive os de disciplinas de fora do plano
  const mocks = [...new Set(logs.filter((l) => l.routine === 'simulado').map((l) => l.date))].slice(0, 6).map((d) => {
    const ls = live(data.logs).filter((l) => l.routine === 'simulado' && l.date === d)
    return { d, t: totals(ls), note: ls[0].note }
  })

  const row = (e: PendingError) => {
    const main = (Object.entries(e.causes) as [keyof typeof CAUSE, number][]).sort((a, b) => b[1] - a[1])[0]
    const s = data.subjects[e.subjectId]
    return (
      <div key={e.key} className="rev-item">
        <span className="err-n" title={`${e.count} ${e.count === 1 ? 'questão errada' : 'questões erradas'} desde a última revisão no caderno`}>{e.count}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <b className="rev-title">{e.topicId ? data.topics[e.topicId]?.title ?? '(tópico removido)' : 'Sem tópico'}</b>
          <div className="rev-subj" style={{ color: s?.color }}>{s?.name}</div>
          <div className="rev-meta">
            {(Object.entries(e.causes) as [keyof typeof CAUSE, number][]).sort((a, b) => b[1] - a[1]).map(([c, n]) => <span key={c} className="tag">{CAUSE[c].short}: {n}</span>)}
            {e.unclassified > 0 && <span className="xs">{e.unclassified} sem motivo marcado</span>}
            <span>último erro em {fmtDate(e.lastDate)}</span>
          </div>
          {main && <div className="xs muted" style={{ marginTop: 4 }}>{CAUSE[main[0]].fix}</div>}
        </div>
        <button className="btn sm primary" onClick={() => openStudy({ type: 'questoes', subjectId: e.subjectId, topicId: e.topicId, routine: 'erros', minutes: PER_TOPIC_MIN })}><Icon name="check" size={13} /> Refiz</button>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="grid g-main">
        <div className="card">
          <div className="card-h">
            <span className="label">Para refazer{pending.length > 0 && ` · ${pending.length} ${pending.length === 1 ? 'assunto' : 'assuntos'}`}</span>
            <span className="small muted">{rt.errorsDay == null ? 'sem dia fixo' : `${WEEKDAYS[rt.errorsDay]} · ${fmtMin(rt.errorsMin)}`}</span>
          </div>
          {pending.length ? (
            <>
              <div className="small muted" style={{ marginBottom: 6 }}>Erros dos últimos 30 dias que ainda não voltaram ao caderno. Primeiro os assuntos que mais caem e os de acerto baixo.</div>
              {shown.map(row)}
              {pending.length > fits && <button className="btn sm ghost mt" onClick={() => setAll(!all)}>{all ? `Mostrar só os ${fits} que cabem na sessão` : `Ver mais ${pending.length - fits}`}</button>}
            </>
          ) : (
            <Empty title="Nenhum erro para refazer">Quando você registrar questões com erros, os assuntos aparecem aqui.</Empty>
          )}
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-h"><span className="label">Por que errei</span></div>
            <div className="tabs" style={{ marginBottom: 10 }}>{PERIODS.map((p) => <button key={p.k} className={period === p.k ? 'on' : ''} onClick={() => setPeriod(p.k)}>{p.l}</button>)}</div>
            {sum.causes.map((c) => (
              <div key={c.v} style={{ marginBottom: 10 }}>
                <div className="row between small"><span>{CAUSE[c.v].l}</span><b>{c.n} · {c.pct}%</b></div>
                <Bar pct={c.pct} kind="accent" />
              </div>
            ))}
            {sum.causes.length > 0 && <div className="shared-note"><Icon name="target" size={16} /><span><b>Ajuste:</b> {CAUSE[sum.causes[0].v].fix}</span></div>}
            <div className="xs muted" style={{ marginTop: 8 }}>
              {!sum.wrong ? 'Nenhuma questão errada no período.' : sum.classified ? `${sum.classified} de ${sum.wrong} erros com motivo marcado.` : `${sum.wrong} erros no período, nenhum com motivo marcado. Ao registrar questões, marque em “Por que errei?”.`}
            </div>
          </div>
          <div className="card">
            <div className="card-h">
              <span className="label">Simulados</span>
              <button className="btn sm" onClick={() => setMock(true)}><Icon name="plus" size={14} /> Simulado</button>
            </div>
            {mocks.map((m) => (
              <div key={m.d} className="list-item small">
                <div className="grow"><b>{fmtDate(m.d)}</b> <span className="muted">{m.note.replace(/^Simulado:? ?/, '')}</span></div>
                <span>{m.t.qRight}/{m.t.qTotal}</span><b>{m.t.pct}%</b>
              </div>
            ))}
            {!mocks.length && <div className="small muted">Nenhum simulado registrado ainda.</div>}
          </div>
        </div>
      </div>
      {mock && <MockForm onClose={() => setMock(false)} />}
    </div>
  )
}
