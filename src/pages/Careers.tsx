import { Fragment, useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useStore } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { ReminderForm } from '../components/Reminders'
import { RelChip } from '../components/ui'
import { CARGOS, COMPARE, CONTEST_LABEL, DATES, GROUPS, cargoPlan, coverage, enapPlan, examInCalendar, fmtPeriod, reminderDraft, reminderFor, type Cargo, type CargoKey, type CompareRow, type Contest, type KeyDate } from '../lib/cargos'
import { fmtRel, ownRelevance, paretoTiers, relUnit, subjectRelevance } from '../lib/relevance'
import { relDays, today, weekday } from '../lib/date'
import type { CalEvent, ID, Plan } from '../types'

type Tab = 'comparar' | 'conteudo' | 'datas'
const TABS: { v: Tab; l: string }[] = [
  { v: 'comparar', l: 'Cargos' },
  { v: 'conteudo', l: 'Conteúdo' },
  { v: 'datas', l: 'Datas' },
]
const AGU_KEYS = ['au', 'pf', 'pfn'] as const

export default function Careers() {
  const [tab, setTab] = useState<Tab>('comparar')
  return (
    <div className="stack">
      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        {TABS.map((t) => <button key={t.v} className={tab === t.v ? 'on' : ''} aria-pressed={tab === t.v} onClick={() => setTab(t.v)}>{t.l}</button>)}
      </div>
      {tab === 'comparar' ? <Overview onDates={() => setTab('datas')} /> : tab === 'conteudo' ? <Content /> : <Dates />}
    </div>
  )
}

function OpenEdital({ cargo }: { cargo: Cargo }) {
  const data = useData()
  const setUI = useStore((s) => s.setUI)
  const go = useUI((s) => s.go)
  if (!cargoPlan(data, cargo.key)) return null
  return (
    <button className="btn sm" onClick={() => { setUI({ activePlanId: cargo.planId }); go('edital') }}>
      <Icon name="list" size={14} /> Abrir edital
    </button>
  )
}

function Overview({ onDates }: { onDates: () => void }) {
  return (
    <>
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>O que decide entre os três da AGU</h2>
        <p className="cg-lead">
          Subsídio, honorários, vagas, carga horária e fases são iguais. O que muda é o trabalho e o peso das matérias.
        </p>
        <p className="cg-lead">
          Você pode fazer as três objetivas com a mesma taxa e só escolher o cargo de vez no período de <b>13 a 15/09/2027</b>, já sabendo suas notas.{' '}
          <button className="linkish" onClick={onDates}>Ver as datas</button>
        </p>
        <div className="cg-fits">
          {CARGOS.map((c) => (
            <section key={c.key}>
              <h3><span className="dot" style={{ background: c.color }} /> {c.name}</h3>
              <p>{c.fits}</p>
              <p className="muted">{c.weigh}</p>
              <OpenEdital cargo={c} />
            </section>
          ))}
        </div>
        <div className="xs muted mt">Estas descrições são uma sugestão, para ajudar na escolha; não vêm dos editais.</div>
      </div>
      {COMPARE.map((g) => (
        <div key={g.title} className="card flush">
          <table className="t cg-t">
            <caption>{g.title}</caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr">Item</span></th>
                {CARGOS.map((c) => <th key={c.key} scope="col"><span className="dot" style={{ background: c.color }} /> {c.name}</th>)}
              </tr>
            </thead>
            <tbody>{g.rows.map((r) => <Row key={r.label} r={r} />)}</tbody>
          </table>
        </div>
      ))}
      <div className="xs muted">Fonte: editais da AGU de 29/12/2026 e da DPU de 30/12/2026. O que veio de outro lugar está indicado na linha.</div>
    </>
  )
}

function Row({ r }: { r: CompareRow }) {
  return (
    <tr>
      <th scope="row">
        {r.label}
        {r.source && <span className="cg-src">{r.source}</span>}
      </th>
      {typeof r.agu === 'string'
        ? <td colSpan={3} data-l="AU, PF e PFN">{r.agu}</td>
        : AGU_KEYS.map((k) => <td key={k} data-l={k.toUpperCase()}>{(r.agu as Record<string, string>)[k]}</td>)}
      <td data-l="DPU" className="cg-ref">{r.dpu}</td>
    </tr>
  )
}

function Content() {
  const data = useData()
  const [by, setBy] = useState<CargoKey>('au')
  const [open, setOpen] = useState<Record<ID, boolean>>({})
  const cols = useMemo(
    () => CARGOS.map((c) => ({ c, plan: cargoPlan(data, c.key) })).filter((x): x is { c: Cargo; plan: Plan } => !!x.plan).map((x) => ({ ...x, tiers: paretoTiers(data, x.plan) })),
    [data]
  )
  const sortBy = cols.some((x) => x.c.key === by) ? by : cols[0]?.c.key
  const rows = useMemo(() => {
    const ids = Array.from(new Set(cols.flatMap((x) => x.plan.subjects.map((s) => s.subjectId)))).filter((id) => data.subjects[id] && !data.subjects[id].deleted)
    const list = ids.map((id) => ({
      id,
      name: data.subjects[id].name,
      vals: cols.map(({ c, plan }) => {
        const has = plan.subjects.some((s) => s.subjectId === id && s.topicIds.length > 0)
        return { key: c.key, has, v: has ? subjectRelevance(data, plan, id) : null, g: GROUPS[c.key][data.subjects[id].name] }
      }),
    }))
    const at = (r: (typeof list)[number]) => { const x = r.vals.find((v) => v.key === sortBy); return x?.has ? (x.v ?? 0) : -1 }
    return list.sort((a, b) => at(b) - at(a) || Math.max(...b.vals.map((v) => v.v ?? 0)) - Math.max(...a.vals.map((v) => v.v ?? 0)))
  }, [cols, data, sortBy])
  const max = Math.max(1, ...rows.flatMap((r) => r.vals.map((v) => v.v ?? 0)))

  if (!cols.length) return <div className="card"><div className="empty"><b>Os planos destes cargos não estão neste aparelho</b>Entre na sua conta em Ajustes para baixá-los.</div></div>

  const topicsOf = (sid: ID) => {
    const ids = Array.from(new Set(cols.flatMap((x) => x.plan.subjects.find((s) => s.subjectId === sid)?.topicIds ?? []))).filter((id) => data.topics[id] && !data.topics[id].deleted)
    const main = cols.find((x) => x.c.key === sortBy)!.plan
    const inPlan = (p: Plan, id: ID) => p.subjects.some((s) => s.topicIds.includes(id))
    return ids
      .map((id) => ({ id, title: data.topics[id].title, main: inPlan(main, id) ? (ownRelevance(main, id) ?? 0) : -1, cells: cols.map((x) => ({ key: x.c.key, in: inPlan(x.plan, id), v: ownRelevance(x.plan, id), t: x.tiers.get(id) ?? null, plan: x.plan })) }))
      .sort((a, b) => b.main - a.main)
  }

  return (
    <>
      <div className="card flush">
        <div className="cg-head">
          <div>
            <h2>Peso de cada matéria</h2>
            <div className="small muted">Parte das questões da objetiva. O algarismo é o grupo da matéria no edital. Toque numa matéria para ver os tópicos.</div>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <span className="small muted">Mais cobradas em</span>
            <div className="tabs">{cols.map(({ c }) => <button key={c.key} className={sortBy === c.key ? 'on' : ''} aria-pressed={sortBy === c.key} onClick={() => setBy(c.key)}>{c.short}</button>)}</div>
          </div>
        </div>
        <table className="t cg-m">
          <thead>
            <tr>
              <th scope="col">Matéria</th>
              {cols.map(({ c }) => <th key={c.key} scope="col" className="c" title={c.name}><span className="dot" style={{ background: c.color }} /> {c.short}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.id}>
                <tr>
                  <th scope="row">
                    <button aria-expanded={!!open[r.id]} onClick={() => setOpen({ ...open, [r.id]: !open[r.id] })}>
                      <Icon name={open[r.id] ? 'down' : 'right'} size={14} /> <span>{r.name}</span>
                    </button>
                  </th>
                  {r.vals.map((v) => (
                    <td key={v.key} className="c">
                      {v.has ? (
                        <span className="cg-heat" style={{ background: `color-mix(in srgb, var(--primary) ${Math.round((34 * (v.v ?? 0)) / max)}%, transparent)` }}>
                          <b>{v.v == null ? 'cai' : fmtRel(v.v)}</b>{v.g && <small>{v.g}</small>}
                        </span>
                      ) : <span className="muted" aria-label="Não está no edital">—</span>}
                    </td>
                  ))}
                </tr>
                {open[r.id] && topicsOf(r.id).map((t) => (
                  <tr key={t.id} className="cg-topic">
                    <th scope="row">{t.title}</th>
                    {t.cells.map((x) => <td key={x.key} className="c">{x.in ? <RelChip value={x.v} tier={x.t} source={x.plan.relevanceSource} unit={relUnit(x.plan)} /> : <span className="muted" aria-label="Não está no edital">—</span>}</td>)}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        <div className="cg-foot xs muted">
          <div>0% quer dizer que está no edital, mas não caiu nas provas analisadas. Matéria sem algarismo tem só alguns tópicos no edital, dentro de outras matérias.</div>
          {cols.map(({ c, plan }) => plan.relevanceSource && <div key={c.key}><b>{c.short}:</b> {plan.relevanceSource}</div>)}
        </div>
      </div>
      <Coverage cols={cols} />
      <div className="row wrap">{cols.map(({ c }) => <div key={c.key} className="row" style={{ gap: 6 }}><span className="small">{c.short}</span><OpenEdital cargo={c} /></div>)}</div>
    </>
  )
}

function Coverage({ cols }: { cols: { c: Cargo; plan: Plan }[] }) {
  const data = useData()
  const enap = enapPlan(data)
  const from = [...(enap ? [{ key: 'enap', label: 'ENAP', plan: enap }] : []), ...cols.filter((x) => x.c.key !== 'dpu').map((x) => ({ key: x.c.key as string, label: x.c.short, plan: x.plan }))]
  const to = cols.filter((x) => x.c.key !== 'dpu')
  if (to.length < 2) return null
  return (
    <div className="card">
      <h2>O que um plano adianta dos outros</h2>
      <div className="small muted">Se você estudar todos os tópicos do plano da esquerda, quanto do que cai em cada cargo já fica visto.</div>
      <table className="t cg-m mt">
        <thead><tr><th scope="col">Estudando para</th>{to.map(({ c }) => <th key={c.key} scope="col" className="c">{c.short}</th>)}</tr></thead>
        <tbody>
          {from.map((f) => (
            <tr key={f.key}>
              <th scope="row">{f.label}</th>
              {to.map(({ c, plan }) => {
                const v = f.key === c.key ? null : coverage(data, f.plan, plan)
                return <td key={c.key} className="c">{v == null ? <span className="muted">—</span> : <b>{v}%</b>}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="xs muted mt">Conta pelos tópicos do Lume e pela relevância de cada um. A profundidade cobrada pode mudar de um cargo para outro.</div>
    </div>
  )
}

function Dates() {
  const data = useData()
  const [which, setWhich] = useState<Contest | 'todos'>('todos')
  const [mainOnly, setMainOnly] = useState(true)
  const [form, setForm] = useState<{ d: KeyDate; event: CalEvent | null } | null>(null)
  const t = today()
  const list = DATES.filter((d) => (which === 'todos' || d.contest === which) && (!mainOnly || d.main)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return (
    <div className="card flush">
      <div className="cg-head">
        <div className="tabs">
          {(['todos', 'enap', 'agu', 'dpu'] as const).map((k) => <button key={k} className={which === k ? 'on' : ''} aria-pressed={which === k} onClick={() => setWhich(k)}>{k === 'todos' ? 'Todos' : CONTEST_LABEL[k]}</button>)}
        </div>
        <label className="check"><input type="checkbox" checked={mainOnly} onChange={(e) => setMainOnly(e.target.checked)} /> Só as principais</label>
      </div>
      <table className="t cg-d">
        <thead><tr><th scope="col">Data</th><th scope="col">Concurso</th><th scope="col">O que acontece</th><th scope="col"><span className="sr">Lembrete</span></th></tr></thead>
        <tbody>
          {list.map((d) => {
            const past = (d.end ?? d.date) < t
            const ev = reminderFor(data, d)
            return (
              <tr key={d.id} className={past ? 'past' : ''}>
                <td className="cg-when"><b>{fmtPeriod(d.date, d.end)}</b><span className="xs muted">{d.end ? '' : `${weekday(d.date)}, `}{past ? 'já passou' : d.date <= t ? 'em andamento' : relDays(d.date)}</span></td>
                <td className="cg-c"><span className="tag">{CONTEST_LABEL[d.contest]}</span></td>
                <td className="cg-w">{d.what}{d.note && <div className="small muted">{d.note}</div>}</td>
                <td className="cg-b">
                  {ev ? (
                    <button className="btn sm ghost cg-on" onClick={() => setForm({ d, event: ev })}><Icon name="check" size={14} /> Lembrete criado</button>
                  ) : examInCalendar(data, d) ? (
                    <span className="small muted">Já no calendário</span>
                  ) : !past ? (
                    <button className="btn sm" onClick={() => setForm({ d, event: null })}><Icon name="bell" size={14} /> Criar lembrete</button>
                  ) : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="cg-foot xs muted">
        <div>Datas previstas nos editais, que podem mudar. As discursivas, a oral e o programa de formação da AGU ainda não têm data.</div>
        <div>UFC: o edital ainda não saiu. As datas entram aqui quando ele for publicado.</div>
      </div>
      {form && <ReminderForm event={form.event ?? undefined} draft={form.event ? undefined : reminderDraft(form.d)} onClose={() => setForm(null)} />}
    </div>
  )
}
