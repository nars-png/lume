import { useState } from 'react'
import { useData } from '../hooks'
import { useStore, live, PALETTE } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Modal, PctTag, Empty } from '../components/ui'
import { editalProgress, scopeOf, scopedLogs, totals } from '../lib/stats'
import { PlanStatusModal } from '../components/PlanStatus'
import { FreedSaturday, RouteModal } from '../components/Route'
import { NucleusModal } from '../components/Nucleus'
import { eligible, listNames, shortName, sourcesOf } from '../lib/nucleus'
import { ROUTE_LABEL } from '../lib/route'
import { holdLabel, holdOf, resumeLabel } from '../lib/hold'
import { fmtDate, fmtMin, today } from '../lib/date'
import type { Plan } from '../types'
import { DateField } from '../components/DateField'

export default function Plans() {
  const data = useData()
  const setUI = useStore((s) => s.setUI)
  const go = useUI((s) => s.go)
  const [edit, setEdit] = useState<Partial<Plan> | null>(null)
  const [status, setStatus] = useState<Plan | null>(null)
  const [route, setRoute] = useState<Plan | null>(null)
  const [nucleus, setNucleus] = useState<Plan | 'novo' | null>(null)
  const plans = live(data.plans).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
  const active = plans.filter((p) => !p.archived)
  const groups = [
    { title: 'Em andamento', plans: active.filter((p) => !holdOf(p, today())) },
    { title: 'Pausados', plans: active.filter((p) => holdOf(p, today())) },
    { title: 'Encerrados', plans: plans.filter((p) => p.archived) },
  ]
  const running = groups[0].plans.length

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
    const hold = holdOf(p, today())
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
            <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
            {hold && <div className="tag pri"><Icon name={hold.kind === 'parada' ? 'stop' : 'pause'} size={12} /> {holdLabel(hold)}</div>}
            {p.route && !p.archived && <div className="tag pri"><Icon name="flame" size={12} /> Rota {ROUTE_LABEL[p.route.kind]}</div>}
            {p.nucleus && (sourcesOf(data, p.nucleus.from)
              ? <div className="tag"><Icon name="layers" size={12} /> Concilia {listNames(sourcesOf(data, p.nucleus.from)!.map(shortName))}, de {fmtDate(p.nucleus.start, true)} a {fmtDate(p.nucleus.end, true)}</div>
              : <div className="tag warn">Um plano de origem foi apagado: este núcleo não se atualiza mais</div>)}
            {p.nucleus?.stale && !p.archived && <div className="tag warn"><Icon name="flame" size={12} /> O núcleo mudou. Abra a Rota para refazer o cronograma</div>}
            {p.archived && p.endedAt && <div className="tag">Encerrado em {fmtDate(p.endedAt, true)}</div>}
            {sh > 0 && <div className="tag warn"><Icon name="link" size={12} /> {sh} tópicos em comum com outros planos</div>}
            </div>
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
          <div className="row">
          {!p.archived && <button className="btn sm" disabled={!p.subjects.length} onClick={(e) => { e.stopPropagation(); setRoute(p) }}><Icon name="flame" size={14} /> Rota</button>}
          {p.nucleus && !p.archived && <button className="btn sm" onClick={(e) => { e.stopPropagation(); setNucleus(p) }}><Icon name="layers" size={14} /> Núcleo</button>}
          <button className="btn sm" onClick={(e) => { e.stopPropagation(); setStatus(p) }}><Icon name={hold || p.archived ? 'play' : 'pause'} size={14} /> {p.archived ? 'Reabrir' : hold ? resumeLabel(hold) : 'Pausar'}</button>
          <button className="btn icon ghost" onClick={(e) => { e.stopPropagation(); setEdit(p) }} aria-label="Editar plano"><Icon name="edit" /></button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="row between">
        <span className="muted">{running} {running === 1 ? 'plano em andamento' : 'planos em andamento'}</span>
        <div className="row wrap">
          {eligible(data).length > 1 && <button className="btn" onClick={() => setNucleus('novo')}><Icon name="layers" /> Conciliar planos</button>}
          <button className="btn primary" onClick={() => setEdit({})}><Icon name="plus" /> Criar plano</button>
        </div>
      </div>
      {active.length > 1 && (
        <div className="shared-note">
          <Icon name="link" size={16} />
          <span>Os planos usam o mesmo catálogo de tópicos. Quando você registra um estudo num tópico que aparece em mais de um edital, ele conta em todos esses planos, sem precisar trocar de plano.</span>
        </div>
      )}
      {active.map((p) => <FreedSaturday key={p.id} plan={p} onOpen={() => setRoute(p)} />)}
      {!plans.length && <div className="card"><Empty title="Nenhum plano ainda">Crie um plano para cada concurso que você está estudando.</Empty></div>}
      {groups.map((g) => g.plans.length > 0 && (
        <section key={g.title} className="stack plan-group" aria-label={g.title}>
          <h2 className="row">{g.title} <span className="tag">{g.plans.length}</span></h2>
          {g.plans.map(card)}
        </section>
      ))}
      {route && <RouteModal plan={route} onClose={() => setRoute(null)} />}
      {nucleus && <NucleusModal plan={nucleus === 'novo' ? undefined : nucleus} onClose={() => setNucleus(null)} onSaved={(id) => { setNucleus(null); setRoute(useStore.getState().plans[id]) }} />}
      {status && <PlanStatusModal plan={status} onClose={() => setStatus(null)} />}
      {edit && <PlanModal plan={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

export function PlanModal({ plan, onClose }: { plan: Partial<Plan>; onClose: () => void }) {
  const savePlan = useStore((s) => s.savePlan)
  const [status, setStatus] = useState(false)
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
  if (status) return <PlanStatusModal plan={plan as Plan} onClose={onClose} />
  return (
    <Modal
      title={plan.id ? 'Editar plano' : 'Novo plano'}
      onClose={onClose}
      footer={
        <>
          {plan.id && <button className="btn ghost" onClick={() => setStatus(true)}>{plan.archived ? 'Reabrir ou apagar' : 'Pausar, encerrar ou apagar'}</button>}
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
        <label className="field"><span>Data da prova (se já souber)</span><DateField value={f.examDate} onChange={(v) => setF({ ...f, examDate: v })} /></label>
        <label className="field"><span>Cor</span>
          <div className="row wrap">{PALETTE.map((c) => <button key={c} onClick={() => setF({ ...f, color: c })} style={{ width: 26, height: 26, borderRadius: 8, background: c, border: f.color === c ? '3px solid var(--ink)' : '0', cursor: 'pointer' }} aria-label={c} />)}</div>
        </label>
      </div>
      {!plan.id && <div className="small muted">Depois de criar, você monta o edital: importando o texto do conteúdo programático ou cadastrando disciplinas e tópicos à mão.</div>}
    </Modal>
  )
}
