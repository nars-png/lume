import { TodayPanel } from '../components/Goals'
import { RoutineCard } from '../components/Routine'
import { RouteCard } from '../components/Route'
import { useState } from 'react'
import { useScope } from '../hooks'
import { useStore, live, uid } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Modal, Empty } from '../components/ui'
import { scopedLogs, planSubjectOf, type Scope } from '../lib/stats'
import { fmtMin, today, fmtDate } from '../lib/date'
import type { Cycle, CycleItem, Data, Plan } from '../types'
import { Picker } from '../components/Picker'
import { HoldNotice } from '../components/PlanStatus'
import { holdOf } from '../lib/hold'

export function cycleProgress(data: Data, scope: Scope, c: Cycle) {
  const logs = scopedLogs(data, scope).filter((l) => l.date > c.roundStart || (l.date === c.roundStart && l.updatedAt >= c.roundStartTs))
  const bySubj: Record<string, number> = {}
  logs.forEach((l) => {
    const s = planSubjectOf(data, scope, l)
    bySubj[s] = (bySubj[s] ?? 0) + l.minutes
  })
  const items = c.items.map((it) => {
    const avail = bySubj[it.subjectId] ?? 0
    const done = Math.min(avail, it.minutes)
    bySubj[it.subjectId] = avail - done
    return { ...it, done }
  })
  const total = items.reduce((a, i) => a + i.minutes, 0)
  const done = items.reduce((a, i) => a + i.done, 0)
  return { items, total, done, pct: total ? Math.round((100 * done) / total) : 0, next: items.find((i) => i.done < i.minutes) ?? null }
}

export default function CyclePage() {
  const { data, scope } = useScope()
  const setUI = useStore((s) => s.setUI)
  if (!scope.plan) {
    const plans = live(data.plans).filter((p) => !p.archived)
    return (
      <div className="card">
        <Empty title="Escolha um plano">
          <p>O ciclo é montado com as disciplinas de um concurso. O tempo estudado num tópico comum conta no ciclo de todos os planos que o têm.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            {plans.map((p) => <button key={p.id} className="btn" onClick={() => setUI({ activePlanId: p.id })}><span className="dot" style={{ background: p.color }} /> {p.name}</button>)}
          </div>
        </Empty>
      </div>
    )
  }
  return <PlanCycle plan={scope.plan} />
}

function PlanCycle({ plan }: { plan: Plan }) {
  const { data, scope } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const cycle = live(data.cycles).find((c) => c.planId === plan.id)
  const [wizard, setWizard] = useState(false)
  const [edit, setEdit] = useState(false)
  const [addSub, setAddSub] = useState<string | null>(null)

  if (!cycle) {
    return (
      <div className="card">
        <HoldNotice />
        <Empty title="Nenhum ciclo montado para este plano">
          <p>No ciclo, as disciplinas se revezam numa ordem fixa, sem depender do dia da semana. Se você estudou menos hoje, o ciclo continua de onde parou.</p>
          <button className="btn primary" onClick={() => setWizard(true)} disabled={!plan.subjects.length}><Icon name="cycle" /> Montar ciclo</button>
          {!plan.subjects.length && <p className="small">Adicione disciplinas ao edital primeiro.</p>}
        </Empty>
        {wizard && <CycleWizard plan={plan} onClose={() => setWizard(false)} />}
      </div>
    )
  }
  const pr = cycleProgress(data, scope, cycle)
  const held = holdOf(plan, today())
  const finished = pr.total > 0 && pr.done >= pr.total

  // anel
  let acc = 0
  const R = 60, C = 2 * Math.PI * R
  return (
    <div className="stack">
      <TodayPanel />
      <div className="grid g-main">
        <div className="card">
          <div className="card-h">
            <span className="label">Volta {cycle.rounds + 1} · desde {fmtDate(cycle.roundStart)}</span>
            <div className="row">
              <button className="btn sm" onClick={() => setEdit(!edit)}><Icon name="edit" size={14} /> {edit ? 'Pronto' : 'Editar'}</button>
              <button className="btn sm ghost" onClick={() => setWizard(true)}>Refazer</button>
            </div>
          </div>
          {pr.items.map((it, idx) => {
            const s = data.subjects[it.subjectId]
            const isNext = !held && pr.next?.id === it.id
            return (
              <div key={it.id} className="list-item" style={{ background: isNext ? 'var(--primary-soft)' : undefined, borderRadius: isNext ? 10 : 0, padding: '10px 8px' }}>
                <span className="xs muted" style={{ width: 18 }}>{idx + 1}</span>
                <span className="dot" style={{ background: s?.color, width: 12, height: 12 }} />
                <div className="grow">
                  <div className="row between small">
                    <b>{s?.name ?? '(disciplina removida)'}</b>
                    {edit ? (
                      <span className="row">
                        <input className="in" style={{ width: 70, padding: '4px 6px' }} inputMode="numeric" value={it.minutes} onChange={(e) => st.saveCycle({ ...cycle, items: cycle.items.map((x) => (x.id === it.id ? { ...x, minutes: parseInt(e.target.value) || 0 } : x)) })} /> min
                        <button className="btn icon ghost" disabled={idx === 0} onClick={() => { const a = [...cycle.items]; [a[idx - 1], a[idx]] = [a[idx], a[idx - 1]]; st.saveCycle({ ...cycle, items: a }) }}><Icon name="up" size={14} /></button>
                        <button className="btn icon ghost" disabled={idx === cycle.items.length - 1} onClick={() => { const a = [...cycle.items]; [a[idx + 1], a[idx]] = [a[idx], a[idx + 1]]; st.saveCycle({ ...cycle, items: a }) }}><Icon name="down" size={14} /></button>
                        <button className="btn icon ghost" onClick={() => st.saveCycle({ ...cycle, items: cycle.items.filter((x) => x.id !== it.id) })}><Icon name="trash" size={14} /></button>
                      </span>
                    ) : (
                      <span className="muted">{fmtMin(it.done)} / {fmtMin(it.minutes)}</span>
                    )}
                  </div>
                  <div style={{ marginTop: 6 }}><Bar pct={(100 * it.done) / (it.minutes || 1)} color={s?.color} /></div>
                </div>
                {!edit && isNext && <button className="btn sm primary" onClick={() => openStudy({ subjectId: it.subjectId })}>Registrar</button>}
              </div>
            )
          })}
          {edit && (
            <div className="row mt">
              <Picker value={addSub} options={plan.subjects.map((ps) => ({ value: ps.subjectId, label: data.subjects[ps.subjectId]?.name ?? '' }))} onChange={setAddSub} placeholder="Adicionar sessão de…" searchPlaceholder="Buscar disciplina" />
              <button className="btn" disabled={!addSub} onClick={() => { if (addSub) st.saveCycle({ ...cycle, items: [...cycle.items, { id: uid(), subjectId: addSub, minutes: 60 }] }) }}><Icon name="plus" /></button>
            </div>
          )}
        </div>
        <div className="stack">
          <div className="card" style={{ textAlign: 'center' }}>
            <svg viewBox="0 0 160 160" className="ring" style={{ margin: '0 auto', display: 'block', width: 180, height: 180 }}>
              <circle cx="80" cy="80" r={R} fill="none" stroke="var(--soft)" strokeWidth="18" />
              {pr.items.map((it) => {
                const len = (it.minutes / (pr.total || 1)) * C
                const doneLen = (it.done / (pr.total || 1)) * C
                const off = acc
                acc += len
                return (
                  <g key={it.id}>
                    <circle cx="80" cy="80" r={R} fill="none" stroke={data.subjects[it.subjectId]?.color} strokeOpacity={0.25} strokeWidth="18" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" />
                    <circle cx="80" cy="80" r={R} fill="none" stroke={data.subjects[it.subjectId]?.color} strokeWidth="18" strokeDasharray={`${Math.max(0, doneLen - (doneLen ? 1.5 : 0))} ${C}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" />
                  </g>
                )
              })}
              <text x="80" y="78" textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--ink)">{pr.pct}%</text>
              <text x="80" y="98" textAnchor="middle" fontSize="11" fill="var(--muted)">{fmtMin(pr.done)} de {fmtMin(pr.total)}</text>
            </svg>
            {finished ? (
              <button className="btn primary mt" onClick={() => st.saveCycle({ ...cycle, rounds: cycle.rounds + 1, roundStart: today(), roundStartTs: Date.now() })}>Volta concluída! Começar a próxima</button>
            ) : (
              <button className="btn sm ghost mt" onClick={() => confirm('Recomeçar a volta do zero a partir de agora?') && st.saveCycle({ ...cycle, roundStart: today(), roundStartTs: Date.now() })}>Recomeçar volta</button>
            )}
          </div>
          <RouteCard plan={plan} />
          <RoutineCard />
          <div className="card small muted">
            O progresso do ciclo usa os registros de estudo deste plano desde o início da volta, incluindo os que foram feitos em tópicos compartilhados com outros planos.
          </div>
        </div>
      </div>
      {wizard && <CycleWizard plan={plan} existing={cycle} onClose={() => setWizard(false)} />}
    </div>
  )
}

const KNOW = ['Não conheço', 'Conheço pouco', 'Mediano', 'Conheço bem', 'Domino']
const WEIGHT = ['Não sei', 'Baixo', 'Médio', 'Alto', 'Muito alto']

function CycleWizard({ plan, existing, onClose }: { plan: Plan; existing?: Cycle; onClose: () => void }) {
  const { data } = useScope()
  const st = useStore()
  const [hours, setHours] = useState('12')
  const [maxSession, setMaxSession] = useState('90')
  const [cfg, setCfg] = useState(plan.subjects.map((ps) => ({ subjectId: ps.subjectId, on: true, weight: ps.weight || 0, knowledge: ps.knowledge || 3 })))

  const score = (c: (typeof cfg)[number]) => (c.weight === 0 ? 2.5 : c.weight + 1) * (6 - c.knowledge)
  const active = cfg.filter((c) => c.on)
  const totalScore = active.reduce((a, c) => a + score(c), 0)
  const totalMin = (parseFloat(hours.replace(',', '.')) || 0) * 60
  const alloc = active.map((c) => ({ ...c, min: Math.round(((totalMin * score(c)) / (totalScore || 1)) / 5) * 5 }))

  function build() {
    const maxS = parseInt(maxSession) || 90
    const queues = alloc
      .sort((a, b) => b.min - a.min)
      .map((a) => {
        const n = Math.max(1, Math.round(a.min / maxS))
        const each = Math.max(15, Math.round(a.min / n / 5) * 5)
        return Array.from({ length: n }, () => ({ id: uid(), subjectId: a.subjectId, minutes: each }))
      })
    const items: CycleItem[] = []
    let more = true
    for (let r = 0; more; r++) {
      more = false
      queues.forEach((q) => { if (q[r]) { items.push(q[r]); more = true } })
    }
    st.savePlan({ ...plan, subjects: plan.subjects.map((ps) => { const c = cfg.find((x) => x.subjectId === ps.subjectId)!; return { ...ps, weight: c.weight, knowledge: c.knowledge } }) })
    st.saveCycle({ id: existing?.id, planId: plan.id, items, roundStart: today(), roundStartTs: Date.now(), rounds: existing?.rounds ?? 0 })
    onClose()
  }

  const upd = (i: number, p: Partial<(typeof cfg)[number]>) => setCfg(cfg.map((c, j) => (j === i ? { ...c, ...p } : c)))
  return (
    <Modal wide title="Montar ciclo de estudos" onClose={onClose} footer={<><div className="grow small muted">{alloc.length} disciplinas · {fmtMin(alloc.reduce((a, c) => a + c.min, 0))} por volta</div><button className="btn primary" disabled={!alloc.length || !totalMin} onClick={build}>Criar ciclo</button></>}>
      <div className="grid g2">
        <label className="field"><span>Horas de estudo por volta do ciclo</span><input className="in" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
        <label className="field"><span>Duração máxima de cada sessão (min)</span><input className="in" inputMode="numeric" value={maxSession} onChange={(e) => setMaxSession(e.target.value)} /></label>
      </div>
      <div className="small muted">Quanto menos você domina a disciplina e quanto mais ela pesa na prova, mais tempo ela recebe.</div>
      <div style={{ overflowX: 'auto' }}>
        <table className="t">
          <thead><tr><th></th><th>Disciplina</th><th>Quanto domina</th><th>Peso na prova</th><th className="num">Tempo</th></tr></thead>
          <tbody>
            {cfg.map((c, i) => {
              const a = alloc.find((x) => x.subjectId === c.subjectId)
              return (
                <tr key={c.subjectId}>
                  <td><input type="checkbox" checked={c.on} onChange={(e) => upd(i, { on: e.target.checked })} /></td>
                  <td><span className="dot" style={{ background: data.subjects[c.subjectId]?.color }} /> {data.subjects[c.subjectId]?.name}</td>
                  <td><Picker value={String(c.knowledge)} options={KNOW.map((k, j) => ({ value: String(j + 1), label: k }))} onChange={(v) => v && upd(i, { knowledge: +v })} placeholder="Domínio" search={false} /></td>
                  <td><Picker value={String(c.weight)} options={WEIGHT.map((k, j) => ({ value: String(j), label: k }))} onChange={(v) => v != null && upd(i, { weight: +v })} placeholder="Peso" search={false} /></td>
                  <td className="num">{a ? fmtMin(a.min) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}
