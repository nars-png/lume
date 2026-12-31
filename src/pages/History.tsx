import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../components/ui'
import { intervalsFor } from '../lib/route'
import { useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { PctTag, Empty } from '../components/ui'
import { TYPE_LABEL } from '../components/StudyForm'
import { scopedLogs, totals, editalProgress, planSubjectOf } from '../lib/stats'
import { plansWithTopic } from '../lib/tree'
import { bulletinName, isBulletinReading, parseBulletinId } from '../lib/bulletins'
import { addDays, fmtDate, fmtMin, today, weekday } from '../lib/date'
import type { StudyLog, StudyType } from '../types'
import { Picker } from '../components/Picker'

export default function History() {
  const { data, scope } = useScope()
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
        <Picker style={{ maxWidth: 260 }} value={subj || null} options={subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => setSubj(v ?? '')} placeholder="Todas as disciplinas" emptyLabel="Todas as disciplinas" searchPlaceholder="Buscar disciplina" />
        <Picker style={{ maxWidth: 200 }} value={type || null} options={Object.entries(TYPE_LABEL).map(([k, v]) => ({ value: k, label: v }))} onChange={(v) => setType((v ?? '') as StudyType | '')} placeholder="Todos os tipos" emptyLabel="Todos os tipos" search={false} />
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
            return <HistoryRow key={l.id} l={l} subjectName={s?.name} color={s?.color} shared={shared} pct={p} />
          })}
        </div>
      ))}
      {days.length > limit && <button className="btn" onClick={() => setLimit(limit + 30)}>Carregar mais dias</button>}
    </div>
  )
}

function HistoryRow({ l, subjectName, color, shared, pct }: { l: StudyLog; subjectName?: string; color?: string; shared: string[]; pct: number | null }) {
  const { data } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const [open, setOpen] = useState(false)
  const [sched, setSched] = useState(false)
  const [copied, setCopied] = useState(false)
  const topic = l.topicId ? data.topics[l.topicId] : null
  const copy = () => {
    navigator.clipboard?.writeText(l.note).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })
  }
  return (
    <div className={'hist-item' + (open ? ' open' : '')}>
      <div className="list-item">
        <span className="dot" style={{ background: color, width: 10, height: 10 }} />
        <div className="grow" style={{ minWidth: 0 }}>
          <b className="small">{subjectName}</b>
          <div className="xs muted">
            {topic ? topic.title : l.topicId ? '(tópico removido)' : l.bulletinId ? `Informativo ${bulletinName(parseBulletinId(l.bulletinId))}` : 'Sem tópico'}
            {shared.length > 1 && <span className="tag warn" style={{ marginLeft: 6 }} title={'Conta para:\n' + shared.join('\n')}><Icon name="link" size={10} /> {shared.length} planos</span>}
            {l.note && <span title={l.note}> · 💬</span>}
          </div>
        </div>
        <span className={'tag ' + (l.type === 'questoes' ? 'ok' : l.type === 'revisao' ? 'bad' : 'pri')}>{TYPE_LABEL[l.type]}</span>
        <span className="small" style={{ minWidth: 56, textAlign: 'right' }}>{l.minutes ? fmtMin(l.minutes) : '—'}</span>
        <span className="small hide-m" style={{ minWidth: 90, textAlign: 'right' }}>{l.qTotal ? <>{l.qRight}/{l.qTotal} <PctTag pct={pct} /></> : '—'}</span>
        <div className="hist-acts">
          <button className={'btn icon ghost' + (open ? ' on' : '')} onClick={() => setOpen(!open)} title={open ? 'Fechar detalhes' : 'Detalhes'}><Icon name={open ? 'up' : 'down'} size={15} /></button>
          <button className="btn icon ghost" onClick={() => setSched(true)} title="Programar revisões" disabled={!topic}><Icon name="calPlus" size={15} /></button>
          <button className="btn icon ghost" onClick={() => openStudy(l)} title="Editar registro"><Icon name="edit" size={15} /></button>
          <button className="btn icon ghost" onClick={() => confirm(isBulletinReading(l) ? 'Excluir este registro? O informativo volta a ficar como não lido.' : 'Excluir este registro?') && st.remove('logs', l.id)} title="Excluir registro"><Icon name="trash" size={15} /></button>
        </div>
      </div>
      {open && (
        <div className="hist-det">
          <div><div className="label">Tipo</div>{TYPE_LABEL[l.type]}</div>
          <div><div className="label">Tempo</div>{l.minutes ? fmtMin(l.minutes) : '—'}</div>
          <div><div className="label">Questões</div>{l.qTotal ? <>{l.qRight} certas · {l.qTotal - l.qRight} erradas{l.redo && <span className="muted"> · {l.redo.right} de {l.redo.total} erros antigos acertados</span>}</> : '—'}</div>
          <div><div className="label">Páginas</div>{l.pages || '—'}</div>
          <div><div className="label">Registrado</div>{l.createdAt ? new Date(l.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}</div>
          <div><div className="label">Planos</div>{shared.length ? shared.join(', ') : '—'}</div>
          <div className="wide">
            <div className="grow"><div className="label">Comentário</div>{l.note || '—'}</div>
            {l.note && <button className="btn sm ghost" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={14} /> {copied ? 'Copiado' : 'Copiar'}</button>}
          </div>
        </div>
      )}
      {sched && topic && <ScheduleModal l={l} onClose={() => setSched(false)} />}
    </div>
  )
}

function ScheduleModal({ l, onClose }: { l: StudyLog; onClose: () => void }) {
  const { data } = useScope()
  const st = useStore()
  const { scope } = useScope()
  const [base] = useState(() => intervalsFor(data, l.topicId, scope.plan?.id ?? null, today()))
  const [sel, setSel] = useState<number[]>(base)
  const pending = live(data.reviews).filter((r) => r.topicId === l.topicId && r.status === 'pendente' && r.kind !== 'erros')
  const [replace, setReplace] = useState(pending.length > 0)
  const save = () => {
    if (replace) pending.forEach((r) => st.remove('reviews', r.id))
    st.scheduleReviews(l.topicId!, l.subjectId, l.date, sel)
    onClose()
  }
  return (
    <Modal
      title="Programar revisões"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!sel.length} onClick={save}>Programar</button>
        </>
      }
    >
      <div className="small">A partir do estudo de <b>{fmtDate(l.date, true)}</b> em <b>{data.topics[l.topicId!]?.title}</b>:</div>
      <div className="row wrap" style={{ gap: 8 }}>
        {base.map((d) => (
          <label key={d} className="check" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '6px 10px' }}>
            <input type="checkbox" checked={sel.includes(d)} onChange={() => setSel(sel.includes(d) ? sel.filter((x) => x !== d) : [...sel, d].sort((a, b) => a - b))} />
            {d} {d === 1 ? 'dia' : 'dias'} <span className="xs muted">({fmtDate(addDays(l.date, d))})</span>
          </label>
        ))}
      </div>
      {pending.length > 0 && (
        <label className="check"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Substituir as {pending.length} revisões pendentes deste tópico</label>
      )}
    </Modal>
  )
}
