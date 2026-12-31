import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useStore, PALETTE } from '../store'
import { useUI } from '../uiStore'
import { Modal } from './ui'
import { Icon } from './Icon'
import { DateField } from './DateField'
import { coverage } from '../lib/cargos'
import { addDays, fmtDate, fmtMin, today } from '../lib/date'
import { rulesOf } from '../lib/goals'
import { routePreview } from '../lib/route'
import { SCOPES, buildNucleus, eligible, listNames, nucleusName, nucleusRoute, shortName } from '../lib/nucleus'
import type { ID, NucleusScope, Plan } from '../types'

const count = (p: Pick<Plan, 'subjects'>) => new Set(p.subjects.flatMap((s) => s.topicIds)).size

/** Escolher os planos, o alcance e o período de um núcleo, vendo quanto ele cobre de cada prova. */
export function NucleusModal({ plan, onClose, onSaved }: { plan?: Plan; onClose: () => void; onSaved: (id: ID) => void }) {
  const data = useData()
  const savePlan = useStore((s) => s.savePlan)
  const notify = useUI((s) => s.notify)
  const t = today()
  const n = plan?.nucleus
  const options = useMemo(() => eligible(data), [data])
  // um plano de origem que perdeu a relevância continua na lista para poder ser desmarcado
  const list = [...options, ...(n?.from ?? []).filter((id) => !options.some((p) => p.id === id) && data.plans[id] && !data.plans[id].deleted).map((id) => data.plans[id])]
  const [picked, setPicked] = useState<ID[]>(() => (n?.from ?? []).filter((id) => data.plans[id] && !data.plans[id].deleted))
  const from = list.filter((p) => picked.includes(p.id)).map((p) => p.id)
  const sources = from.map((id) => data.plans[id])
  const [scope, setScope] = useState<NucleusScope>(n?.scope ?? 'cobrados')
  const [start, setStart] = useState(n?.start ?? t)
  // enquanto ela não escolher, o fim é a primeira prova dos planos marcados e o nome acompanha a escolha
  const [endPick, setEnd] = useState<string | null>(n?.end ?? null)
  const firstExam = sources.map((p) => p.examDate).filter((d): d is string => !!d && d > start).sort()[0]
  const end = endPick ?? firstExam ?? addDays(start, 180)
  const [namePick, setName] = useState<string | null>(plan?.name ?? null)
  const name = namePick ?? (sources.length ? nucleusName(sources, end) : '')

  const ready = sources.length > 1 && !!start && end > start
  const versions = useMemo(() => {
    if (!ready) return null
    return Object.fromEntries(SCOPES.map(({ v }) => [v, buildNucleus(data, { from, scope: v, start, end }, plan)!])) as Record<NucleusScope, NonNullable<ReturnType<typeof buildNucleus>>>
  }, [data, from.join(), start, end, ready, plan])
  const built = versions?.[scope]
  const draft = useMemo(() => (built ? ({ ...(plan ?? { id: 'novo', updatedAt: 0, org: '', role: '', color: '', createdAt: t }), name, ...built } as Plan) : null), [built, plan])
  const fit = useMemo(() => {
    const r = draft && nucleusRoute(data, draft, t)
    return r ? routePreview(data, draft, { ...r.cfg, dayMin: plan?.route?.dayMin }, r.start, t) : null
  }, [data, draft, t])
  // quanto de cada prova sobra quando se tira o que não coube no período
  const fitPlan = useMemo(() => {
    if (!draft || !fit?.left.length) return null
    const out = new Set(fit.left.map((s) => s.topicId))
    return { ...draft, subjects: draft.subjects.map((s) => ({ ...s, topicIds: s.topicIds.filter((id) => !out.has(id)) })) }
  }, [draft, fit])
  const limit = plan?.route?.dayMin ?? rulesOf(data.settings).capacity

  function save() {
    const used = new Set(Object.values(data.plans).filter((p) => !p.deleted && !p.archived).map((p) => p.color))
    const id = savePlan({ ...(plan ?? { org: '', role: '', color: PALETTE.find((c) => !used.has(c)) ?? PALETTE[0], createdAt: t }), ...built!, name: name.trim() })
    notify(plan ? 'Núcleo atualizado.' : 'Núcleo criado. Agora escolha a rota dele.')
    onSaved(id)
  }

  return (
    <Modal
      wide
      title={plan ? `Ajustar ${plan.name}` : 'Conciliar planos'}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!built || !name.trim()} onClick={save}><Icon name="check" /> {plan ? 'Salvar núcleo' : 'Criar núcleo'}</button>
        </>
      }
    >
      <div className="field"><span>Quais planos você quer estudar juntos?</span>
        <div className="cg-chips" role="group" aria-label="Planos do núcleo">
          {list.map((p) => {
            const on = picked.includes(p.id)
            return (
              <button key={p.id} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}>
                <span className="dot" style={{ background: p.color }} /> {p.name}{p.archived ? ' (encerrado)' : ''} {on && <Icon name="check" size={14} />}
              </button>
            )
          })}
        </div>
      </div>
      <div className="grid g2">
        <label className="field"><span>Começa em</span><DateField value={start} onChange={(v) => v && setStart(v)} /></label>
        <label className="field"><span>Termina em</span><DateField min={start} value={end} onChange={(v) => setEnd(v || null)} /></label>
      </div>
      {!endPick && firstExam && <div className="xs muted">O fim sugerido é a primeira prova dos planos marcados.</div>}

      {!ready || !versions ? (
        <div className="small muted">{sources.length < 2 ? 'Marque pelo menos dois planos. Aparecem aqui os que já têm a análise do que mais cai.' : 'A data final precisa ser depois do começo.'}</div>
      ) : (
        <>
          <div className="routes" role="radiogroup" aria-label="Tamanho do núcleo">
            {SCOPES.map((s) => (
              <button key={s.v} type="button" role="radio" aria-checked={scope === s.v} className={scope === s.v ? 'on' : ''} onClick={() => setScope(s.v)}>
                <b>{s.l} · {count(versions[s.v])} tópicos</b>
                <span>{s.help}</span>
              </button>
            ))}
          </div>
          <div className="route-kpis">
            {sources.map((p) => (
              <div key={p.id}><span className="label">{shortName(p)}</span><b>{coverage(data, draft!, p)}%</b><span className="xs muted">do que cai, com o núcleo todo</span></div>
            ))}
          </div>
          <div className="shared-note">
            <Icon name="calendar" size={16} />
            <span>
              {fit ? <>Com {fmtMin(limit)} por dia, já contando revisões e o que está marcado no calendário, {fit.left.length ? <><b>cabem {fit.count} dos {fit.count + fit.left.length} tópicos ainda não concluídos</b> até {fmtDate(nucleusRoute(data, draft!, t)!.cfg.until!, true)}, dos mais cobrados para os menos.{fitPlan && <> Assim, a cobertura real é de {listNames(sources.map((p) => `${coverage(data, fitPlan, p)}% em ${shortName(p)}`))}.</>}</> : <><b>cabe tudo</b>, com o último tópico novo em {fit.last ? fmtDate(fit.last, true) : 'dia nenhum: já está tudo concluído'}.</>}</> : 'Este período já terminou.'}
            </span>
          </div>
          <label className="field"><span>Nome</span><input className="in" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div className="xs muted">O núcleo acompanha os planos de origem: se a análise ou o edital de um deles mudar, ele se atualiza, e o que você ajustar à mão fica. Nada entra no calendário até você criar o cronograma na Rota.</div>
        </>
      )}
    </Modal>
  )
}
