import { useState } from 'react'
import { useStore } from '../store'
import { useData } from '../hooks'
import { Modal } from './ui'
import { Icon } from './Icon'
import { Picker } from './Picker'
import { fmtMin } from '../lib/date'
import { rulesOf } from '../lib/goals'
import { routineOf } from '../lib/routine'
import { NEAR_DAYS } from '../lib/errorReviews'
import type { Routine } from '../types'

const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Resumo do ritmo, na página do ciclo */
export function RoutineCard() {
  const data = useData()
  const [open, setOpen] = useState(false)
  const rt = routineOf(data.settings)
  const limit = rulesOf(data.settings).capacity
  return (
    <div className="card">
      <div className="card-h">
        <span className="label">Ritmo do estudo</span>
        <button className="btn sm" onClick={() => setOpen(true)}><Icon name="edit" size={14} /> Ajustar</button>
      </div>
      <ul className="rhythm small">
        <li><b>{rt.fitDay ? `Até ${fmtMin(limit)} por dia` : 'Sem limite por dia'}</b>{rt.fitDay && ', com revisões e conteúdo novo juntos'}</li>
        <li>{rt.nextDayQuestions ? <>Teoria hoje, <b>questões amanhã</b> ({fmtMin(rt.questionsMin)})</> : 'Sem questões automáticas no dia seguinte'}</li>
        <li>Cada revisão conta {fmtMin(rt.reviewMin)}</li>
        <li><b>Toda revisão começa pelos seus erros</b> no assunto. Sem revisão nos próximos {NEAR_DAYS} dias, o Lume marca uma curta de {fmtMin(rt.shortMin)}</li>
        <li>{rt.mockDay == null ? 'Simulado sem dia fixo' : <>Simulado: <b>{DAYS[rt.mockDay]}</b> ({fmtMin(rt.mockMin)})</>}</li>
      </ul>
      {open && <RoutineModal onClose={() => setOpen(false)} />}
    </div>
  )
}

export function RoutineModal({ onClose }: { onClose: () => void }) {
  const data = useData()
  const st = useStore()
  const [rt, setRt] = useState<Routine>(() => routineOf(data.settings))
  const [limit, setLimit] = useState(rulesOf(data.settings).capacity)
  const upd = (p: Partial<Routine>) => setRt((x) => ({ ...x, ...p }))
  const ok = limit > 0 && rt.questionsMin > 0 && rt.reviewMin > 0 && rt.shortMin > 0 && (rt.mockDay == null || rt.mockMin > 0)
  const min = (label: string, v: number, set: (n: number) => void) => (
    <label className="field"><span>{label}</span><input className="in" inputMode="numeric" value={v || ''} onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, '')) || 0)} /></label>
  )
  const day = (label: string, v: number | null, set: (n: number | null) => void) => (
    <label className="field"><span>{label}</span>
      <Picker value={v == null ? null : String(v)} options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: cap(DAYS[d]) }))} onChange={(x) => set(x == null ? null : +x)} placeholder="Sem dia fixo" emptyLabel="Sem dia fixo" search={false} />
    </label>
  )
  return (
    <Modal
      title="Ritmo do estudo"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!ok} onClick={() => { st.updateSettings({ routine: rt, goalDayMin: limit }); onClose() }}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <label className="check"><input type="checkbox" checked={rt.fitDay} onChange={(e) => upd({ fitDay: e.target.checked })} /> Mostrar no dia só o que cabe no meu tempo</label>
      <label className="check"><input type="checkbox" checked={rt.nextDayQuestions} onChange={(e) => upd({ nextDayQuestions: e.target.checked })} /> Teoria hoje gera questões do mesmo assunto amanhã</label>
      <div className="grid g3">
        {min('Limite do dia (min)', limit, setLimit)}
        {min('Questões (min)', rt.questionsMin, (n) => upd({ questionsMin: n }))}
        {min('Cada revisão (min)', rt.reviewMin, (n) => upd({ reviewMin: n }))}
      </div>
      <div className="grid g3">
        {min('Revisão curta (min)', rt.shortMin, (n) => upd({ shortMin: n }))}
        {day('Dia do simulado', rt.mockDay, (n) => upd({ mockDay: n }))}
        {min('Tempo do simulado (min)', rt.mockMin, (n) => upd({ mockMin: n }))}
      </div>
      <div className="xs muted">Cada revisão começa refazendo os erros do assunto e se completa com questões novas. A ordem do dia é: simulado, questões da teoria de ontem, revisões (as mais cobradas e as com acerto baixo primeiro), metas atrasadas que foram remarcadas e, com o tempo que sobrar, conteúdo novo. O que não couber fica em “Fica para depois”, sem perder nada. O limite do dia é o mesmo usado para remarcar metas.</div>
    </Modal>
  )
}
