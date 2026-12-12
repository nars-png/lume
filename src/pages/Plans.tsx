import { useState } from 'react'
import { useData } from '../hooks'
import { useStore, live, PALETTE } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Modal, PctTag, Empty } from '../components/ui'
import { editalProgress, scopeOf, scopedLogs, totals } from '../lib/stats'
import { fmtDate, fmtMin, today } from '../lib/date'
import type { Plan } from '../types'

export default function Plans() {
  const data = useData()
  const setUI = useStore((s) => s.setUI)
  const go = useUI((s) => s.go)
  const [edit, setEdit] = useState<Partial<Plan> | null>(null)
  const plans = live(data.plans).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
  const active = plans.filter((p) => !p.archived)
  const archived = plans.filter((p) => p.archived)

  const sharedCount = (p: Plan) => {
    const mine = new Set(p.subjects.flatMap((s) => s.topicIds))
    const others = new Set(active.filter((o) => o.id !== p.id).flatMap((o) => o.subjects.flatMap((s) => s.topicIds)))
    let n = 0
    mine.forEach((t) => others.has(t) && n++)
    return n
  }

  const card = (p: Plan) => {
    const sc = scopeOf(data, p.id)
    const tt = totals(scopedLogs(data, sc))
    const pr = editalProgress(data, sc)
    const sh = sharedCount(p)
    return (
      <div key={p.id} className="card" style={{ cursor: 'pointer' }} onClick={() => { setUI({ activePlanId: p.id }); go('edital') }}>
        <div className="row wrap" style={{ gap: 18 }}>
          <span className="chip" style={{ background: p.color, width: 46, height: 46, borderRadius: 12, fontSize: '1rem' }}>{p.name.slice(0, 2).toUpperCase()}</span>
          <div className="grow" style={{ minWidth: 180 }}>
            <h2>{p.name}</h2>
            <div className="small muted">
              {[p.org, p.role].filter(Boolean).join(' · ')} {p.org || p.role ? '·' : ''} criado em {fmtDate(p.createdAt, true)}
              {p.examDate && <> · prova em {fmtDate(p.examDate, true)}</>}
            </div>
            {sh > 0 && <div className="tag warn" style={{ marginTop: 6 }}><Icon name="link" size={12} /> {sh} tópicos em comum com outros planos</div>}
          </div>
          <div style={{ minWidth: 130 }}>
            <div className="label">Avanço no edital</div>
            <div className="row" style={{ marginTop: 6 }}><div className="grow"><Bar pct={pr.pct} kind="ok" /></div><b>{pr.pct}%</b></div>
          </div>
          <div className="hide-m" style={{ minWidth: 90 }}>
            <div className="label">Horas</div>
            <b>{tt.minutes ? fmtMin(tt.minutes) : '—'}</b>
          </div>
          <div className="hide-m" style={{ minWidth: 80 }}>
            <div className="label">Questões</div>
            <b>{tt.qTotal || '—'}</b>
          </div>
          <div style={{ minWidth: 90 }}>
            <div className="label">Desempenho</div>
            <PctTag pct={tt.pct} />
          </div>
          <button className="btn icon ghost" onClick={(e) => { e.stopPropagation(); setEdit(p) }} aria-label="Editar plano"><Icon name="edit" /></button>
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="row between">
        <span className="muted">{active.length} {active.length === 1 ? 'plano ativo' : 'planos ativos'}</span>
        <button className="btn primary" onClick={() => setEdit({})}><Icon name="plus" /> Criar plano</button>
      </div>
      {active.length > 1 && (
        <div className="shared-note">
          <Icon name="link" size={16} />
          <span>Os planos usam o mesmo catálogo de tópicos. Quando você registra um estudo num tópico que aparece em mais de um edital, ele conta em todos esses planos, sem precisar trocar de plano.</span>
        </div>
      )}
      {active.map(card)}
      {!active.length && <div className="card"><Empty title="Nenhum plano ainda">Crie um plano para cada concurso que você está estudando.</Empty></div>}
      {archived.length > 0 && (
        <>
          <div className="label mt">Arquivados</div>
          {archived.map(card)}
        </>
      )}
      {edit && <PlanModal plan={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

export function PlanModal({ plan, onClose }: { plan: Partial<Plan>; onClose: () => void }) {
  const savePlan = useStore((s) => s.savePlan)
  const remove = useStore((s) => s.remove)
  const setUI = useStore((s) => s.setUI)
  const go = useUI((s) => s.go)
  const n = Object.keys(useStore.getState().plans).length
  const [f, setF] = useState({ name: plan.name ?? '', org: plan.org ?? '', role: plan.role ?? '', examDate: plan.examDate ?? '', color: plan.color ?? PALETTE[(n + 3) % PALETTE.length] })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  function save() {
    const id = savePlan({ ...(plan as Plan), ...f, examDate: f.examDate || undefined, createdAt: plan.createdAt ?? today(), subjects: plan.subjects ?? [] })
    if (!plan.id) {
      setUI({ activePlanId: id })
      go('edital')
    }
    onClose()
  }
  return (
    <Modal
      title={plan.id ? 'Editar plano' : 'Novo plano'}
      onClose={onClose}
      footer={
        <>
          {plan.id && (
            <>
              <button className="btn ghost danger" onClick={() => { if (confirm('Excluir este plano? Os estudos registrados e os tópicos do catálogo continuam salvos.')) { remove('plans', plan.id!); onClose() } }}>Excluir</button>
              <button className="btn ghost" onClick={() => { savePlan({ ...(plan as Plan), archived: !plan.archived }); onClose() }}>{plan.archived ? 'Reativar' : 'Arquivar'}</button>
            </>
          )}
          <div className="grow" />
          <button className="btn primary" disabled={!f.name.trim()} onClick={save}>Salvar</button>
        </>
      }
    >
      <label className="field"><span>Nome do plano</span><input className="in" autoFocus value={f.name} onChange={set('name')} placeholder="Ex.: TRT 4ª Região — Analista Judiciário" /></label>
      <div className="grid g2">
        <label className="field"><span>Órgão / banca</span><input className="in" value={f.org} onChange={set('org')} placeholder="Ex.: FCC" /></label>
        <label className="field"><span>Cargo</span><input className="in" value={f.role} onChange={set('role')} /></label>
      </div>
      <div className="grid g2">
        <label className="field"><span>Data da prova (se já souber)</span><input className="in" type="date" value={f.examDate} onChange={set('examDate')} /></label>
        <label className="field"><span>Cor</span>
          <div className="row wrap">{PALETTE.map((c) => <button key={c} onClick={() => setF({ ...f, color: c })} style={{ width: 26, height: 26, borderRadius: 8, background: c, border: f.color === c ? '3px solid var(--ink)' : '0', cursor: 'pointer' }} aria-label={c} />)}</div>
        </label>
      </div>
      {!plan.id && <div className="small muted">Depois de criar, você monta o edital: importando o texto do conteúdo programático ou cadastrando disciplinas e tópicos à mão.</div>}
    </Modal>
  )
}
