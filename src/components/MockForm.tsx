import { useState } from 'react'
import { live, useStore } from '../store'
import { useUI } from '../uiStore'
import { useScope } from '../hooks'
import type { ID } from '../types'
import { Modal } from './ui'
import { Icon } from './Icon'
import { Picker } from './Picker'
import { fmtDate, today } from '../lib/date'
import { routineOf } from '../lib/routine'
import { DateField } from './DateField'

const digits = (s: string) => s.replace(/\D/g, '')

/** Simulado da semana: acertos por disciplina. A lista parte do último simulado (ou das disciplinas do plano)
 * e pode ser mudada à vontade, inclusive com disciplinas de fora do plano. Vira um registro por disciplina, com o tempo dividido pelas questões. */
export function MockForm({ onClose, preset }: { onClose: () => void; preset?: { planId: ID; label: string; rows: { subjectId: ID; q: number }[] } }) {
  const { data, planId: active } = useScope()
  // com `preset` (termômetro), a lista e os totais já vêm da receita do caderno; ela só preenche os acertos
  const [planId, setPlan] = useState<ID | 'all'>(preset?.planId ?? active)
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const alive = (id: ID) => !!data.subjects[id] && !data.subjects[id].deleted
  const subjectsOf = (p: ID | 'all') => (p === 'all' ? live(data.subjects).map((s) => s.id) : (data.plans[p]?.subjects ?? []).map((s) => s.subjectId)).filter(alive)
  const planSubjects = subjectsOf(planId)
  const listOf = (p: ID | 'all') => {
    const last = routineOf(data.settings).mockSubjects?.[p]?.filter(alive)
    return last?.length ? last : subjectsOf(p)
  }
  const plans = live(data.plans).filter((p) => !p.archived)
  const [ids, setIds] = useState<string[]>(() => preset?.rows.map((r) => r.subjectId).filter(alive) ?? listOf(planId))
  const subjects = ids.map((id) => data.subjects[id]).filter((s) => s && !s.deleted)
  const others = live(data.subjects).filter((s) => !ids.includes(s.id)).sort((a, b) => a.name.localeCompare(b.name))
  const missing = planSubjects.filter((id) => !ids.includes(id))
  const add = (id: string) => setIds((x) => (x.includes(id) ? x : [...x, id]))
  // quem sai da lista perde também os números digitados
  const drop = (id: string) => { setIds((x) => x.filter((y) => y !== id)); setRows(({ [id]: _, ...rest }) => rest) }
  const [date, setDate] = useState(today())
  const [min, setMin] = useState(String(preset ? 3 * preset.rows.reduce((a, r) => a + r.q, 0) : routineOf(data.settings).mockMin))
  const [note, setNote] = useState(preset?.label ?? '')
  const [rows, setRows] = useState<Record<string, { r: string; q: string }>>(() => Object.fromEntries((preset?.rows ?? []).map((r) => [r.subjectId, { r: '', q: String(r.q) }])))
  const upd = (id: string, p: Partial<{ r: string; q: string }>) => setRows((x) => ({ ...x, [id]: { ...(x[id] ?? { r: '', q: '' }), ...p } }))
  const filled = subjects.map((s) => ({ id: s.id, r: parseInt(rows[s.id]?.r ?? '') || 0, q: parseInt(rows[s.id]?.q ?? '') || 0 })).filter((x) => x.q > 0 || x.r > 0)
  const right = filled.reduce((a, x) => a + x.r, 0)
  const total = filled.reduce((a, x) => a + x.q, 0)
  // com os totais já preenchidos, campo vazio é esquecimento, e não zero acerto
  const blank = !!preset && filled.some((x) => !rows[x.id]?.r)
  const wrongRow = filled.some((x) => x.r > x.q)
  const minutes = parseInt(min) || 0

  function save() {
    if (!total || wrongRow || blank) return
    let given = 0
    let seen = 0
    filled.forEach((x) => {
      // a divisão acumulada garante que a soma dá exatamente o tempo do simulado
      seen += x.q
      const upTo = Math.round((minutes * seen) / total)
      st.saveLog({ date, subjectId: x.id, topicId: null, type: 'questoes', minutes: upTo - given, qRight: x.r, qTotal: x.q, pages: 0, note: note.trim() ? `Simulado: ${note.trim()}` : 'Simulado', routine: 'simulado', ...(planId !== 'all' ? { mockPlan: planId } : {}) })
      given = upTo
    })
    if (!preset) st.updateSettings({ routine: { ...data.settings.routine, mockSubjects: { ...data.settings.routine?.mockSubjects, [planId]: ids } } })
    notify(`Simulado registrado: ${right}/${total}.`)
    onClose()
  }

  return (
    <Modal
      title="Registrar simulado"
      onClose={onClose}
      footer={
        <>
          <span className="grow small muted">{blank ? 'Preencha os acertos de cada disciplina (0 se não acertou)' : total ? <>{right}/{total} · <b>{Math.round((100 * right) / total)}%</b></> : 'Preencha as disciplinas que caíram'}</span>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!total || wrongRow || blank} onClick={save}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <div className="grid g2">
        <label className="field"><span>Data</span><DateField value={date} onChange={(v) => v && setDate(v)} /></label>
        <label className="field"><span>Tempo total (min)</span><input className="in" inputMode="numeric" value={min} onChange={(e) => setMin(digits(e.target.value))} /></label>
      </div>
      {!preset && plans.length > 0 && (
        <div className="field"><span>Concurso</span>
          <Picker value={planId === 'all' ? null : planId} options={plans.map((p) => ({ value: p.id, label: p.name }))} onChange={(v) => { const p = v || 'all'; setPlan(p); setIds(listOf(p)); setRows({}) }} placeholder="Qual prova este simulado imita?" ariaLabel="Concurso do simulado" />
        </div>
      )}
      <div>
        <div className="row between wrap">
          <span className="label">Acertos / total por disciplina</span>
          <span className="row" style={{ gap: 4 }}>
            {missing.length > 0 && <button className="btn sm ghost" onClick={() => setIds((x) => [...x, ...missing])}>Disciplinas do plano</button>}
            {subjects.length > 0 && <button className="btn sm ghost" onClick={() => { setIds([]); setRows({}) }}>Limpar lista</button>}
          </span>
        </div>
        {!subjects.length && <div className="small muted">Adicione as disciplinas que caíram no simulado.</div>}
        {subjects.map((s) => (
          <div key={s.id} className="cause">
            <span className="dot" style={{ background: s.color }} />
            <span className="grow small">{s.name}</span>
            <input className="in mock-in" inputMode="numeric" placeholder="0" aria-label={`Acertos em ${s.name}`} value={rows[s.id]?.r ?? ''} onChange={(e) => upd(s.id, { r: digits(e.target.value) })} />
            <span className="muted">/</span>
            <input className="in mock-in" inputMode="numeric" placeholder="0" aria-label={`Total em ${s.name}`} value={rows[s.id]?.q ?? ''} onChange={(e) => upd(s.id, { q: digits(e.target.value) })} />
            <button className="btn icon ghost" aria-label={`Remover ${s.name}`} title="Não caiu neste simulado" onClick={() => drop(s.id)}><Icon name="x" size={14} /></button>
          </div>
        ))}
        <div style={{ marginTop: 8 }}>
          <Picker value={null} options={others.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => v && add(v)} onCreate={(name) => add(st.addSubject(name))} createLabel="Criar disciplina" placeholder="+ Adicionar disciplina" searchPlaceholder="Buscar ou criar disciplina" ariaLabel="Adicionar disciplina" />
        </div>
      </div>
      {wrongRow && <div className="small" style={{ color: 'var(--bad)' }}>Os acertos não podem passar do total de questões.</div>}
      <label className="field"><span>Qual simulado</span><input className="in" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: TEC, 40 questões FGV" /></label>
      <div className="xs muted">Salvo em {fmtDate(date)} como um registro por disciplina. {!preset && 'A lista fica guardada para o próximo simulado. '}Depois, no Histórico, você pode editar cada um e marcar por que errou.</div>
    </Modal>
  )
}
