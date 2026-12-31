import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { useData } from '../hooks'
import { useStore } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { ReminderForm } from '../components/Reminders'
import { Picker } from '../components/Picker'
import { RelChip } from '../components/ui'
import { CARGOS, COMPARE, CONTEST_LABEL, DATES, GROUPS, cargoOf, cargoPlan, coverage, datesOf, enapPlan, examInCalendar, fmtPeriod, reminderDraft, reminderFor, subjectWeights, topTopics, valueOf, type Cargo, type CargoKey, type CompareRow, type Contest, type KeyDate, type Weight } from '../lib/cargos'
import { fmtRel, hasRelevance, ownRelevance, paretoTiers, relUnit, subjectRelevance } from '../lib/relevance'
import { relDays, today, weekday } from '../lib/date'
import type { CalEvent, ID, Plan } from '../types'

type Tab = 'cargo' | 'comparar' | 'datas'
const TABS: { v: Tab; l: string }[] = [
  { v: 'cargo', l: 'Por cargo' },
  { v: 'comparar', l: 'Comparativo' },
  { v: 'datas', l: 'Datas' },
]
const isKey = (k: unknown): k is CargoKey => CARGOS.some((c) => c.key === k)
const SEL = 'lume-cargo'
const CMP = 'lume-cargos-comparar'

export default function Careers() {
  const [tab, setTab] = useState<Tab>('cargo')
  const [cur, setCurS] = useState<CargoKey>(() => { const k = localStorage.getItem(SEL); return isKey(k) ? k : 'au' })
  const [sel, setSelS] = useState<CargoKey[]>(() => { const l = (localStorage.getItem(CMP) ?? '').split(',').filter(isKey); return l.length > 1 ? l : ['au', 'pf', 'pfn'] })
  const setCur = (k: CargoKey) => (localStorage.setItem(SEL, k), setCurS(k))
  const setSel = (l: CargoKey[]) => (localStorage.setItem(CMP, l.join(',')), setSelS(l))
  const compare = (k: CargoKey) => {
    if (!sel.includes(k)) setSel([...sel, k])
    setTab('comparar')
    window.scrollTo(0, 0)
  }
  return (
    <div className="stack">
      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        {TABS.map((t) => <button key={t.v} className={tab === t.v ? 'on' : ''} aria-pressed={tab === t.v} onClick={() => setTab(t.v)}>{t.l}</button>)}
      </div>
      {tab === 'cargo' ? (
        <Detail cargo={cargoOf(cur)} onPick={setCur} onCompare={() => compare(cur)} />
      ) : tab === 'comparar' ? (
        <>
          <div className="cg-chips" role="group" aria-label="Cargos no comparativo">
            {CARGOS.map((c) => {
              const on = sel.includes(c.key)
              return (
                <button key={c.key} className={on ? 'on' : ''} aria-pressed={on} disabled={on && sel.length === 2} title={on && sel.length === 2 ? 'O comparativo precisa de pelo menos dois cargos' : undefined} onClick={() => setSel(on ? sel.filter((k) => k !== c.key) : [...sel, c.key])}>
                  <span className="dot" style={{ background: c.color }} /> {c.name} {on && <Icon name="check" size={14} />}
                </button>
              )
            })}
          </div>
          <Overview cargos={CARGOS.filter((c) => sel.includes(c.key))} onDates={() => setTab('datas')} />
        </>
      ) : <Dates />}
    </div>
  )
}

/** quantas matérias ganham fatia própria; o resto vira "Outras" */
const SLICES = 7
/** um só tom, do mais cobrado (escuro) ao menos cobrado (claro) */
const STEPS = [100, 90, 81, 73, 42, 32, 23]
const shade = (i: number) => (i >= SLICES ? 'var(--line)' : `color-mix(in srgb, var(--primary) ${STEPS[i]}%, var(--card))`)
const onShade = (i: number) => (i < 4 ? 'var(--on-primary)' : 'var(--ink)')

function Pie({ list, hi, setHi }: { list: Weight[]; hi: number | null; setHi: (i: number | null) => void }) {
  const total = list.reduce((a, x) => a + x.v, 0) || 1
  const top = list.slice(0, SLICES)
  const rest = list.slice(SLICES).reduce((a, x) => a + x.v, 0)
  const parts = [...top.map((x, i) => ({ name: x.name, v: x.v, i })), ...(rest > 0 ? [{ name: 'Outras matérias', v: rest, i: SLICES }] : [])]
  let at = 0
  const pt = (r: number, f: number) => `${150 + r * Math.sin(2 * Math.PI * f)} ${150 - r * Math.cos(2 * Math.PI * f)}`
  const cur = hi != null ? parts.find((p) => p.i === Math.min(hi, SLICES)) : undefined
  const sum = Math.round((100 * top.reduce((a, x) => a + x.v, 0)) / total)
  return (
    <svg className="cg-pie" viewBox="0 0 300 300" role="img" aria-label={`Matérias mais cobradas: ${parts.map((p) => `${p.name} ${fmtRel(p.v)}`).join(', ')}`} onMouseLeave={() => setHi(null)}>
      {parts.map((p) => {
        const a = at / total
        at += p.v
        const b = Math.min(at / total, a + 0.9999)
        const big = b - a > 0.5 ? 1 : 0
        const mid = (a + b) / 2
        const [x, y] = pt(112, mid).split(' ').map(Number)
        return (
          <g key={p.i} className={cur && cur.i !== p.i ? 'dim' : ''} onMouseEnter={() => setHi(p.i)} onClick={() => setHi(p.i)}>
            <path d={`M ${pt(146, a)} A 146 146 0 ${big} 1 ${pt(146, b)} L ${pt(78, b)} A 78 78 0 ${big} 0 ${pt(78, a)} Z`} fill={shade(p.i)} />
            {p.i < SLICES && b - a > 0.025 && <text x={x} y={y} fontSize={15} fontWeight={600} fill={onShade(p.i)}>{p.i + 1}</text>}
          </g>
        )
      })}
      <text x={150} y={138} fontSize={30} fontWeight={500} fill="var(--ink)">{cur ? fmtRel(cur.v) : `${sum}%`}</text>
      {(cur ? wrap(cur.name) : [`em ${top.length} matérias`]).map((l, i) => <text key={i} x={150} y={164 + i * 15} fontSize={12.5} fill="var(--muted)">{l}</text>)}
    </svg>
  )
}

function wrap(s: string): string[] {
  const out: string[] = ['']
  for (const w of s.split(' ')) {
    if ((out[out.length - 1] + ' ' + w).trim().length > 19) out.push(w)
    else out[out.length - 1] = (out[out.length - 1] + ' ' + w).trim()
  }
  return out.length > 3 ? [...out.slice(0, 2), out[2] + '…'] : out
}

function Weights({ cargo, plan }: { cargo: Cargo; plan: Plan }) {
  const data = useData()
  const [hi, setHi] = useState<number | null>(null)
  const [all, setAll] = useState(false)
  const list = useMemo(() => subjectWeights(data, plan), [data, plan])
  const topics = useMemo(() => topTopics(data, plan, 15), [data, plan])
  const tiers = useMemo(() => paretoTiers(data, plan), [data, plan])
  if (!hasRelevance(plan)) return null
  let acc = 0
  return (
    <>
      <div className="card flush">
        <div className="cg-head">
          <div>
            <h2>Matérias mais cobradas</h2>
            <div className="small muted">{plan.relevanceSource}</div>
          </div>
        </div>
        <div className="cg-weights">
          <Pie list={list} hi={hi} setHi={setHi} />
          <div>
            <table className="t">
              <thead><tr><th scope="col"><span className="sr">Posição</span></th><th scope="col">Matéria</th><th scope="col" className="num">Grupo</th><th scope="col" className="num">Peso</th><th scope="col" className="num">Somadas</th></tr></thead>
              <tbody onMouseLeave={() => setHi(null)}>
                {list.map((x, i) => {
                  acc += x.v
                  if (!all && i >= 10) return null
                  return (
                    <tr key={x.id} className={hi === i ? 'hi' : ''} onMouseEnter={() => setHi(i)}>
                      <td className="n"><span className="cg-n" style={{ background: shade(i), color: onShade(i) }}>{i + 1}</span></td>
                      <td>{x.name}</td>
                      <td className="num muted">{GROUPS[cargo.key][x.name] ?? ''}</td>
                      <td className="num"><b>{fmtRel(x.v)}</b></td>
                      <td className="num muted">{Math.min(100, Math.round(acc))}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {list.length > 10 && <button className="btn sm ghost" onClick={() => setAll(!all)}><Icon name={all ? 'up' : 'down'} size={14} /> {all ? 'Mostrar só as 10 primeiras' : `Mostrar as ${list.length} matérias`}</button>}
          </div>
        </div>
      </div>
      <div className="card flush">
        <div className="cg-head"><div><h2>Tópicos mais cobrados</h2><div className="small muted">Os 15 primeiros, de todas as matérias. O que você já concluiu aparece marcado.</div></div></div>
        <table className="t cg-top">
          <thead><tr><th scope="col">Tópico</th><th scope="col" className="hide-m">Matéria</th><th scope="col" className="num">Peso</th></tr></thead>
          <tbody>
            {topics.map((t) => (
              <tr key={t.id}>
                <td>{t.done && <span style={{ color: 'var(--ok)' }} aria-label="Concluído"><Icon name="check" size={14} /> </span>}{t.title}<div className="xs muted show-m">{t.subject}</div></td>
                <td className="hide-m muted">{t.subject}</td>
                <td className="num"><RelChip value={t.v} tier={tiers.get(t.id) ?? null} source={plan.relevanceSource} unit={relUnit(plan)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Detail({ cargo, onPick, onCompare }: { cargo: Cargo; onPick: (k: CargoKey) => void; onCompare: () => void }) {
  const data = useData()
  const plan = cargoPlan(data, cargo.key)
  return (
    <>
      <div className="cg-pick">
        <Picker ariaLabel="Cargo" value={cargo.key} options={CARGOS.map((c) => ({ value: c.key, label: c.name }))} onChange={(v) => isKey(v) && onPick(v)} placeholder="Escolha o cargo" className="in" />
        <OpenEdital cargo={cargo} />
        <button className="btn sm" onClick={onCompare}><Icon name="compare" size={14} /> Fazer comparativo</button>
      </div>
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Para pensar</h2>
        <p className="cg-lead">{cargo.fits}</p>
        <p className="cg-lead muted">{cargo.weigh}</p>
        <div className="xs muted">Esta leitura é uma sugestão, para ajudar na escolha; não vem do edital.</div>
      </div>
      {plan ? <Weights key={cargo.key} cargo={cargo} plan={plan} /> : <div className="card small muted">O plano deste cargo não está neste aparelho, então o peso das matérias não aparece.</div>}
      {COMPARE.map((g) => (
        <div key={g.title} className="card">
          <h2>{g.title}</h2>
          <dl className="cg-facts">
            {g.rows.map((r) => (
              <Fragment key={r.label}>
                <dt>{r.label}</dt>
                <dd>{valueOf(r, cargo.key)}{r.source && <span className="cg-src">{r.source}</span>}</dd>
              </Fragment>
            ))}
          </dl>
        </div>
      ))}
      <DateList title="Datas deste concurso" list={datesOf(cargo.key).filter((d) => d.main)} />
    </>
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

function Overview({ cargos, onDates }: { cargos: Cargo[]; onDates: () => void }) {
  const three = cargos.filter((c) => c.key !== 'dpu').length > 1
  return (
    <>
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Para pensar</h2>
        {three && <><p className="cg-lead">
          Entre os cargos da AGU, subsídio, honorários, vagas, carga horária e fases são iguais. O que muda é o trabalho e o peso das matérias.
        </p>
        <p className="cg-lead">
          Você pode fazer as objetivas de mais de um deles com a mesma taxa e só escolher o cargo de vez no período de <b>13 a 15/09/2027</b>, já sabendo suas notas.{' '}
          <button className="linkish" onClick={onDates}>Ver as datas</button>
        </p></>}
        <div className="cg-fits" style={{ gridTemplateColumns: `repeat(${Math.min(cargos.length, 4)}, minmax(0, 1fr))` }}>
          {cargos.map((c) => (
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
      <Content cargos={cargos} />
      {COMPARE.map((g) => (
        <div key={g.title} className="card flush">
          <table className="t cg-t">
            <caption>{g.title}</caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr">Item</span></th>
                {cargos.map((c) => <th key={c.key} scope="col"><span className="dot" style={{ background: c.color }} /> {c.name}</th>)}
              </tr>
            </thead>
            <tbody>{g.rows.map((r) => <Row key={r.label} r={r} cargos={cargos} />)}</tbody>
          </table>
        </div>
      ))}
      <div className="xs muted">Fonte: editais da AGU de 29/12/2026 e da DPU de 30/12/2026. O que veio de outro lugar está indicado na linha.</div>
    </>
  )
}

function Row({ r, cargos }: { r: CompareRow; cargos: Cargo[] }) {
  const agu = cargos.filter((c) => c.key !== 'dpu')
  return (
    <tr>
      <th scope="row">
        {r.label}
        {r.source && <span className="cg-src">{r.source}</span>}
      </th>
      {typeof r.agu === 'string' && agu.length > 0
        ? <td colSpan={agu.length} data-l={agu.map((c) => c.short).join(', ').replace(/, (\w+)$/, ' e $1')}>{r.agu}</td>
        : agu.map((c) => <td key={c.key} data-l={c.short}>{valueOf(r, c.key)}</td>)}
      {cargos.length > agu.length && <td data-l="DPU" className="cg-ref">{r.dpu}</td>}
    </tr>
  )
}

function Content({ cargos }: { cargos: Cargo[] }) {
  const data = useData()
  const [by, setBy] = useState<CargoKey>('au')
  const [open, setOpen] = useState<Record<ID, boolean>>({})
  const cols = useMemo(
    () => cargos.map((c) => ({ c, plan: cargoPlan(data, c.key) })).filter((x): x is { c: Cargo; plan: Plan } => !!x.plan).map((x) => ({ ...x, tiers: paretoTiers(data, x.plan) })),
    [data, cargos]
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
      <div className="xs muted mt">Conta pelos tópicos do Lume e pelo peso de cada um no cargo da coluna. O ENAP ainda não teve prova, então não há estatística dele: a linha dele usa só os tópicos do edital. A profundidade cobrada pode mudar de um cargo para outro.</div>
    </div>
  )
}

function Dates() {
  const [which, setWhich] = useState<Contest | 'todos'>('todos')
  const [mainOnly, setMainOnly] = useState(true)
  return (
    <DateList
      list={DATES.filter((d) => (which === 'todos' || d.contest === which) && (!mainOnly || d.main))}
      footer={<div>UFC: o edital ainda não saiu. As datas entram aqui quando ele for publicado.</div>}
      head={
        <>
          <div className="tabs">
            {(['todos', 'enap', 'agu', 'dpu'] as const).map((k) => <button key={k} className={which === k ? 'on' : ''} aria-pressed={which === k} onClick={() => setWhich(k)}>{k === 'todos' ? 'Todos' : CONTEST_LABEL[k]}</button>)}
          </div>
          <label className="check"><input type="checkbox" checked={mainOnly} onChange={(e) => setMainOnly(e.target.checked)} /> Só as principais</label>
        </>
      }
    />
  )
}

function DateList({ list: all, title, head, footer }: { list: KeyDate[]; title?: string; head?: ReactNode; footer?: ReactNode }) {
  const data = useData()
  const [form, setForm] = useState<{ d: KeyDate; event: CalEvent | null } | null>(null)
  const t = today()
  const list = [...all].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return (
    <div className="card flush">
      <div className="cg-head">{title ? <h2>{title}</h2> : head}</div>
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
        <div>Datas previstas nos editais, que podem mudar. As fases seguintes ainda não têm data.</div>
        {footer}
      </div>
      {form && <ReminderForm event={form.event ?? undefined} draft={form.event ? undefined : reminderDraft(form.d)} onClose={() => setForm(null)} />}
    </div>
  )
}
