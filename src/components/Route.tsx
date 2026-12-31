import { Fragment, useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useStore } from '../store'
import { useUI } from '../uiStore'
import { Modal } from './ui'
import { Icon } from './Icon'
import { Picker } from './Picker'
import { addDays, fmtDate, fmtMin, startOfWeek, today, weekday } from '../lib/date'
import { rulesOf } from '../lib/goals'
import { goalVisible, holdOf } from '../lib/hold'
import { fmtRel, hasRelevance, relUnit } from '../lib/relevance'
import { suggestedRoute } from '../lib/enapRoute'
import { nucleusRoute } from '../lib/nucleus'
import { ROUTES, ROUTE_LABEL, canUndoRoute, defaultRoute, replaceableGoals, routePreview, treatmentOf, type RouteDay, type RouteStep } from '../lib/route'
import type { ID, Plan, RouteConfig, RouteKind, TopicTreatment } from '../types'
import { DateField } from './DateField'

const topics = (n: number) => `${n} ${n === 1 ? 'tópico' : 'tópicos'}`
const metas = (n: number) => `${n} ${n === 1 ? 'meta' : 'metas'}`

/** Aviso para o cronograma criado quando o sábado ainda reservava 1h para o caderno de erros. Nada muda sozinho. */
export function FreedSaturday({ plan, onOpen }: { plan: Plan; onOpen?: () => void }) {
  const data = useData()
  // ajuste antigo: null = ela já tinha desligado o caderno de sábado
  const day = (data.settings.routine as { errorsDay?: number | null } | undefined)?.errorsDay
  if (!plan.route || plan.route.errorsInReviews || plan.archived || day === null || !replaceableGoals(data, plan.id).length) return null
  return (
    <div className="shared-note">
      <Icon name="calendar" size={16} />
      <span className="grow">O caderno de erros deixou de ocupar <b>1h do sábado</b>, e o cronograma do plano {plan.name} foi criado antes disso. Para usar essa hora com conteúdo novo, crie o cronograma de novo. O que você já cumpriu e as metas que você criou ficam; as pendentes são remontadas.</span>
      {onOpen && <button className="btn sm" onClick={onOpen}>Abrir rota</button>}
    </div>
  )
}

/** Resumo da rota do plano, na página do ciclo */
export function RouteCard({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState(false)
  const r = plan.route
  return (
    <div className="card">
      <div className="card-h">
        <span className="label">Rota de estudo</span>
        <button className="btn sm" onClick={() => setOpen(true)}><Icon name="flame" size={14} /> {r ? 'Mudar' : 'Escolher'}</button>
      </div>
      <div className="small">{r ? <><b>{ROUTE_LABEL[r.kind]}</b>, criada em {fmtDate(r.createdAt, true)}. {ROUTES.find((x) => x.v === r.kind)!.help}</> : 'Escolha como o cronograma deste plano é montado: pelo que mais cai, pela ordem do edital ou do seu jeito.'}</div>
      <FreedSaturday plan={plan} />
      {open && <RouteModal plan={plan} onClose={() => setOpen(false)} />}
    </div>
  )
}

/** Lista de dias separada por vírgula; guarda o texto enquanto ela digita */
function Intervals({ label, value, onChange }: { label: string; value: number[]; onChange: (v: number[]) => void }) {
  const [text, setText] = useState(value.join(', '))
  const parse = (s: string) => [...new Set(s.split(/\D+/).map(Number).filter((n) => n > 0))].sort((a, b) => a - b)
  return (
    <label className="field"><span>{label}</span>
      <input className="in" inputMode="text" value={text} onChange={(e) => { setText(e.target.value); onChange(parse(e.target.value)) }} onBlur={() => setText(value.join(', '))} />
    </label>
  )
}

/** Escolher a rota do plano, ver a prévia do cronograma e só então trocar as metas. */
export function RouteModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const saved = useData()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const t = today()
  const hasRel = hasRelevance(plan)
  // o núcleo já traz o período; se ele mudou depois do cronograma, a rota segue o período novo
  const [suggested] = useState((): { cfg: RouteConfig; start: string; dayLimit?: number } | null => (plan.nucleus && (!plan.route || plan.nucleus.stale) ? nucleusRoute(saved, plan, t) : plan.route ? null : suggestedRoute(saved, plan, t)))
  const savedLimit = rulesOf(saved.settings).capacity
  const [limit, setLimit] = useState(() => Math.max(savedLimit, suggested?.dayLimit ?? 0))
  // a prévia já conta com o limite escolhido aqui, que só é salvo junto com o cronograma
  const data = useMemo(() => ({ ...saved, settings: { ...saved.settings, goalDayMin: limit || savedLimit } }), [saved, limit, savedLimit])
  const [cfg, setCfg] = useState<RouteConfig>(() => (plan.route && suggested ? { ...plan.route, until: suggested.cfg.until } : plan.route) ?? suggested?.cfg ?? defaultRoute(data, plan, hasRel ? 'expressa' : 'tradicional'))
  const minStart = holdOf(plan, t)?.until ?? t
  // ao refazer uma rota que ainda não começou, o início continua o mesmo
  const [start, setStart] = useState(() => [minStart, suggested?.start ?? '', plan.route?.start ?? ''].reduce((a, b) => (b > a ? b : a)))
  const upd = (p: Partial<RouteConfig>) => setCfg((c) => ({ ...c, ...p }))
  const custom = cfg.kind === 'personalizada'
  // a personalizada começa com o que estava na tela
  const choose = (kind: RouteKind) => kind !== cfg.kind && setCfg(kind === 'personalizada' ? { ...cfg, kind } : { ...defaultRoute(data, plan, kind), dayMin: cfg.dayMin, until: cfg.until })

  const practice = cfg.practice ?? []
  const valid = limit > 0 && start >= minStart && (!cfg.until || cfg.until >= start) && (!practice.length || cfg.practiceMin !== 0) && cfg.cut > 0 && cfg.topMin > 0 && cfg.lowMin > 0 && cfg.topIntervals.length > 0 && cfg.lowIntervals.length > 0
  const pv = useMemo(() => (valid ? routePreview(data, plan, cfg, start, t) : null), [data, plan, cfg, start, t, valid])
  const faster = useMemo(() => (valid ? routePreview(data, plan, cfg, start, t, 60) : null), [data, plan, cfg, start, t, valid])
  const old = replaceableGoals(data, plan.id).length
  const undo = canUndoRoute(data, plan)
  // metas de outros planos no mesmo período disputam o dia
  const rivals = useMemo(() => {
    const end = cfg.until ?? plan.examDate
    const n = new Map<ID, number>()
    if (end) for (const g of Object.values(data.goals)) if (!g.done && g.planId && g.planId !== plan.id && g.date >= start && g.date <= end && goalVisible(data, g)) n.set(g.planId, (n.get(g.planId) ?? 0) + 1)
    return [...n]
  }, [data, plan, cfg.until, start])
  const cutLows = cfg.topIntervals.filter((d) => !cfg.lowIntervals.includes(d))

  function apply() {
    if (limit !== savedLimit) st.updateSettings({ goalDayMin: limit })
    st.applyRoute(plan.id, cfg, start)
    notify(`Rota ${ROUTE_LABEL[cfg.kind]} criada: ${metas(pv!.count)}.`)
    onClose()
  }

  const num = (label: string, v: number, set: (n: number) => void, max = 600) => (
    <label className="field"><span>{label}</span><input className="in" inputMode="numeric" value={v || ''} onChange={(e) => set(Math.min(max, parseInt(e.target.value.replace(/\D/g, '')) || 0))} /></label>
  )
  const place = (id: ID) => (cfg.skip.includes(id) ? 'fora' : cfg.first.includes(id) ? '1' : '2')
  const setPlace = (id: ID, v: string) =>
    upd({ skip: v === 'fora' ? [...cfg.skip, id] : cfg.skip.filter((x) => x !== id), first: v === '1' ? [...new Set([...cfg.first, id])] : cfg.first.filter((x) => x !== id) })
  const togglePractice = (id: ID) => upd({ practice: practice.includes(id) ? practice.filter((x) => x !== id) : [...practice, id], practiceMin: cfg.practiceMin ?? 30, practiceIntervals: cfg.practiceIntervals ?? cfg.lowIntervals })
  const treat = (id: ID, v: TopicTreatment | null) => {
    const custom = { ...cfg.custom }
    if (v) custom[id] = v
    else delete custom[id]
    upd({ custom })
  }
  const pin = (id: ID, v: 'top' | 'low') => {
    const pins = { ...cfg.pins }
    if (pins[id] === v) delete pins[id]
    else pins[id] = v
    upd({ pins })
  }

  return (
    <Modal
      wide
      title={`Rota de estudo · ${plan.name}`}
      onClose={onClose}
      footer={
        <>
          {undo && <button className="btn ghost" style={{ marginRight: 'auto' }} onClick={() => { st.undoRoute(plan.id); notify('O cronograma anterior voltou.'); onClose() }}>Voltar ao cronograma anterior</button>}
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!pv?.count || pv.tooLong} onClick={apply}><Icon name="check" /> Criar cronograma</button>
        </>
      }
    >
      <FreedSaturday plan={plan} />
      <div className="routes" role="radiogroup" aria-label="Rota">
        {ROUTES.map((r) => (
          <button key={r.v} role="radio" aria-checked={cfg.kind === r.v} className={cfg.kind === r.v ? 'on' : ''} disabled={r.v === 'expressa' && !hasRel} onClick={() => choose(r.v)}>
            <b>{r.l}</b>
            <span>{r.v === 'expressa' && !hasRel ? 'Precisa da relevância dos tópicos, que este plano ainda não tem.' : r.help}</span>
          </button>
        ))}
      </div>

      {custom ? (
        <>
          <div className="grid g2">
            <label className="field"><span>Ordem dos tópicos</span>
              <Picker value={cfg.order} options={[...(hasRel ? [{ value: 'relevancia', label: 'Mais cobrados primeiro' }] : []), { value: 'edital', label: 'Ordem do edital' }]} onChange={(v) => v && upd({ order: v as RouteConfig['order'] })} placeholder="Ordem" search={false} />
            </label>
            {hasRel && num(`Prioritários somam (% ${relUnit(plan)})`, cfg.cut, (cut) => upd({ cut }), 100)}
          </div>
          <div className="grid g2">
            {num('Teoria dos prioritários (min)', cfg.topMin, (topMin) => upd({ topMin }))}
            <Intervals label="Revisões dos prioritários (dias)" value={cfg.topIntervals} onChange={(topIntervals) => upd({ topIntervals })} />
            {num('Teoria dos menos cobrados (min)', cfg.lowMin, (lowMin) => upd({ lowMin }))}
            <Intervals label="Revisões dos menos cobrados (dias)" value={cfg.lowIntervals} onChange={(lowIntervals) => upd({ lowIntervals })} />
          </div>
          {practice.length > 0 && (
            <div className="grid g2">
              {num('Questões das já dominadas (min)', cfg.practiceMin ?? 30, (practiceMin) => upd({ practiceMin }))}
              <Intervals label="Revisões das já dominadas (dias)" value={cfg.practiceIntervals ?? cfg.lowIntervals} onChange={(practiceIntervals) => upd({ practiceIntervals })} />
            </div>
          )}
          <details className="later">
            <summary className="small"><b>Disciplinas</b>: ciclo, só questões ou fora</summary>
            <div className="route-subj">
              {plan.subjects.map((ps) => (
                <div key={ps.subjectId} className="row between small">
                  <span><span className="dot" style={{ background: data.subjects[ps.subjectId]?.color }} /> {data.subjects[ps.subjectId]?.name}</span>
                  <span className="row">
                    <button className={'btn sm' + (practice.includes(ps.subjectId) ? ' primary' : '')} aria-pressed={practice.includes(ps.subjectId)} disabled={place(ps.subjectId) === 'fora'} onClick={() => togglePractice(ps.subjectId)}>Só questões</button>
                  <span className="tabs">
                    {[['1', '1º ciclo'], ['2', '2º ciclo'], ['fora', 'Fora']].map(([v, l]) => <button key={v} className={place(ps.subjectId) === v ? 'on' : ''} onClick={() => setPlace(ps.subjectId, v)}>{l}</button>)}
                  </span>
                  </span>
                </div>
              ))}
            </div>
          </details>
        </>
      ) : (
        <ul className="rhythm small">
          <li>{hasRel ? <>Prioritários (somam {cfg.cut}% {relUnit(plan)}): <b>{fmtMin(cfg.topMin)}</b> de teoria e revisões em {cfg.topIntervals.join(', ')} dias</> : <><b>{fmtMin(cfg.topMin)}</b> de teoria por tópico e revisões em {cfg.topIntervals.join(', ')} dias</>}</li>
          {hasRel && <li>Menos cobrados: <b>{fmtMin(cfg.lowMin)}</b> de teoria{cutLows.length ? `, sem ${cutLows.length === 1 ? 'a revisão' : 'as revisões'} de ${cutLows.join(' e ')} dias` : ''}</li>}
          {cfg.first.length < plan.subjects.length && <li>1º ciclo: {cfg.first.map((id) => data.subjects[id]?.name.replace(/^Direito /, '')).join(', ')}. As outras disciplinas vêm no 2º.</li>}
          <li>Um assunto que é base de outro vem antes dele, mesmo que caia pouco</li>
        </ul>
      )}

      <div className="grid g2">
        <label className="field"><span>Começar em</span><DateField min={minStart} value={start} onChange={(v) => v && setStart(v)} /></label>
        <label className="field"><span>Conteúdo novo até (opcional)</span><DateField min={start} value={cfg.until ?? ''} onChange={(v) => upd({ until: v || undefined })} /></label>
        <label className="field"><span>Minutos por dia só deste plano</span><input className="in" inputMode="numeric" placeholder="Todo o tempo livre" value={cfg.dayMin ?? ''} onChange={(e) => upd({ dayMin: Math.min(600, parseInt(e.target.value.replace(/\D/g, '')) || 0) || undefined })} /></label>
        {num('Limite do dia, somando todos os planos (min)', limit, setLimit, 960)}
      </div>

      {!pv ? <div className="small muted">Confira a data, os tempos e as revisões para ver a prévia.</div> : !pv.count ? <div className="small muted">Não sobrou nenhum tópico para agendar. Os concluídos ficam de fora.</div> : (
        <>
          <div className="route-kpis">
            <div><span className="label">Tópicos</span><b>{pv.count}</b><span className="xs muted">{hasRel ? `${pv.top} prioritários` : 'todos com o mesmo peso'}</span></div>
            {cfg.until && pv.covered != null && <div><span className="label">Cobertura</span><b>{pv.covered}%</b><span className="xs muted">{plan.nucleus ? 'do que está no núcleo' : 'do que mais cai'}, até {fmtDate(cfg.until)}</span></div>}
            {!cfg.until && pv.half != null && <div><span className="label">Na metade</span><b>{pv.half}%</b><span className="xs muted">do que mais cai já visto</span></div>}
            {!cfg.until && hasRel && pv.topLast && <div><span className="label">Prioritários até</span><b>{fmtDate(pv.topLast)}</b><span className="xs muted">de {pv.topLast.slice(0, 4)}</span></div>}
            {!cfg.until && pv.last && <div><span className="label">Tudo até</span><b>{fmtDate(pv.last)}</b><span className="xs muted">de {pv.last.slice(0, 4)}</span></div>}
            {cfg.until && <div><span className="label">Não coube</span><b>{pv.left.length}</b><span className="xs muted">{pv.left.length === 1 ? 'tópico' : 'tópicos'}, os menos prioritários</span></div>}
          </div>
          <div className="shared-note">
            <Icon name="calendar" size={16} />
            <span>
              {pv.tooLong ? <b>Não cabe: com {fmtMin(limit)} por dia, as revisões ocupam o tempo dos tópicos novos. Reduza as revisões ou aumente o limite do dia.</b> : <>As datas contam {fmtMin(cfg.dayMin ?? limit)} por dia, já com questões e revisões.{cfg.until && faster && faster.covered! > pv.covered! && <> Com 1h a mais por dia, a cobertura iria a {faster.covered}%.</>}{!cfg.until && faster?.last && !faster.tooLong && faster.last < pv.last! && <> Com 1h a mais por dia, {hasRel && faster.topLast ? <>os prioritários terminariam em {fmtDate(faster.topLast, true)} e tudo</> : 'terminaria'} em {fmtDate(faster.last, true)}.</>}</>}
              {plan.examDate && pv.last && pv.last > plan.examDate && <b> Isso passa da prova ({fmtDate(plan.examDate, true)}).</b>}
              {rivals.map(([id, n]) => <span key={id}> <b>{metas(n)} do plano {data.plans[id]?.name} {n === 1 ? 'cai' : 'caem'} no mesmo período.</b> As metas disputam o seu tempo. <button className="btn sm" onClick={() => { st.holdPlan(id, 'pausa'); notify(`${data.plans[id]?.name} pausado, sem data de volta. Para retomar, vá em Planos.`) }}>Pausar sem data de volta</button></span>)}
              {old > 0 && <> {metas(old)} {old === 1 ? 'pendente do cronograma atual sai' : 'pendentes do cronograma atual saem'}. O que você já cumpriu e as metas que você criou ficam.</>}
            </span>
          </div>
          <details className="later">
            <summary className="small"><b>Ver a ordem completa</b>{custom ? ', antecipar ou ajustar tempo e revisões de cada tópico' : ''}</summary>
            <Weeks days={pv.days} plan={plan} cfg={cfg} onPin={custom ? pin : undefined} onTreat={treat} />
            <Out left={pv.left} plan={plan} cfg={cfg} onPin={custom ? pin : undefined} onTreat={treat} />
          </details>
        </>
      )}
      <div className="xs muted">Nada muda no calendário até você tocar em “Criar cronograma”.</div>
    </Modal>
  )
}

type Treat = (id: ID, v: TopicTreatment | null) => void

/** Tempo, revisões e forma de estudo de um tópico só */
function TopicEditor({ id, subjectId, level, cfg, onTreat }: { id: ID; subjectId: ID; level: RouteStep['level']; cfg: RouteConfig; onTreat: Treat }) {
  const c = cfg.custom?.[id]
  const now = treatmentOf(cfg, id, subjectId, level)
  return (
    <div className="route-edit">
      <span className="tabs">
        {([['teoria', 'Teoria e questões'], ['questoes', 'Só questões'], ['fora', 'Fora']] as const).map(([v, l]) => <button key={v} className={now.mode === v ? 'on' : ''} onClick={() => onTreat(id, { must: c?.must, mode: v })}>{l}</button>)}
      </span>
      {now.mode !== 'fora' && (
        <div className="grid g2">
          <label className="field"><span>Minutos</span><input className="in" inputMode="numeric" value={now.minutes} onChange={(e) => onTreat(id, { ...c, minutes: Math.min(600, parseInt(e.target.value.replace(/\D/g, '')) || 0) || undefined })} /></label>
          <Intervals key={now.mode} label="Revisões (dias; vazio = nenhuma)" value={now.intervals} onChange={(intervals) => onTreat(id, { ...c, intervals })} />
        </div>
      )}
      {c && <button className="btn sm ghost" onClick={() => onTreat(id, null)}>Voltar ao padrão</button>}
    </div>
  )
}

/** O que ficou de fora: não coube até a data final ou foi tirado por ela */
function Out({ left, plan, cfg, onPin, onTreat }: { left: RouteStep[]; plan: Plan; cfg: RouteConfig; onPin?: (id: ID, v: 'top' | 'low') => void; onTreat: Treat }) {
  const data = useData()
  const removed = Object.entries(cfg.custom ?? {}).filter(([id, c]) => c.mode === 'fora' && data.topics[id] && plan.subjects.some((s) => s.topicIds.includes(id))).map(([id]) => id)
  if (!left.length && !removed.length) return null
  const row = (id: ID, action: React.ReactNode) => (
    <div key={id} className="route-row low">
      <span className="grow"><span className="dot" style={{ background: data.subjects[data.topics[id].subjectId]?.color }} /> {data.topics[id].title}<span className="xs muted"> · {data.subjects[data.topics[id].subjectId]?.name}</span></span>
      {action}
    </div>
  )
  return (
    <div className="route-weeks">
      <section>
        <div className="label">Fora deste cronograma</div>
        {removed.map((id) => row(id, onPin && <button className="btn sm ghost" onClick={() => onTreat(id, null)}>Incluir</button>))}
        {left.map((s) => row(s.topicId, onPin && <button className="btn sm ghost" onClick={() => onPin(s.topicId, 'top')}>Antecipar</button>))}
      </section>
    </div>
  )
}

function Weeks({ days, plan, cfg, onPin, onTreat }: { days: RouteDay[]; plan: Plan; cfg: RouteConfig; onPin?: (id: ID, v: 'top' | 'low') => void; onTreat: Treat }) {
  const data = useData()
  const [edit, setEdit] = useState<ID | null>(null)
  const hasRel = hasRelevance(plan)
  const weeks = new Map<string, RouteDay[]>()
  days.forEach((d) => weeks.set(startOfWeek(d.date), [...(weeks.get(startOfWeek(d.date)) ?? []), d]))
  return (
    <div className="route-weeks">
      {[...weeks].map(([w, ds]) => (
        <section key={w}>
          <div className="label">Semana de {fmtDate(w)} a {fmtDate(addDays(w, 6))}</div>
          {ds.flatMap((d) => d.steps.map((s, i) => (
            <Fragment key={s.topicId}>
            <div className={'route-row' + (s.level === 'low' ? ' low' : '')}>
              <span className="xs muted">{i === 0 ? `${weekday(d.date)} ${fmtDate(d.date)}` : ''}</span>
              <span className="grow">
                <span className="dot" style={{ background: data.subjects[s.subjectId]?.color }} /> {data.topics[s.topicId]?.title}
                <span className="xs muted"> · {data.subjects[s.subjectId]?.name}</span>
                {s.baseOf && <span className="xs muted"> · base de “{data.topics[s.baseOf]?.title}”</span>}
              </span>
              <span className="xs muted">{hasRel ? `${fmtRel(s.rel)} · ` : ''}{fmtMin(s.minutes)}{s.mode === 'questoes' ? ' de questões' : ''}</span>
              {onPin && (
                <span className="row" style={{ gap: 0 }}>
                  <button className={'btn icon ghost' + (cfg.custom?.[s.topicId] ? ' pinned' : '')} title="Ajustar tempo e revisões" aria-label="Ajustar tempo e revisões" aria-expanded={edit === s.topicId} onClick={() => setEdit(edit === s.topicId ? null : s.topicId)}><Icon name="edit" size={14} /></button>
                  <button className={'btn icon ghost' + (cfg.pins[s.topicId] === 'top' ? ' pinned' : '')} title="Antecipar" aria-label="Antecipar" aria-pressed={cfg.pins[s.topicId] === 'top'} onClick={() => onPin(s.topicId, 'top')}><Icon name="arrowUp" size={14} /></button>
                  <button className={'btn icon ghost' + (cfg.pins[s.topicId] === 'low' ? ' pinned' : '')} title="Deixar para o fim" aria-label="Deixar para o fim" aria-pressed={cfg.pins[s.topicId] === 'low'} onClick={() => onPin(s.topicId, 'low')}><Icon name="arrowDown" size={14} /></button>
                </span>
              )}
            </div>
            {onPin && edit === s.topicId && <TopicEditor id={s.topicId} subjectId={s.subjectId} level={s.level} cfg={cfg} onTreat={onTreat} />}
            </Fragment>
          )))}
        </section>
      ))}
    </div>
  )
}
