import { useMemo, useState } from 'react'
import { useData, useScope } from '../hooks'
import { Icon } from './Icon'
import { Empty, PctTag } from './ui'
import { diffDays, fmtDate, fmtMin, today } from '../lib/date'
import { rulesOf } from '../lib/goals'
import { buildReport, firstDay, MIN_DAYS, MIN_QUESTIONS, MIN_SUBJECT_QUESTIONS, openingPeriod, periodLabel, periodOf, rate, type Metric, type MetricId, type PeriodKind, type Rate, type Verdict } from '../lib/report'
import { planSubjectOf, reviewsInScope, scopedLogs } from '../lib/stats'

const VERDICT: Record<Verdict, { l: string; c: string }> = {
  subiu: { l: '▲ Subiu', c: 'ok' },
  caiu: { l: '▼ Caiu', c: 'bad' },
  igual: { l: 'Sem mudança clara', c: '' },
  pouco: { l: 'Poucos dados', c: '' },
}
const VerdictTag = ({ v }: { v: Verdict }) => <span className={'tag ' + VERDICT[v].c}>{VERDICT[v].l}</span>

const pctText = (v: number) => `${Math.round(v)}%`
const ROWS: Record<MetricId, { l: string; hint: string; f: (v: number) => string }> = {
  constancia: { l: 'Constância', hint: 'dias com estudo, sem contar as folgas', f: pctText },
  tempo: { l: 'Tempo por dia', hint: 'média, sem contar as folgas', f: fmtMin },
  questoes: { l: 'Questões por dia', hint: 'média, sem contar as folgas', f: (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 }) },
  acerto: { l: 'Acerto', hint: 'em todas as questões', f: pctText },
  revisoes: { l: 'Revisões em dia', hint: 'feitas até 2 dias depois da data', f: pctText },
}

const KIND: Record<PeriodKind, { prev: string; next: string; before: string }> = {
  mes: { prev: 'Mês anterior', next: 'Próximo mês', before: 'mês anterior' },
  trimestre: { prev: 'Trimestre anterior', next: 'Próximo trimestre', before: 'trimestre anterior' },
  semestre: { prev: 'Semestre anterior', next: 'Próximo semestre', before: 'semestre anterior' },
}

function headline(metrics: Metric[], before: string): string {
  const n = (v: Verdict) => metrics.filter((m) => m.verdict === v).length
  const [up, down, same] = [n('subiu'), n('caiu'), n('igual')]
  if (!up && !down) return same ? `Você manteve o ritmo do ${before}.` : 'Ainda há poucos dados para comparar.'
  const parts = [up && `${up} ${up === 1 ? 'medida subiu' : 'medidas subiram'}`, down && `${down} ${down === 1 ? 'caiu' : 'caíram'}`, same && `${same} sem mudança clara`].filter(Boolean) as string[]
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}.` : `${parts[0]}.`
}

const score = (r: Rate) => (r.of ? Math.round(rate(r)!) : null)

/** Boletim de um mês, trimestre ou semestre: ela contra ela mesma. */
export function ReportPage({ kind }: { kind: PeriodKind }) {
  const { scope } = useScope()
  const data = useData()
  const t = today()
  const input = useMemo(
    () => ({ logs: scopedLogs(data, scope).map((l) => ({ ...l, subjectId: planSubjectOf(data, scope, l) })), reviews: reviewsInScope(data, scope), restDays: rulesOf(data.settings).restDays }),
    [data, scope]
  )
  const [period, setPeriod] = useState(() => openingPeriod(kind, input.logs, t))
  const r = useMemo(() => buildReport(input, period, t), [input, period, t])
  const first = firstDay(input.logs)
  const k = KIND[kind]
  if (!first) return <div className="card"><Empty title="Sem dados ainda">O boletim aparece depois dos primeiros registros de estudo.</Empty></div>

  const rows = r.subjects.filter((s) => data.subjects[s.subjectId])
  const showBest = r.metrics.some((m) => m.best)
  return (
    <div className="stack">
      <div className="row wrap">
        <button className="btn icon sm" aria-label={k.prev} disabled={period.start <= first} onClick={() => setPeriod(periodOf(kind, period.start, -1))}><Icon name="left" size={14} /></button>
        <b className="rep-name">{periodLabel(period)}</b>
        <button className="btn icon sm" aria-label={k.next} disabled={period.end >= t} onClick={() => setPeriod(periodOf(kind, period.start, 1))}><Icon name="right" size={14} /></button>
        {!r.closed && <span className="tag">em andamento</span>}
      </div>

      <div className="card">
        <div className="rep-title">{r.before ? headline(r.metrics, k.before) : 'Este é o seu ponto de partida.'}</div>
        <div className="small muted" style={{ marginTop: 4 }}>
          {r.before
            ? <>{fmtDate(r.now.from, true)} a {fmtDate(r.now.to, true)}, comparado com {fmtDate(r.before.from, true)} a {fmtDate(r.before.to, true)}{r.before.from === first ? ', a partir do seu primeiro registro' : r.closed ? '' : `, o mesmo trecho do ${k.before}`}.</>
            : `Não há pelo menos ${MIN_DAYS} dias com dados no ${k.before} para comparar. Seu primeiro registro no Lume é de ${fmtDate(first, true)}.`}
        </div>
        <div className={'rep-grid' + (showBest ? ' best' : '')}>
          <div className="rep-row rep-head label"><span /><span>Agora</span><span>Antes</span>{showBest && <span>Seu melhor até então</span>}<span /></div>
          {r.metrics.map((m) => {
            const row = ROWS[m.id]
            return (
              <div key={m.id} className="rep-row">
                <span><b>{row.l}</b><span className="xs muted rep-hint">{row.hint}</span></span>
                <span className="rep-now">{m.now == null ? '—' : row.f(m.now)}</span>
                <span data-l="Antes">{m.before == null ? '—' : row.f(m.before)}</span>
                {showBest && <span data-l="Melhor">{m.best ? <>{row.f(m.best.value)} <span className="xs muted">{periodLabel(m.best.period)}</span></> : '—'}</span>}
                <span className="rep-tag">{m.record && m.best ? <span className="tag ok"><Icon name="crown" size={13} /> Novo recorde</span> : r.before && <VerdictTag v={m.verdict} />}</span>
              </div>
            )
          })}
        </div>
        <div className="small muted">No total: {fmtMin(r.now.minutes)} de estudo e {r.now.questions} questões em {r.now.constancy.hit} {r.now.constancy.hit === 1 ? 'dia' : 'dias'}.</div>
      </div>

      <div className="card">
        <span className="label">Acerto por disciplina</span>
        {rows.length ? (
          <table className="t bal-subj mt">
            <thead><tr><th>Disciplina</th><th className="hide-m">Tempo</th><th>Agora</th>{r.before && <><th>Antes</th><th className="hide-m" /></>}</tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.subjectId}>
                  <td>{data.subjects[s.subjectId].name}{r.before && <div className="show-m" style={{ marginTop: 4 }}><VerdictTag v={s.verdict} /></div>}</td>
                  <td className="hide-m">{fmtMin(s.minutes)}</td>
                  <td><PctTag pct={score(s.now)} />{s.now.of > 0 && <div className="xs muted">{s.now.of} q</div>}</td>
                  {r.before && <><td><PctTag pct={score(s.before)} />{s.before.of > 0 && <div className="xs muted">{s.before.of} q</div>}</td><td className="hide-m"><VerdictTag v={s.verdict} /></td></>}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="small muted mt">Nada registrado neste período.</div>}
        {r.before && <div className="xs muted mt">"Subiu" e "caiu" só aparecem quando a diferença é maior que o acaso explicaria. São precisas {MIN_SUBJECT_QUESTIONS} questões por disciplina em cada período ({MIN_QUESTIONS} no acerto geral).</div>}
      </div>

      {r.past.length > 1 && (
        <div className="card">
          <span className="label">Períodos anteriores{r.closed ? '' : ` · primeiros ${diffDays(r.now.to, period.start) + 1} dias de cada um`}</span>
          <table className="t bal-subj mt">
            <thead><tr><th>Período</th><th>Constância</th><th>Tempo/dia</th><th>Acerto</th></tr></thead>
            <tbody>
              {r.past.slice(0, 6).map(({ period: p, m }) => (
                <tr key={p.start}><td>{periodLabel(p)}</td><td>{pctText(rate(m.constancy) ?? 0)}</td><td>{fmtMin(m.days ? m.minutes / m.days : 0)}</td><td><PctTag pct={score(m.score)} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
