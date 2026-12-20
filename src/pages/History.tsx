import { useEffect, useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { PctTag, Empty } from '../components/ui'
import { TYPE_LABEL } from '../components/StudyForm'
import { scopedLogs, totals, editalProgress, planSubjectOf } from '../lib/stats'
import { plansWithTopic } from '../lib/tree'
import { fmtDate, fmtMin, today, weekday } from '../lib/date'
import type { StudyLog, StudyType } from '../types'

export default function History() {
  const { data, scope } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const [subj, setSubj] = useState('')
  const [type, setType] = useState<StudyType | ''>('')
  const [limit, setLimit] = useState(30)
  const day = useUI((s) => s.historyDay)
  const setDay = useUI((s) => s.openHistoryDay)
  useEffect(() => () => setDay(null), [setDay])
  const logs = useMemo(
    () => scopedLogs(data, scope).filter((l) => (!day || l.date === day) && (!subj || planSubjectOf(data, scope, l) === subj) && (!type || l.type === type)),
    [data, scope, subj, type, day]
  )
  const tt = totals(logs)
  const pr = editalProgress(data, scope)
  const days: [string, StudyLog[]][] = []
  logs.forEach((l) => {
    const g = days[days.length - 1]
    if (g && g[0] === l.date) g[1].push(l)
    else days.push([l.date, [l]])
  })
  const subjects = scope.plan ? scope.plan.subjects.map((p) => data.subjects[p.subjectId]).filter(Boolean) : live(data.subjects)

  return (
    <div className="stack">
      <div className="grid g4">
        <div className="card kpi"><div className="label">Tempo de estudo</div><div className="v">{fmtMin(tt.minutes)}</div></div>
        <div className="card kpi"><div className="label">Desempenho</div><div className="v">{tt.pct ?? '—'}{tt.pct != null && '%'} <small>({tt.qTotal} q)</small></div><div className="s">{tt.qRight} certas · {tt.qTotal - tt.qRight} erradas</div></div>
        <div className="card kpi"><div className="label">Progresso no edital</div><div className="v">{pr.pct}% <small>({pr.done} de {pr.total})</small></div><div className="s">{pr.total - pr.done} tópicos pendentes</div></div>
        <div className="card kpi"><div className="label">Páginas lidas</div><div className="v">{tt.pages}</div><div className="s">{tt.minutes ? (tt.pages / (tt.minutes / 60)).toFixed(1) : '0'} por hora</div></div>
      </div>
      {day && (
        <div className="late-banner" style={{ background: 'var(--primary-soft)', marginBottom: 0 }}>
          <Icon name="calendar" size={16} />
          <span className="grow small">Mostrando só <b>{weekday(day)}, {fmtDate(day, true)}</b>{logs.length ? ` · ${logs.length} ${logs.length === 1 ? 'registro' : 'registros'}` : ''}.</span>
          <button className="btn sm" onClick={() => useUI.getState().go('calendario')}><Icon name="left" size={14} /> Calendário</button>
          <button className="btn sm primary" onClick={() => setDay(null)}>Ver todos os dias</button>
        </div>
      )}
      <div className="row wrap">
        <select className="in" style={{ maxWidth: 260 }} value={subj} onChange={(e) => setSubj(e.target.value)}>
          <option value="">Todas as disciplinas</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="in" style={{ maxWidth: 200 }} value={type} onChange={(e) => setType(e.target.value as StudyType | '')}>
          <option value="">Todos os tipos</option>
          {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {!days.length && <div className="card"><Empty title="Nenhum registro">{day ? 'Nenhum estudo registrado neste dia.' : 'Use “Registrar estudo” ou o cronômetro para começar.'}</Empty></div>}
      {days.slice(0, limit).map(([d, ls]) => (
        <div key={d} className="card">
          <div className="card-h">
            <b className="small">{d === today() ? 'Hoje' : `${fmtDate(d, d.slice(0, 4) !== today().slice(0, 4))} · ${weekday(d)}`}</b>
            <span className="small muted"><Icon name="timer" size={13} /> {fmtMin(ls.reduce((a, l) => a + l.minutes, 0))}</span>
          </div>
          {ls.map((l) => {
            const sid = planSubjectOf(data, scope, l)
            const s = data.subjects[sid]
            const shared = l.topicId ? plansWithTopic(data, l.topicId) : []
            const p = l.qTotal ? Math.round((100 * l.qRight) / l.qTotal) : null
            return (
              <div key={l.id} className="list-item">
                <span className="dot" style={{ background: s?.color, width: 10, height: 10 }} />
                <div className="grow">
                  <b className="small">{s?.name}</b>
                  <div className="xs muted">
                    {l.topicId ? data.topics[l.topicId]?.title ?? '(tópico removido)' : 'Sem tópico'}
                    {shared.length > 1 && <span className="tag warn" style={{ marginLeft: 6 }} title={shared.join(', ')}><Icon name="link" size={10} /> {shared.length} planos</span>}
                    {l.createdAt && <> · registrado às {new Date(l.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</>}
                    {l.note && <> · “{l.note.slice(0, 60)}”</>}
                  </div>
                </div>
                <span className={'tag ' + (l.type === 'questoes' ? 'ok' : l.type === 'revisao' ? 'bad' : 'pri')}>{TYPE_LABEL[l.type]}</span>
                <span className="small" style={{ minWidth: 56, textAlign: 'right' }}>{l.minutes ? fmtMin(l.minutes) : '—'}</span>
                <span className="small hide-m" style={{ minWidth: 90, textAlign: 'right' }}>{l.qTotal ? <>{l.qRight}/{l.qTotal} <PctTag pct={p} /></> : '—'}</span>
                <button className="btn icon ghost" onClick={() => openStudy(l)} aria-label="Editar"><Icon name="edit" size={15} /></button>
                <button className="btn icon ghost" onClick={() => confirm('Excluir este registro?') && st.remove('logs', l.id)} aria-label="Excluir"><Icon name="trash" size={15} /></button>
              </div>
            )
          })}
        </div>
      ))}
      {days.length > limit && <button className="btn" onClick={() => setLimit(limit + 30)}>Carregar mais dias</button>}
    </div>
  )
}
