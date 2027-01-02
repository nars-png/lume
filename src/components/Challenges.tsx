import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { live, uid, useStore } from '../store'
import { useUI } from '../uiStore'
import type { Challenge, ChallengeMetric, ChallengeTarget } from '../types'
import { achievements, missingText, nearest } from '../lib/achievements'
import { challengeStates, isOpen, MAX_ACTIVE, suggestions, type ChallengeState, type Suggestion } from '../lib/challenges'
import { addDays, diffDays, fmtDate, fmtMin, longWeekday, startOfWeek, today } from '../lib/date'
import { ChallengeForm } from './ChallengeForm'
import { Icon } from './Icon'
import { labelOf, METRIC, val } from './challengeMetrics'
import { MedalArt, plateText } from './Medal'
import { Bar, Empty, Modal } from './ui'

const period = (a: string, b: string) => `${fmtDate(a, true)} a ${fmtDate(b, true)}`

function when(s: ChallengeState, t: string): string {
  const { start, end } = s.challenge
  if (s.status === 'futuro') return diffDays(start, t) === 1 ? 'começa amanhã' : `começa em ${diffDays(start, t)} dias`
  const d = diffDays(end, t)
  return d === 0 ? 'termina hoje' : d === 1 ? 'termina amanhã' : `faltam ${d} dias`
}

function Targets({ s }: { s: ChallengeState }) {
  return (
    <div className="ch-targets">
      {s.targets.map((x) => (
        <div key={x.metric}>
          <div className="row between small">
            <span>{labelOf(x)}</span>
            <span>{x.met && <Icon name="check" size={13} />} <b>{val(x.metric, x.value)}</b> de {val(x.metric, x.goal)}</span>
          </div>
          <Bar pct={(100 * x.value) / x.goal} kind={x.met ? 'ok' : 'accent'} />
        </div>
      ))}
    </div>
  )
}

/** Aceitar um desafio: quando começa e o tamanho de cada meta */
function AcceptModal({ base, options, onClose }: { base: Suggestion; options: { start: string; label: string; s?: Suggestion }[]; onClose: () => void }) {
  const [start, setStart] = useState(base.start)
  const s = options.find((o) => o.start === start)?.s ?? base
  const [edits, setEdits] = useState<Partial<Record<ChallengeMetric, string>>>({})
  const shown = (x: ChallengeTarget) => edits[x.metric] ?? String(x.metric === 'minutos' ? Math.round(x.goal / 6) / 10 : x.goal).replace('.', ',')
  const days = diffDays(s.end, s.start) + 1
  const targets = s.targets.map((x) => {
    const n = Number(shown(x).replace(',', '.'))
    const goal = Math.round(x.metric === 'minutos' ? n * 60 : n)
    const max = x.metric === 'dias' ? days : x.metric === 'aproveitamento' ? 100 : Infinity
    return { metric: x.metric, goal, ok: goal > 0 && goal <= max }
  })
  const ok = targets.every((x) => x.ok)
  const save = () => {
    const id = uid()
    useStore.getState().set('challenges', { id, updatedAt: 0, key: s.key, kind: s.kind, title: s.title, start: s.start, end: s.end, targets: targets.map(({ metric, goal }) => ({ metric, goal })), ...(s.planId ? { planId: s.planId } : {}), ...(s.subjectId ? { subjectId: s.subjectId } : {}) })
    useUI.getState().notify('Desafio aceito')
    onClose()
  }
  return (
    <Modal title={s.title} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Agora não</button><button className="btn primary" disabled={!ok} onClick={save}>Aceitar desafio</button></>}>
      <div className="small">{s.why}</div>
      {options.length > 1 && (
        <div className="field"><span>Quando começa</span>
          <div className="tabs" style={{ alignSelf: 'flex-start' }}>{options.map((o) => <button key={o.start} className={start === o.start ? 'on' : ''} onClick={() => setStart(o.start)}>{o.label}</button>)}</div>
        </div>
      )}
      <div className="small muted">De {period(s.start, s.end)}</div>
      <div className="grid g2">
        {s.targets.map((x, i) => (
          <label key={x.metric} className="field"><span>{METRIC[x.metric].field}</span>
            <input className="in" inputMode="decimal" value={shown(x)} aria-invalid={!targets[i].ok} onChange={(e) => setEdits({ ...edits, [x.metric]: e.target.value })} />
            {!targets[i].ok && <span className="xs" style={{ color: 'var(--bad)' }}>{x.metric === 'dias' ? `De 1 a ${days} dias.` : x.metric === 'aproveitamento' ? 'De 1 a 100.' : 'Digite um número maior que zero.'}</span>}
          </label>
        ))}
      </div>
      {s.targets.length > 1 && <div className="xs muted">O desafio fecha no dia em que todas as metas estiverem cumpridas.</div>}
    </Modal>
  )
}

/** meta marcada à mão: uma marca por dia, que ela pode desfazer */
function MarkToday({ c, t }: { c: Challenge; t: string }) {
  const marks = c.marks ?? []
  const on = marks.includes(t)
  return (
    <button className={'btn sm' + (on ? '' : ' primary')} style={{ alignSelf: 'flex-start' }} aria-pressed={on} onClick={() => useStore.getState().set('challenges', { ...c, marks: on ? marks.filter((d) => d !== t) : [...marks, t] })}>
      <Icon name={on ? 'x' : 'check'} size={14} /> {on ? 'Desmarcar hoje' : 'Cumpri hoje'}
    </button>
  )
}

export function ChallengesTab() {
  const data = useData()
  const t = today()
  const states = useMemo(() => challengeStates(data, t), [data, t])
  const open = states.filter(isOpen)
  const past = states.filter((s) => !isOpen(s)).reverse()
  const monday = addDays(startOfWeek(t), 7)
  const now = useMemo(() => suggestions(data, t, t), [data, t])
  const later = useMemo(() => suggestions(data, monday, t), [data, monday, t])
  const [pick, setPick] = useState<Suggestion | null>(null)
  const [form, setForm] = useState<{ edit?: Challenge; copy?: Challenge } | null>(null)
  const [leave, setLeave] = useState<string | null>(null)
  const full = open.length >= MAX_ACTIVE
  const names = (s: { planId?: string; subjectId?: string }) => (s.planId ? data.plans[s.planId]?.name : s.subjectId ? data.subjects[s.subjectId]?.name : 'todos os planos')

  return (
    <div className="stack">
      <div className="card">
        <div className="card-h"><span className="label">Seus desafios</span><div className="row"><span className="small muted">{open.length} de {MAX_ACTIVE}</span><button className="btn sm primary" disabled={full} onClick={() => setForm({})}><Icon name="plus" size={14} /> Criar desafio</button></div></div>
        {!open.length && <Empty title="Nenhum desafio aberto">Crie o seu ou escolha uma sugestão abaixo. Um de cada vez já é bastante.</Empty>}
        <div className="grid g2">
          {open.map((s) => (
            <div key={s.challenge.id} className="ch">
              <div className="row between"><b>{s.challenge.title}</b><span className="tag pri">{when(s, t)}</span></div>
              <div className="xs muted">{period(s.challenge.start, s.challenge.end)} · conta {names(s.challenge)}</div>
              <Targets s={s} />
              {s.status === 'ativo' && s.challenge.targets.some((x) => x.metric === 'manual') && <MarkToday c={s.challenge} t={t} />}
              {leave === s.challenge.id ? (
                <div className="row wrap small"><span className="grow">Sair apaga este desafio. Seus estudos continuam.</span><button className="btn sm" onClick={() => setLeave(null)}>Ficar</button><button className="btn sm danger" onClick={() => { useStore.getState().remove('challenges', s.challenge.id); setLeave(null) }}>Sair</button></div>
              ) : (
                <div className="row" style={{ marginTop: 'auto' }}>
                  {s.challenge.kind === 'proprio' && <button className="btn sm ghost" onClick={() => setForm({ edit: s.challenge })}>Editar</button>}
                  <button className="btn sm ghost" onClick={() => setLeave(s.challenge.id)}>Sair do desafio</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <span className="label">Sugestões para agora</span>
        <div className="small muted" style={{ margin: '4px 0 12px' }}>Saem dos seus planos, das revisões e dos erros em aberto. Você ajusta o tamanho antes de aceitar.</div>
        <div className="grid g2">
          {now.map((s) => (
            <div key={s.key} className="ch">
              <b>{s.title}</b>
              <div className="xs muted">{s.fixed ? period(s.start, s.end) : `${diffDays(s.end, s.start) + 1} dias`} · conta {names(s)}</div>
              <div className="small">{s.why}</div>
              <div className="row wrap" style={{ gap: 6 }}>{s.targets.map((x) => <span key={x.metric} className="tag">{METRIC[x.metric].l}: {val(x.metric, x.goal)}</span>)}</div>
              <button className="btn sm primary" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} disabled={full} onClick={() => setPick(s)}>Quero este</button>
            </div>
          ))}
        </div>
        {full && <div className="small muted mt">Você já tem {MAX_ACTIVE} desafios abertos. Termine ou saia de um para aceitar outro.</div>}
      </div>

      {past.length > 0 && (
        <div className="card">
          <span className="label">Desafios anteriores</span>
          {past.map((s) => (
            <div key={s.challenge.id} className="list-item">
              <div className="grow"><b>{s.challenge.title}</b><div className="xs muted">{period(s.challenge.start, s.challenge.end)}</div><div className="small">{s.targets.map((x) => `${labelOf(x)}: ${val(x.metric, x.value)} de ${val(x.metric, x.goal)}`).join(' · ')}</div></div>
              {s.doneOn ? <span className="tag ok">concluído em {fmtDate(s.doneOn, true)}</span> : <span className="tag">chegou a {Math.round(100 * s.progress)}%</span>}
              <button className="btn sm ghost" disabled={full} onClick={() => setForm({ copy: s.challenge })}>Repetir</button>
            </div>
          ))}
        </div>
      )}
      {form && <ChallengeForm {...form} onClose={() => setForm(null)} />}
      {pick && (
        <AcceptModal
          base={pick}
          onClose={() => setPick(null)}
          options={pick.fixed ? [] : [{ start: t, label: 'Hoje', s: pick }, { start: monday, label: `${longWeekday(monday)}, ${fmtDate(monday, true)}`, s: later.find((x) => x.key === pick.key) }].filter((o) => o.s)}
        />
      )}
    </div>
  )
}

/** Cartão do Início: o desafio aberto, ou a medalha mais perto de sair */
export function AwardsCard() {
  const data = useData()
  const t = today()
  const go = useUI((s) => s.go)
  const setTab = useUI((s) => s.setAwardsTab)
  const open = useMemo(() => challengeStates(data, t).filter(isOpen), [data, t])
  const near = useMemo(() => (live(data.logs).length ? nearest(achievements(data, t))[0] : undefined), [data, t])
  if (!live(data.logs).length) return null
  const show = (tab: 'medalhas' | 'desafios') => { setTab(tab); go('conquistas') }
  return (
    <div className="card">
      <div className="card-h"><span className="label">{open.length ? 'Seus desafios' : 'Conquistas'}</span><button className="btn sm ghost" onClick={() => show(open.length ? 'desafios' : 'medalhas')}>Ver tudo <Icon name="right" size={14} /></button></div>
      {open.map((s) => (
        <div key={s.challenge.id} className="ch-mini">
          <div className="row between small"><b>{s.challenge.title}</b><span className="muted">{when(s, t)}</span></div>
          {s.status === 'ativo' && <Targets s={s} />}
          {s.status === 'ativo' && s.challenge.targets.some((x) => x.metric === 'manual') && <MarkToday c={s.challenge} t={t} />}
        </div>
      ))}
      {near && (
        <button className="near" onClick={() => show('medalhas')}>
          <MedalArt id={near.family.id} level={near.level} rays={near.family.levels.length} plate={plateText(near.family.id, near.next!, near.family.percent)} size={46} />
          <span className="grow"><b className="small">{near.family.name}</b><span className="xs muted">{missingText(near)}</span><Bar pct={100 * near.progress} kind="accent" /></span>
        </button>
      )}
      {!open.length && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => show('desafios')}>Escolher um desafio</button>}
    </div>
  )
}
