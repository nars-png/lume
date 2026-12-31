import { useMemo, useState } from 'react'
import { useUI } from '../uiStore'
import { useStore, live } from '../store'
import { useScope, useSubjectsInScope } from '../hooks'
import { Modal } from './ui'
import { TopicSelect } from './TopicSelect'
import { Picker } from './Picker'
import { Icon } from './Icon'
import { addDays, fmtDate, today } from '../lib/date'
import { plansWithTopic } from '../lib/tree'
import type { ErrorCause, StudyLog, StudyType } from '../types'
import { isTheory, routineOf, sumErrors } from '../lib/routine'
import { bulletinGoalOf, bulletinName, isBulletinReading, parseBulletinId } from '../lib/bulletins'
import { CausePicker } from './CausePicker'
import { planSubjectOf } from '../lib/stats'
import { goalsMetBy, intervalsFor } from '../lib/route'
import { DateField } from './DateField'

export const TYPES: { v: StudyType; l: string }[] = [
  { v: 'teoria', l: 'Teoria / aula' },
  { v: 'questoes', l: 'Questões' },
  { v: 'revisao', l: 'Revisão' },
  { v: 'leitura', l: 'Leitura (lei seca, PDF)' },
  { v: 'videoaula', l: 'Videoaula' },
]
export const TYPE_LABEL: Record<StudyType, string> = { teoria: 'Teoria', questoes: 'Questões', revisao: 'Revisão', leitura: 'Leitura', videoaula: 'Videoaula' }

export function StudyForm() {
  const pre = useUI((s) => s.study)!
  const close = useUI((s) => s.closeStudy)
  const notify = useUI((s) => s.notify)
  const saveLog = useStore((s) => s.saveLog)
  const { data, scope } = useScope()
  const subjects = useSubjectsInScope()
  const allSubjects = useMemo(() => live(data.subjects).sort((a, b) => a.name.localeCompare(b.name)), [data])

  const [date, setDate] = useState(pre.date ?? today())
  const [subjectId, setSubjectId] = useState<string | null>(() => {
    if (pre.subjectId && scope.plan && pre.topicId) return planSubjectOf(data, scope, pre as StudyLog)
    return pre.subjectId ?? subjects[0]?.id ?? null
  })
  const [topicId, setTopicId] = useState<string | null>(pre.topicId ?? null)
  const [type, setType] = useState<StudyType>(pre.type ?? 'teoria')
  const [h, setH] = useState(String(Math.floor((pre.minutes ?? 0) / 60)))
  const [m, setM] = useState(String((pre.minutes ?? 0) % 60))
  const [qRight, setQRight] = useState(String(pre.qRight ?? ''))
  const [qTotal, setQTotal] = useState(String(pre.qTotal ?? ''))
  const [pages, setPages] = useState(String(pre.pages ?? ''))
  const [note, setNote] = useState(pre.note ?? '')
  const bulletin = pre.bulletinId ? bulletinName(parseBulletinId(pre.bulletinId)) : null
  const reading = isBulletinReading(pre)
  const topicDone = topicId ? !!data.topics[topicId]?.done : false
  const [markDone, setMarkDone] = useState(false)
  const pendingRev = topicId
    ? live(data.reviews).filter((r) => r.topicId === topicId && r.status === 'pendente').sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
    : []
  const [sched, setSched] = useState<boolean | null>(null)
  const schedOn = sched ?? (reading ? bulletinGoalOf(data.settings).reviewOn : (!pendingRev.length && type !== 'revisao' && !pre.routine))
  const revCandidate = !pre.reviewId && type === 'revisao' ? pendingRev[0] : undefined
  const [markRev, setMarkRev] = useState(true)
  // até ela mexer, os intervalos seguem o tópico escolhido (a rota do plano reduz os menos cobrados)
  const [editedIvs, setIvs] = useState<number[] | null>(null)
  const goalPlan = pre.goalId ? data.goals[pre.goalId]?.planId : undefined
  const ivs = useMemo(
    () => editedIvs ?? (reading ? bulletinGoalOf(data.settings).reviewIntervals : intervalsFor(data, topicId, goalPlan ?? scope.plan?.id ?? null, today())),
    [editedIvs, reading, data, topicId, goalPlan, scope.plan]
  )
  const [askQ, setAskQ] = useState(() => routineOf(data.settings).nextDayQuestions)
  const nextDay = !pre.id && !!topicId && isTheory(type)
  const [errors, setErrors] = useState<Partial<Record<ErrorCause, number>>>(pre.errors ?? {})
  const [addIv, setAddIv] = useState<string | null>(null)
  const commitIv = () => {
    const v = parseInt(addIv ?? '')
    if (v > 0 && !ivs.includes(v)) setIvs([...ivs, v].sort((a, b) => a - b))
    setAddIv(null)
  }

  // na visão "todos os planos" a disciplina vem do catálogo
  const subjList = scope.plan && !bulletin ? subjects : allSubjects
  // se o tópico pertence a outra disciplina do catálogo (vínculo entre editais), mantém a disciplina do catálogo no registro
  const sharedWith = topicId ? plansWithTopic(data, topicId) : []
  const minutes = (parseInt(h) || 0) * 60 + (parseInt(m) || 0)
  const qr = parseInt(qRight) || 0
  const qt = parseInt(qTotal) || 0
  const valid = !!subjectId && !!date && !(reading && date > today()) && (minutes > 0 || qt > 0 || (parseInt(pages) || 0) > 0) && qr <= qt
  const wrong = Math.max(0, qt - qr)
  const errorsOver = sumErrors(errors) > wrong

  function save() {
    if (!valid || !subjectId || errorsOver) return
    const realSubject = topicId ? data.topics[topicId]?.subjectId ?? subjectId : subjectId
    const met = pre.id ? [] : goalsMetBy(data, { topicId, type, minutes, goalId: pre.goalId })
    saveLog(
      { id: pre.id, date, subjectId: realSubject, topicId, type, minutes, qRight: qr, qTotal: qt, pages: parseInt(pages) || 0, note, reviewId: pre.reviewId ?? (revCandidate && markRev ? revCandidate.id : undefined), goalId: pre.goalId, routine: pre.routine, bulletinId: pre.bulletinId, createdAt: pre.createdAt, errors: sumErrors(errors) ? errors : undefined },
      { markDone, reviews: pre.id || !topicId || !schedOn || !ivs.length ? 'no' : 'yes', intervals: ivs, questions: nextDay && askQ, bulletinReviews: reading && schedOn ? ivs : [] }
    )
    notify(reading ? `Informativo ${bulletin} lido em ${fmtDate(date)}.` : met.length ? `Estudo registrado. Também cumpriu a meta deste assunto no plano ${met.map((g) => data.plans[g.planId!]?.name).join(' e ')}.` : sharedWith.length > 1 ? `Estudo registrado. Contou para ${sharedWith.length} planos.` : 'Estudo registrado.')
    close()
  }

  return (
    <Modal
      title={bulletin ? `${reading ? 'Leitura' : 'Revisão'} do informativo ${bulletin}` : pre.id ? 'Editar estudo' : pre.routine === 'erros' ? 'Caderno de erros' : pre.reviewId ? 'Registrar revisão' : 'Registrar estudo'}
      onClose={close}
      footer={
        <>
          <button className="btn ghost" onClick={close}>Cancelar</button>
          <button className="btn primary" disabled={!valid || errorsOver} onClick={save}>
            <Icon name="check" /> Salvar
          </button>
        </>
      }
    >
      <div className={bulletin ? undefined : 'grid g2'}>
        <label className="field">
          <span>{reading ? 'Data em que concluí a leitura' : 'Data'}</span>
          <DateField value={date} max={reading ? today() : undefined} onChange={(v) => setDate(v)} />
        </label>
        {!bulletin && <label className="field">
          <span>Tipo</span>
          <Picker value={type} options={TYPES.map((t) => ({ value: t.v, label: t.l }))} onChange={(v) => v && setType(v as StudyType)} placeholder="Tipo" search={false} />
        </label>}
      </div>
      <label className="field">
        <span>{bulletin ? 'Disciplina principal' : 'Disciplina'}</span>
        <Picker
          value={subjectId}
          options={subjList.map((s) => ({ value: s.id, label: s.name }))}
          onChange={(v) => {
            setSubjectId(v)
            setTopicId(null)
          }}
          placeholder={subjList.length ? 'Escolha a disciplina' : 'Cadastre uma disciplina primeiro'}
          searchPlaceholder="Buscar disciplina"
        />
      </label>
      {!bulletin && <label className="field">
        <span>Tópico</span>
        <TopicSelect data={data} scope={scope} subjectId={subjectId} value={topicId} onChange={setTopicId} allowCreate />
      </label>}
      {topicId && (
        <div className="done-ask">
          <Icon name="check" size={15} />
          <span className="grow small">{topicDone ? 'Tópico já concluído.' : markDone ? 'Tópico será marcado como concluído.' : 'Terminou este tópico?'}</span>
          {!topicDone && (
            <button className={'btn sm' + (markDone ? '' : ' primary')} onClick={() => setMarkDone(!markDone)}>
              {markDone ? 'Desfazer' : <><Icon name="check" size={14} /> Sim, concluí</>}
            </button>
          )}
        </div>
      )}
      {revCandidate && (
        <label className="check">
          <input type="checkbox" checked={markRev} onChange={(e) => setMarkRev(e.target.checked)} /> Marcar a revisão de {revCandidate.intervalDays} {revCandidate.intervalDays === 1 ? 'dia' : 'dias'} (vence {fmtDate(revCandidate.dueDate)}) como feita
        </label>
      )}
      {sharedWith.length > 1 && (
        <div className="shared-note">
          <Icon name="link" size={16} />
          <span>
            Este tópico está em <b>{sharedWith.length} planos</b> ({sharedWith.join(', ')}). O registro conta para todos eles.
          </span>
        </div>
      )}
      {nextDay && (
        <label className="check">
          <input type="checkbox" checked={askQ} onChange={(e) => setAskQ(e.target.checked)} /> Resolver questões deste assunto em {fmtDate(addDays(date, 1))} (vale como revisão de 24h)
        </label>
      )}
      {(topicId || reading) && !pre.id && (
        <div className="stack" style={{ gap: 8 }}>
          <label className="check">
            <input type="checkbox" checked={schedOn} onChange={(e) => setSched(e.target.checked)} /> {reading ? 'Programar revisões rápidas (versão resumida + Anki)' : 'Programar revisões'}
          </label>
          {schedOn && (
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {ivs.map((d) => (
                <span key={d} className="iv-chip">
                  {d}d
                  <button aria-label={`Remover ${d} dias`} onClick={() => setIvs(ivs.filter((x) => x !== d))}><Icon name="x" size={12} /></button>
                </span>
              ))}
              {addIv === null ? (
                <button className="iv-add" aria-label="Adicionar intervalo" onClick={() => setAddIv('')}><Icon name="plus" size={14} /></button>
              ) : (
                <input
                  className="in"
                  autoFocus
                  style={{ width: 70, padding: '3px 8px' }}
                  inputMode="numeric"
                  placeholder="dias"
                  value={addIv}
                  onChange={(e) => setAddIv(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && commitIv()}
                  onBlur={commitIv}
                />
              )}
            </div>
          )}
          {pendingRev.length > 0 && (
            <div className="xs muted">
              Este tópico já tem {pendingRev.length} {pendingRev.length === 1 ? 'revisão agendada' : 'revisões agendadas'} (próxima em {fmtDate(pendingRev[0].dueDate)}).{schedOn ? ' Elas serão refeitas a partir desta data.' : ''}
            </div>
          )}
        </div>
      )}
      <div className="grid g3">
        <label className="field">
          <span>Tempo</span>
          <div className="row">
            <input className="in" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value.replace(/\D/g, ''))} aria-label="horas" />
            <span className="muted">h</span>
            <input className="in" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value.replace(/\D/g, ''))} aria-label="minutos" />
            <span className="muted">min</span>
          </div>
        </label>
        <label className="field">
          <span>Questões (acertos / total)</span>
          <div className="row">
            <input className="in" inputMode="numeric" value={qRight} placeholder="0" onChange={(e) => setQRight(e.target.value.replace(/\D/g, ''))} />
            <span className="muted">/</span>
            <input className="in" inputMode="numeric" value={qTotal} placeholder="0" onChange={(e) => setQTotal(e.target.value.replace(/\D/g, ''))} />
          </div>
        </label>
        <label className="field">
          <span>Páginas</span>
          <input className="in" inputMode="numeric" value={pages} placeholder="0" onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))} />
        </label>
      </div>
      {qr > qt && <div className="small" style={{ color: 'var(--bad)' }}>Os acertos não podem passar do total de questões.</div>}
      {wrong > 0 && <CausePicker wrong={wrong} value={errors} onChange={setErrors} />}
      <label className="field">
        <span>Comentário</span>
        <textarea className="in" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Material usado, dúvidas, onde parou…" />
      </label>
    </Modal>
  )
}
