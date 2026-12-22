import { useState } from 'react'
import { useStore } from '../store'
import { useUI } from '../uiStore'
import { useScope, useSubjectsInScope } from '../hooks'
import { Modal } from './ui'
import { Icon } from './Icon'
import { fmtDate, today } from '../lib/date'
import { routineOf } from '../lib/routine'

const digits = (s: string) => s.replace(/\D/g, '')

/** Simulado da semana: acertos por disciplina. Vira um registro por disciplina, com o tempo dividido pelas questões. */
export function MockForm({ onClose }: { onClose: () => void }) {
  const { data } = useScope()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const subjects = useSubjectsInScope()
  const [date, setDate] = useState(today())
  const [min, setMin] = useState(String(routineOf(data.settings).mockMin))
  const [note, setNote] = useState('')
  const [rows, setRows] = useState<Record<string, { r: string; q: string }>>({})
  const upd = (id: string, p: Partial<{ r: string; q: string }>) => setRows((x) => ({ ...x, [id]: { ...(x[id] ?? { r: '', q: '' }), ...p } }))
  const filled = subjects.map((s) => ({ id: s.id, r: parseInt(rows[s.id]?.r ?? '') || 0, q: parseInt(rows[s.id]?.q ?? '') || 0 })).filter((x) => x.q > 0 || x.r > 0)
  const right = filled.reduce((a, x) => a + x.r, 0)
  const total = filled.reduce((a, x) => a + x.q, 0)
  const wrongRow = filled.some((x) => x.r > x.q)
  const minutes = parseInt(min) || 0

  function save() {
    if (!total || wrongRow) return
    let given = 0
    let seen = 0
    filled.forEach((x) => {
      // a divisão acumulada garante que a soma dá exatamente o tempo do simulado
      seen += x.q
      const upTo = Math.round((minutes * seen) / total)
      st.saveLog({ date, subjectId: x.id, topicId: null, type: 'questoes', minutes: upTo - given, qRight: x.r, qTotal: x.q, pages: 0, note: note.trim() ? `Simulado: ${note.trim()}` : 'Simulado', routine: 'simulado' })
      given = upTo
    })
    notify(`Simulado registrado: ${right}/${total}.`)
    onClose()
  }

  return (
    <Modal
      title="Registrar simulado"
      onClose={onClose}
      footer={
        <>
          <span className="grow small muted">{total ? <>{right}/{total} · <b>{Math.round((100 * right) / total)}%</b></> : 'Preencha as disciplinas que caíram'}</span>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!total || wrongRow} onClick={save}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <div className="grid g2">
        <label className="field"><span>Data</span><input className="in" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        <label className="field"><span>Tempo total (min)</span><input className="in" inputMode="numeric" value={min} onChange={(e) => setMin(digits(e.target.value))} /></label>
      </div>
      <div>
        <div className="label">Acertos / total por disciplina</div>
        {subjects.map((s) => (
          <div key={s.id} className="cause">
            <span className="dot" style={{ background: s.color }} />
            <span className="grow small">{s.name}</span>
            <input className="in mock-in" inputMode="numeric" placeholder="0" aria-label={`Acertos em ${s.name}`} value={rows[s.id]?.r ?? ''} onChange={(e) => upd(s.id, { r: digits(e.target.value) })} />
            <span className="muted">/</span>
            <input className="in mock-in" inputMode="numeric" placeholder="0" aria-label={`Total em ${s.name}`} value={rows[s.id]?.q ?? ''} onChange={(e) => upd(s.id, { q: digits(e.target.value) })} />
          </div>
        ))}
      </div>
      {wrongRow && <div className="small" style={{ color: 'var(--bad)' }}>Os acertos não podem passar do total de questões.</div>}
      <label className="field"><span>Qual simulado</span><input className="in" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: TEC, 40 questões FGV" /></label>
      <div className="xs muted">Salvo em {fmtDate(date)} como um registro por disciplina. Depois, no Histórico, você pode editar cada um e marcar por que errou.</div>
    </Modal>
  )
}
