import { useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Empty } from '../components/ui'
import { MockForm } from '../components/MockForm'
import { CauseReview } from '../components/CauseReview'
import { Picker } from '../components/Picker'
import { effectiveReviews, scopedLogs, totals } from '../lib/stats'
import { addDays, fmtDate, today } from '../lib/date'
import { CAUSE, MIN_CLASSIFIED, causeGroups, causeSummary, errorsBySubject, errorsByTopic, openErrors, unmarked, type PendingError } from '../lib/routine'

const PERIODS = [{ k: 7, l: '7 dias' }, { k: 30, l: '30 dias' }, { k: 90, l: '90 dias' }, { k: 0, l: 'Tudo' }]
const SHOWN = 8

/** Página só de análise: refazer os erros faz parte das revisões (ver src/lib/errorReviews.ts). */
export default function Errors() {
  const { data, scope } = useScope()
  const go = useUI((s) => s.go)
  const [period, setPeriod] = useState(30)
  const [all, setAll] = useState(false)
  const [mock, setMock] = useState(false)
  const [marking, setMarking] = useState(false)
  const [subj, setSubj] = useState<string | null>(null)
  const t = today()
  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const allInPeriod = logs.filter((l) => (!period || l.date > addDays(t, -period)) && l.date <= t)
  const subjects = errorsBySubject(allInPeriod)
  // a disciplina escolhida sai do filtro se não tiver erros no período ou no plano aberto
  const only = subj && subjects.some((s) => s.subjectId === subj) ? subj : null
  const inPeriod = only ? allInPeriod.filter((l) => l.subjectId === only) : allInPeriod
  const before = period ? logs.filter((l) => l.date <= addDays(t, -period) && l.date > addDays(t, -2 * period) && (!only || l.subjectId === only)) : []
  const sum = causeSummary(inPeriod)
  const groups = causeGroups(sum, causeSummary(before))
  const top = sum.causes[0]
  const noCause = inPeriod.filter((l) => unmarked(l) > 0)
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
      <div className="row wrap">
        <div className="tabs">{PERIODS.map((p) => <button key={p.k} className={period === p.k ? 'on' : ''} onClick={() => setPeriod(p.k)}>{p.l}</button>)}</div>
        {(subjects.length > 1 || only) && (
          <div style={{ width: 250 }}>
            <Picker value={only} options={subjects.map((s) => ({ value: s.subjectId, label: data.subjects[s.subjectId]?.name ?? '(disciplina removida)' }))} onChange={setSubj} placeholder="Todas as disciplinas" emptyLabel="Todas as disciplinas" searchPlaceholder="Buscar disciplina" ariaLabel="Disciplina" />
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-h">
          <span className="label">De onde vêm seus erros{only && ` · ${data.subjects[only]?.name}`}</span>
          {sum.wrong > 0 && <span className="small muted">{sum.classified} de {sum.wrong} {sum.wrong === 1 ? 'erro' : 'erros'} com motivo</span>}
        </div>
        {sum.classified > 0 ? (
          <>
            <div className="why">
              {groups.map((g) => (
                <section key={g.v}>
                  <div className="why-pct">{g.pct}%</div>
                  <b className="small">{g.l}</b>
                  <div className="xs muted">
                    {g.n} {g.n === 1 ? 'erro' : 'erros'}
                    {g.delta != null && ` · ${g.delta === 0 ? 'igual aos' : `${Math.abs(g.delta)} ${Math.abs(g.delta) === 1 ? 'ponto' : 'pontos'} ${g.delta > 0 ? 'a mais' : 'a menos'} que nos`} ${period} dias anteriores`}
                  </div>
                  {g.causes.map((c) => (
                    <div key={c.v} className="why-row">
                      <div className="row between small"><span>{CAUSE[c.v].l}</span><span><b>{c.pct}%</b> <span className="muted">({c.n})</span></span></div>
                      <Bar pct={c.pct} kind="accent" />
                    </div>
                  ))}
                </section>
              ))}
            </div>
            <div className="shared-note" style={{ marginTop: 14 }}><Icon name="target" size={16} /><span><b>O que mais pesa: {CAUSE[top.v].l.toLowerCase()}.</b> {CAUSE[top.v].fix}</span></div>
            {sum.classified < MIN_CLASSIFIED && <div className="xs muted" style={{ marginTop: 8 }}>Ainda são poucos erros marcados, então as porcentagens mudam bastante a cada registro.</div>}
          </>
        ) : (
          <div className="small muted">{sum.wrong ? 'Nenhum erro do período tem o motivo marcado. Marque os que você lembra para ver a porcentagem de cada um.' : 'Nenhuma questão errada no período.'}</div>
        )}
        {noCause.length > 0 && <button className="btn sm mt" onClick={() => setMarking(true)}><Icon name="edit" size={14} /> Marcar os motivos que faltam ({noCause.reduce((a, l) => a + unmarked(l), 0)})</button>}
      </div>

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
            <div className="card-h"><span className="label">Erros por disciplina</span></div>
            {subjects.map((x) => {
              const s = data.subjects[x.subjectId]
              const pct = Math.round((100 * x.wrong) / x.total)
              const on = only === x.subjectId
              return (
                <button key={x.subjectId} className={'why-subj' + (on ? ' on' : '')} aria-pressed={on} title={on ? 'Voltar a todas as disciplinas' : 'Ver só esta disciplina'} onClick={() => setSubj(on ? null : x.subjectId)}>
                  <div className="row between small"><span><span className="dot" style={{ background: s?.color }} /> {s?.name ?? '(disciplina removida)'}</span><b>{pct}%</b></div>
                  <Bar pct={pct} kind="accent" />
                  <div className="xs muted">errou {x.wrong} de {x.total}{x.causes[0] && <> · principal motivo: {CAUSE[x.causes[0].v].short.toLowerCase()} ({x.causes[0].pct}%)</>}</div>
                </button>
              )
            })}
            {!subjects.length && <div className="small muted">Nenhuma questão errada no período.</div>}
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
      {marking && <CauseReview logs={noCause} onClose={() => setMarking(false)} />}
      {mock && <MockForm onClose={() => setMock(false)} />}
    </div>
  )
}
