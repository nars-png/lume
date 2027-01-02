import { useState } from 'react'
import { useData } from '../hooks'
import { live, uid, useStore } from '../store'
import { useUI } from '../uiStore'
import type { Challenge, ChallengeMetric } from '../types'
import { draftProblem, MAX_DAYS } from '../lib/challenges'
import { addDays, diffDays, fmtMin, today } from '../lib/date'
import { isStudyDay, rulesOf } from '../lib/goals'
import { fromField, METRIC, toField } from './challengeMetrics'
import { DateField } from './DateField'
import { Picker } from './Picker'
import { Modal } from './ui'

const ORDER: ChallengeMetric[] = ['dias', 'minutos', 'questoes', 'aproveitamento', 'revisoes', 'erros', 'simulados', 'metas', 'topicos', 'paginas', 'informativos', 'manual']
const START: Record<ChallengeMetric, string> = { dias: '5', minutos: '10', questoes: '75', aproveitamento: '80', revisoes: '10', erros: '10', simulados: '1', metas: '10', topicos: '5', paginas: '100', informativos: '2', manual: '5' }
const LENGTHS = [7, 14, 30]

/** Desafio criado por ela: novo, editado (`edit`) ou feito a partir de um anterior (`copy`) */
export function ChallengeForm({ edit, copy, onClose }: { edit?: Challenge; copy?: Challenge; onClose: () => void }) {
  const data = useData()
  const t = today()
  const from = edit ?? copy
  const [title, setTitle] = useState(from?.title ?? '')
  const [start, setStart] = useState(edit?.start ?? t)
  const [end, setEnd] = useState(edit?.end ?? addDays(t, copy ? diffDays(copy.end, copy.start) : 6))
  const [scope, setScope] = useState(from?.planId ? 'p:' + from.planId : from?.subjectId ? 's:' + from.subjectId : 'all')
  const [picked, setPicked] = useState<Partial<Record<ChallengeMetric, string>>>(() => (from ? Object.fromEntries(from.targets.map((x) => [x.metric, toField(x.metric, x.goal)])) : { dias: START.dias }))
  const [label, setLabel] = useState(from?.targets.find((x) => x.metric === 'manual')?.label ?? '')
  const [tried, setTried] = useState(false)

  const chosen = ORDER.filter((m) => picked[m] != null)
  const targets = chosen.map((metric) => ({ metric, goal: fromField(metric, picked[metric]!), ...(metric === 'manual' ? { label: label.trim() } : {}) }))
  const problem = draftProblem({ title, start, end, targets })
  const days = start && end ? diffDays(end, start) + 1 : 0

  const toggle = (m: ChallengeMetric) => {
    const next = { ...picked }
    if (next[m] != null) {
      delete next[m]
      if (m === 'questoes') delete next.aproveitamento
    } else {
      next[m] = START[m]
      // o acerto só faz sentido com uma quantidade de questões
      if (m === 'aproveitamento') next.questoes ??= START.questoes
    }
    setPicked(next)
  }
  // mudar o começo leva o fim junto, com a mesma duração
  const moveStart = (d: string) => {
    if (d && days > 0) setEnd(addDays(d, days - 1))
    setStart(d)
  }

  const { capacity, restDays } = rulesOf(data.settings)
  const rest = restDays.length ? restDays : [0]
  let studyDays = 0
  if (days > 0 && days <= MAX_DAYS) for (let d = start; d <= end; d = addDays(d, 1)) if (isStudyDay(d, rest)) studyDays++
  const perDay = (targets.find((x) => x.metric === 'minutos')?.goal ?? 0) / Math.max(1, studyDays)

  const plans = live(data.plans).filter((p) => !p.archived || 'p:' + p.id === scope)
  const subjects = live(data.subjects).sort((a, b) => a.name.localeCompare(b.name))

  const save = () => {
    setTried(true)
    if (problem) return
    const id = edit?.id ?? uid()
    useStore.getState().set('challenges', {
      id, updatedAt: 0, key: edit?.key ?? 'proprio:' + id, kind: 'proprio', title: title.trim(), start, end, targets,
      ...(scope.startsWith('p:') ? { planId: scope.slice(2) } : scope.startsWith('s:') ? { subjectId: scope.slice(2) } : {}),
      ...(edit?.marks ? { marks: edit.marks } : {}),
    })
    useUI.getState().notify(edit ? 'Desafio salvo' : 'Desafio criado')
    onClose()
  }

  return (
    <Modal
      title={edit ? 'Editar desafio' : 'Criar desafio'}
      onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={save}>{edit ? 'Salvar' : 'Criar desafio'}</button></>}
    >
      <label className="field"><span>Nome</span><input className="in" value={title} maxLength={60} placeholder="Ex.: Maratona de Administrativo" onChange={(e) => setTitle(e.target.value)} /></label>
      <div className="grid g2">
        <div className="field"><span>Começa em</span><DateField ariaLabel="Começa em" value={start} min={edit && edit.start < t ? edit.start : t} onChange={moveStart} /></div>
        <div className="field"><span>Termina em</span><DateField ariaLabel="Termina em" value={end} min={start || t} onChange={setEnd} /></div>
      </div>
      <div className="row wrap small" style={{ gap: 6 }}>
        {LENGTHS.map((n) => <button key={n} type="button" className={'btn sm' + (days === n ? ' primary' : '')} disabled={!start} onClick={() => setEnd(addDays(start, n - 1))}>{n} dias</button>)}
        {days > 0 && !LENGTHS.includes(days) && <span className="muted">{days} {days === 1 ? 'dia' : 'dias'}</span>}
      </div>
      <div className="field"><span>O que conta</span>
        <Picker
          ariaLabel="O que conta"
          value={scope}
          onChange={(v) => setScope(v ?? 'all')}
          placeholder="Todos os planos"
          searchPlaceholder="Buscar plano ou disciplina"
          options={[{ value: 'all', label: 'Todos os planos' }, ...plans.map((p) => ({ value: 'p:' + p.id, label: p.name, pre: 'Plano' })), ...subjects.map((s) => ({ value: 's:' + s.id, label: s.name, pre: 'Disciplina' }))]}
        />
      </div>
      <div className="field"><span>Metas</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {ORDER.map((m) => <button key={m} type="button" className={'btn sm' + (picked[m] != null ? ' primary' : '')} aria-pressed={picked[m] != null} onClick={() => toggle(m)}>{m === 'manual' ? 'Outra, marcada por mim' : METRIC[m].l}</button>)}
        </div>
      </div>
      {picked.manual != null && <label className="field"><span>O que você vai marcar</span><input className="in" value={label} maxLength={60} placeholder="Ex.: Reler a lei seca antes de dormir" onChange={(e) => setLabel(e.target.value)} /></label>}
      {chosen.length > 0 && (
        <div className="grid g2">
          {chosen.map((m) => <label key={m} className="field"><span>{METRIC[m].field}</span><input className="in" inputMode="decimal" value={picked[m]} onChange={(e) => setPicked({ ...picked, [m]: e.target.value })} /></label>)}
        </div>
      )}
      {picked.manual != null && <div className="xs muted">Nessa meta, você toca em "Cumpri hoje" no desafio, uma vez por dia.</div>}
      {picked.informativos != null && scope !== 'all' && <div className="xs muted">Informativos contam todos, mesmo com um plano ou uma disciplina escolhidos.</div>}
      {perDay > capacity && <div className="small" style={{ color: 'var(--warn)' }}>São {fmtMin(perDay)} por dia de estudo, acima do seu limite de {fmtMin(capacity)}. Dá para criar assim mesmo.</div>}
      {chosen.length > 1 && <div className="xs muted">O desafio fecha no dia em que todas as metas estiverem cumpridas.</div>}
      {tried && problem && <div className="small" role="alert" style={{ color: 'var(--bad)' }}>{problem}</div>}
    </Modal>
  )
}
