import { useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Empty } from '../components/ui'
import { MockForm } from '../components/MockForm'
import { effectiveReviews, scopedLogs, totals } from '../lib/stats'
import { addDays, fmtDate, today } from '../lib/date'
import { CAUSE, causeSummary, errorsByTopic, openErrors, type PendingError } from '../lib/routine'

const PERIODS = [{ k: 7, l: '7 dias' }, { k: 30, l: '30 dias' }, { k: 90, l: '90 dias' }, { k: 0, l: 'Tudo' }]
const SHOWN = 8

/** Página só de análise: refazer os erros faz parte das revisões (ver src/lib/errorReviews.ts). */
export default function Errors() {
  const { data, scope } = useScope()
  const go = useUI((s) => s.go)
  const [period, setPeriod] = useState(30)
  const [all, setAll] = useState(false)
  const [mock, setMock] = useState(false)
  const t = today()
  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const inPeriod = logs.filter((l) => (!period || l.date > addDays(t, -period)) && l.date <= t)
  const sum = causeSummary(inPeriod)
  const topics = errorsByTopic(inPeriod)
  const shown = all ? topics : topics.slice(0, SHOWN)
  const open = openErrors(data.logs, t)
  const inScope = new Set(logs.map((l) => l.topicId ?? 'disciplina:' + l.subjectId))
  const pending = [...open.values()].filter((e) => e.topicId && inScope.has(e.key) && data.topics[e.topicId] && !data.topics[e.topicId].deleted)
  const toRedo = pending.reduce((a, e) => a + e.count, 0)
  const next = useMemo(() => {
    const m = new Map<string, string>()
    for (const r of effectiveReviews(live(data.reviews), t)) if (r.status === 'pendente' && (m.get(r.topicId) ?? '9999') > r.dueDate) m.set(r.topicId, r.dueDate)
    return m
  }, [data.reviews, t])

  // um simulado = os registros do mesmo dia, inclusive os de disciplinas de fora do plano
  const mocks = [...new Set(logs.filter((l) => l.routine === 'simulado').map((l) => l.date))].slice(0, 6).map((d) => {
    const ls = live(data.logs).filter((l) => l.routine === 'simulado' && l.date === d)
    return { d, t: totals(ls), note: ls[0].note }
  })

  const status = (e: PendingError) => {
    if (!e.topicId) return <span>Registro sem tópico: não entra nas revisões. Para incluir, edite no Histórico e escolha o tópico.</span>
    const n = open.get(e.key)?.count ?? 0
    if (!n) return <span className="tag ok">Todos refeitos</span>
    const due = next.get(e.topicId)
    return <span><b>{n}</b> para refazer{due ? <> · {due <= t ? 'na revisão de hoje' : <>na revisão de {fmtDate(due, true)}</>}</> : ''}</span>
  }

  const row = (e: PendingError & { total: number }) => {
    const causes = (Object.entries(e.causes) as [keyof typeof CAUSE, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
    const s = data.subjects[e.subjectId]
    return (
      <div key={e.key} className="rev-item">
        <span className="err-n" title={`${e.count} ${e.count === 1 ? 'questão errada' : 'questões erradas'} de ${e.total} no período`}>{e.count}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <b className="rev-title">{e.topicId ? data.topics[e.topicId]?.title ?? '(tópico removido)' : 'Sem tópico'}</b>
          <div className="rev-subj" style={{ color: s?.color }}>{s?.name}</div>
          <div className="rev-meta">
            <span>errou {Math.round((100 * e.count) / e.total)}% de {e.total}</span>
            {causes.map(([c, n]) => <span key={c} className="tag">{CAUSE[c].short}: {n}</span>)}
            {e.unclassified > 0 && <span className="xs">{e.unclassified} sem motivo marcado</span>}
          </div>
          <div className="small" style={{ marginTop: 4 }}>{status(e)}</div>
          {causes[0] && <div className="xs muted" style={{ marginTop: 4 }}>{CAUSE[causes[0][0]].fix}</div>}
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="row"><div className="tabs">{PERIODS.map((p) => <button key={p.k} className={period === p.k ? 'on' : ''} onClick={() => setPeriod(p.k)}>{p.l}</button>)}</div></div>
      <div className="grid g-main">
        <div className="card">
          <div className="card-h">
            <span className="label">Onde você erra{topics.length > 0 && ` · ${topics.length} ${topics.length === 1 ? 'assunto' : 'assuntos'}`}</span>
          </div>
          <div className="shared-note" style={{ marginBottom: 10 }}>
            <Icon name="review" size={16} />
            <span className="grow">{toRedo ? <><b>{toRedo} {toRedo === 1 ? 'erro' : 'erros'} para refazer</b> ao todo, em {pending.length} {pending.length === 1 ? 'assunto' : 'assuntos'}. Você não precisa cuidar deles aqui: cada revisão já começa pelos erros do assunto.</> : 'Nenhum erro para refazer. Os próximos entram sozinhos nas revisões do assunto.'}</span>
            {toRedo > 0 && <button className="btn sm" onClick={() => go('revisoes')}>Ver revisões</button>}
          </div>
          {topics.length ? (
            <>
              {shown.map(row)}
              {topics.length > SHOWN && <button className="btn sm ghost mt" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Ver mais ${topics.length - SHOWN}`}</button>}
            </>
          ) : (
            <Empty title="Nenhum erro no período">Quando você registrar questões com erros, os assuntos aparecem aqui.</Empty>
          )}
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-h"><span className="label">Por que errei</span></div>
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
