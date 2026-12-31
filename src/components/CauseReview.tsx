import { useState } from 'react'
import { useStore } from '../store'
import { useData } from '../hooks'
import { Modal } from './ui'
import { CausePicker } from './CausePicker'
import { fmtDate } from '../lib/date'
import { unmarked } from '../lib/routine'
import type { ID, StudyLog } from '../types'

const STEP = 10

/** Marcar o motivo dos erros de estudos já registrados, sem abrir um por um no Histórico. Cada toque já salva. */
export function CauseReview({ logs, onClose }: { logs: StudyLog[]; onClose: () => void }) {
  const data = useData()
  const set = useStore((s) => s.set)
  // a lista é a de quando a janela abriu: o registro não some no meio da marcação
  const [ids] = useState<ID[]>(() => logs.filter((l) => unmarked(l) > 0).map((l) => l.id))
  const [limit, setLimit] = useState(STEP)
  const items = ids.map((id) => data.logs[id]).filter((l) => l && !l.deleted)
  const left = items.reduce((a, l) => a + unmarked(l), 0)
  return (
    <Modal title="Marcar os motivos" onClose={onClose} footer={<><span className="grow small muted">{left ? `${left} ${left === 1 ? 'erro' : 'erros'} sem motivo` : 'Tudo marcado'}</span><button className="btn primary" onClick={onClose}>Pronto</button></>}>
      <div className="small muted">Marque só os que você lembra. Os mais recentes vêm primeiro, e cada toque já fica salvo.</div>
      {items.slice(0, limit).map((l) => (
        <div key={l.id}>
          <div className="small" style={{ marginBottom: 6 }}>
            <b>{l.topicId ? data.topics[l.topicId]?.title ?? '(tópico removido)' : l.routine === 'simulado' ? 'Simulado' : 'Sem tópico'}</b>
            <div className="xs muted">{data.subjects[l.subjectId]?.name} · {fmtDate(l.date, true)} · {l.qTotal - l.qRight} {l.qTotal - l.qRight === 1 ? 'erro' : 'erros'} em {l.qTotal}</div>
          </div>
          <CausePicker wrong={l.qTotal - l.qRight} value={l.errors ?? {}} onChange={(errors) => set('logs', { ...l, errors: Object.keys(errors).length ? errors : undefined })} />
        </div>
      ))}
      {items.length > limit && <button className="btn sm ghost" onClick={() => setLimit(limit + STEP)}>Ver mais {Math.min(STEP, items.length - limit)}</button>}
    </Modal>
  )
}
