import { useMemo, useState } from 'react'
import { useData, useScope } from '../hooks'
import { useStore, live, uid } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Modal } from '../components/ui'
import { Picker } from '../components/Picker'
import { DateField } from '../components/DateField'
import { BlockForm, DayStrip, KindChip, NowBlock, useDayDone, useKinds, useNow } from '../components/DayBlocks'
import { goalsInScope } from '../components/Goals'
import { effectiveReviews, reviewsInScope } from '../lib/stats'
import { planDay } from '../lib/routine'
import { addDays, diffDays, fmtDate, fmtMin, longWeekday, parseISO, startOfWeek, weekday, WEEKDAYS } from '../lib/date'
import { hm } from '../lib/agenda'
import { minutesOf } from '../lib/reminders'
import { assignWeekday, dayOf, dayTip, endOf, extrasByKind, freezePast, logsOn, NORMAL, PRESETS, suggestedStart, switchTemplate, templatesOf, totalsByKind } from '../lib/dayRoutine'
import type { DayBlock, DayTemplate, RoutineDay } from '../types'

type Tab = 'dia' | 'semana' | 'modelos'

export default function DayRoutine() {
  const [tab, setTab] = useState<Tab>('dia')
  const now = useNow()
  const [date, setDate] = useState(now.date)
  return (
    <div className="stack">
      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        {(['dia', 'semana', 'modelos'] as Tab[]).map((v) => <button key={v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{v === 'dia' ? 'Dia' : v === 'semana' ? 'Semana' : 'Modelos'}</button>)}
      </div>
      {tab === 'dia' && <DayTab date={date} setDate={setDate} now={now} />}
      {tab === 'semana' && <WeekTab t={now.date} openDay={(d) => { setDate(d); setTab('dia') }} />}
      {tab === 'modelos' && <TemplatesTab t={now.date} />}
    </div>
  )
}

const TotalsTip = ({ name, blocks }: { name: string; blocks: DayBlock[] }) => {
  const tip = dayTip(name, blocks, useKinds())
  return <button type="button" className="rt-info" data-tip={tip} aria-label={`Totais: ${tip.replace(/\n/g, ', ')}`}><Icon name="info" size={18} /></button>
}

/** Modelo novo, copiado de um existente. */
function NewTemplate({ tpls, base, onCreate, onClose }: { tpls: DayTemplate[]; base: string; onCreate: (from: DayTemplate, name: string) => void; onClose: () => void }) {
  const kinds = useKinds()
  const [id, setId] = useState(base)
  const [name, setName] = useState('')
  const from = tpls.find((x) => x.id === id) ?? tpls[0]
  const create = () => name.trim() && onCreate(from, name.trim())
  return (
    <Modal title="Novo modelo" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!name.trim()} onClick={create}>Criar e editar</button></>}>
      <label className="field"><span>Nome</span><input className="in" autoFocus placeholder="Ex.: Semana de prova" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} /></label>
      <div className="field"><span>Começar a partir de</span><Picker ariaLabel="Modelo de partida" value={from.id} placeholder="Modelo" search={false} options={tpls.map((x) => ({ value: x.id, label: x.name }))} onChange={(v) => v && setId(v)} /></div>
      <DayStrip blocks={from.blocks} />
      <div className="small muted">{dayTip('', from.blocks, kinds).trim().replace(/\n/g, ' · ')}</div>
    </Modal>
  )
}

/** Convite da primeira vez: escolher quando a rotina começa. */
function StartCard({ t }: { t: string }) {
  const updateSettings = useStore((s) => s.updateSettings)
  const first = suggestedStart(t)
  const [d, setD] = useState(first)
  return (
    <div className="card rt-start">
      <div className="grow">
        <h3>Quando a rotina começa?</h3>
        <p className="small muted">{first !== t ? `Até lá os dias ficam como descanso, com série, rede e leitura no plano.` : 'Os dias seguem o modelo de cada dia da semana, e você ajusta o que precisar.'}</p>
      </div>
      <div style={{ width: 170 }}><DateField value={d} min={t} onChange={setD} ariaLabel="Começo da rotina" /></div>
      <button className="btn primary" disabled={!d} onClick={() => updateSettings({ dayStart: d })}>Começar {d === t ? 'hoje' : d ? `em ${fmtDate(d)}` : ''}</button>
    </div>
  )
}

function DayTab({ date, setDate, now }: { date: string; setDate: (d: string) => void; now: { date: string; min: number } }) {
  const { data, scope } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const [form, setForm] = useState<{ block: DayBlock; isNew?: boolean } | null>(null)
  /** como o dia estava antes da última mudança; null = seguia o modelo */
  const [undo, setUndo] = useState<{ date: string; prev: RoutineDay | null } | null>(null)
  const t = now.date
  const isToday = date === t
  const view = useMemo(() => dayOf(data, date), [data, date])
  const { blocks, templateId } = view
  const tpls = templatesOf(data)
  const { logs, done } = useDayDone(date, blocks)
  const kinds = useKinds()
  const totals = totalsByKind(blocks, logs, kinds)
  const extras = extrasByKind(blocks, kinds)
  const events = live(data.events).filter((e) => e.date === date && e.time)
  const studyPlan = totals.find((x) => x.kind === 'estudo')?.planned ?? 0
  const go = useUI((s) => s.go)

  // o mesmo cálculo do cartão "Hoje" do Início, para dizer se os blocos comportam as metas
  const ask = useMemo(() => {
    if (!isToday) return 0
    const reviews = effectiveReviews(reviewsInScope(data, scope), t).filter((r) => r.status === 'pendente' && r.dueDate <= t)
    const d = planDay(data, t, { goals: goalsInScope(data, scope).filter((g) => g.date === t), reviews, logs: live(data.logs), plan: scope.plan })
    return d.used + d.planned
  }, [data, scope, t, isToday])

  const save = (next: DayBlock[], tpl = templateId) => {
    const cur = data.routineDays[date]
    setUndo({ date, prev: cur && !cur.deleted ? cur : null })
    st.set('routineDays', { id: date, updatedAt: 0, templateId: tpl, blocks: next })
  }
  const toggle = (b: DayBlock) => save(blocks.map((x) => (x.id === b.id ? { ...x, done: x.done == null ? x.min : undefined } : x)))
  const restore = () => {
    if (undo?.prev) st.set('routineDays', undo.prev)
    else st.remove('routineDays', date)
    setUndo(null)
  }
  const add = (start: number, min: number) => setForm({ isNew: true, block: { id: uid(), kind: 'pessoal', title: '', start, min } })
  const rel = diffDays(date, t)

  return (
    <>
      {!data.settings.dayStart && <StartCard t={t} />}
      {isToday && (
        <div className="card">
          <NowBlock blocks={blocks} min={now.min} />
        </div>
      )}
      <div className="grid g-main">
        <div className="card">
          <div className="rt-bar">
            <button className="btn icon" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior"><Icon name="left" /></button>
            <div className="rt-date"><b>{rel === 0 ? 'Hoje' : rel === 1 ? 'Amanhã' : rel === -1 ? 'Ontem' : longWeekday(date)}</b><span className="small muted">{weekday(date)}, {fmtDate(date, true)}</span></div>
            <button className="btn icon" onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia"><Icon name="right" /></button>
            {!isToday && <button className="btn sm ghost" onClick={() => setDate(t)}>Hoje</button>}
            <div className="rt-model">
              <TotalsTip name={tpls.find((x) => x.id === templateId)?.name ?? 'Dia'} blocks={blocks} />
              <Picker ariaLabel="Modelo do dia" value={templateId} placeholder="Modelo do dia" search={false} options={tpls.map((x) => ({ value: x.id, label: x.name }))}
                onChange={(v) => { const tpl = tpls.find((x) => x.id === v); if (tpl && v !== templateId) save(switchTemplate(blocks, tpl), tpl.id) }} />
            </div>
          </div>
          {undo?.date === date && (
            <div className="row small rt-undo"><span className="grow">Dia atualizado. O modelo continua igual.</span><button className="btn sm ghost" onClick={restore}>Desfazer</button></div>
          )}
          <ol className="rt-day">
            {blocks.map((b, i) => {
              const prevEnd = i ? endOf(blocks[i - 1]) : b.start
              const d = done.get(b.id)
              const tracked = !!kinds.of(b.kind).tracked
              const pct = tracked && d ? Math.min(100, (100 * d) / b.min) : 0
              const current = isToday && b.start <= now.min && now.min < endOf(b)
              const past = date < t || (isToday && endOf(b) <= now.min)
              return [
                b.start > prevEnd && (
                  <li key={'g' + b.id} className="gap">
                    <time>{hm(prevEnd)}</time>
                    <button onClick={() => add(prevEnd, b.start - prevEnd)}>Tempo livre, {fmtMin(b.start - prevEnd)} <Icon name="plus" size={14} /></button>
                  </li>
                ),
                <li key={b.id} className={(tracked || b.kind === 'fora' || data.activities[b.kind] ? 'main' : 'quiet') + (current ? ' now' : '') + (past ? ' past' : '') + (d === 0 && b.done === 0 ? ' skip' : '')}>
                  <time>{hm(b.start)}</time>
                  <div className="rt-block" style={{ minHeight: b.kind === 'sono' ? 46 : Math.max(46, Math.min(130, b.min * 0.62)), ['--k' as string]: kinds.of(b.kind).color }}>
                    {pct > 0 && <i className="fill" style={{ width: `${pct}%` }} />}
                    {current && <i className="line" style={{ top: `${(100 * (now.min - b.start)) / b.min}%` }} />}
                    <button className="rt-open" onClick={() => setForm({ block: b })} aria-label={`Ajustar ${b.title}`}>
                      <KindChip kind={b.kind} size={tracked ? 34 : 26} />
                      <span>
                        <b>{b.title}</b>
                        <span className="small muted">
                          {b.kind === 'sono' ? `${fmtMin(b.min)}, até ${hm(endOf(b))}` : fmtMin(b.min)}
                          {tracked && d != null && (d === 0 ? ' · não rolou' : d >= b.min ? ` · feito${d > b.min ? ` (${fmtMin(d)})` : ''}` : ` · feito ${fmtMin(d)}`)}
                        </span>
                        {events.filter((e) => minutesOf(e.time!) >= b.start && minutesOf(e.time!) < endOf(b)).map((e) => <span key={e.id} className="small rt-ev"><Icon name="bell" size={13} /> {e.time} {e.title}</span>)}
                      </span>
                    </button>
                    {tracked && date <= t && (b.kind === 'estudo' ? (
                      pct >= 100 ? <span className="rt-check on" role="img" aria-label="Feito"><Icon name="check" size={17} /></span>
                        : <button className="btn sm" onClick={() => openStudy({ date, minutes: Math.max(5, b.min - (d ?? 0)) })}>Registrar</button>
                    ) : (
                      <button className={'rt-check' + (pct > 0 ? ' on' : '')} aria-pressed={pct > 0} aria-label={`${b.title} feito`} onClick={() => toggle(b)}><Icon name="check" size={17} /></button>
                    ))}
                  </div>
                </li>,
              ]
            })}
          </ol>
          <div className="row wrap" style={{ marginTop: 10 }}>
            <button className="btn sm" onClick={() => add(isToday ? now.min - (now.min % 15) : 14 * 60, 60)}><Icon name="plus" size={14} /> Bloco</button>
            <button className="btn sm" onClick={() => setForm({ isNew: true, block: { id: uid(), kind: 'fora', title: '', start: isToday ? now.min - (now.min % 15) : 8 * 60, min: 120 } })}><Icon name="car" size={15} /> Imprevisto</button>
            {view.saved && <button className="btn sm ghost" onClick={() => { const tpl = tpls.find((x) => x.id === templateId) ?? tpls[0]; save(tpl.blocks.map((b) => ({ ...b, done: blocks.find((x) => x.kind === b.kind && x.id.replace(/^(k-)+/, '') === b.id)?.done })), tpl.id) }}>Voltar aos horários do modelo</button>}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-h"><span className="label">Planejado e feito</span></div>
            <DayStrip blocks={blocks} done={done} nowMin={isToday ? now.min : undefined} />
            <div className="rt-totals">
              {totals.map((x) => (
                <div key={x.kind}>
                  <KindChip kind={x.kind} size={26} />
                  <div className="grow">
                    <div className="row between small"><span>{kinds.of(x.kind).l}</span><span><b>{fmtMin(x.done)}</b> <span className="muted">{x.planned ? `de ${fmtMin(x.planned)}` : 'fora do plano'}</span></span></div>
                    <Bar pct={x.planned ? (100 * x.done) / x.planned : 100} color={kinds.of(x.kind).color} />
                  </div>
                </div>
              ))}
              {extras.map((x) => (
                <div key={x.kind}>
                  <KindChip kind={x.kind} size={26} />
                  <div className="row between small grow"><span>{kinds.of(x.kind).l}</span><b>{fmtMin(x.min)}</b></div>
                </div>
              ))}
            </div>
            {isToday && ask > 0 && (
              <div className="shared-note mt">
                <span>{ask <= studyPlan
                  ? <>As metas e revisões de hoje pedem <b>{fmtMin(ask)}</b> e cabem nos blocos de estudo.</>
                  : <>As metas e revisões de hoje pedem <b>{fmtMin(ask)}</b>, <b>{fmtMin(ask - studyPlan)}</b> a mais que os blocos de estudo. <button className="btn sm" style={{ marginTop: 8 }} onClick={() => go('calendario')}>Remarcar no calendário</button></>}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      {form && (
        <BlockForm block={form.block} isNew={form.isNew} blocks={blocks} mark={date <= t && !form.isNew} nowMin={isToday ? now.min : undefined} studied={done.get(form.block.id)}
          onClose={() => setForm(null)} onSave={(next) => { save(next); setForm(null) }} />
      )}
    </>
  )
}

function WeekTab({ t, openDay }: { t: string; openDay: (d: string) => void }) {
  const data = useData()
  const kinds = useKinds()
  const [wk, setWk] = useState(startOfWeek(t))
  const start = data.settings.dayStart
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = addDays(wk, i)
    const v = dayOf(data, d)
    const off = v.before || !start
    return { d, name: templatesOf(data).find((x) => x.id === v.templateId)?.name ?? '', totals: off && !v.saved ? [] : totalsByKind(v.blocks, logsOn(data, d), kinds), extras: off && !v.saved ? [] : extrasByKind(v.blocks, kinds), out: v.blocks.filter((b) => b.kind === 'fora') }
  }), [data, wk, start, kinds])
  const used = [...new Set(days.flatMap((x) => x.totals.map((y) => y.kind)))]
  const order = (k: string) => { const i = kinds.list.findIndex((x) => x.v === k); return i < 0 ? 999 : i }
  const extraRows = [...new Set(days.flatMap((x) => x.extras.map((y) => y.kind)))].map((kind) => ({ kind, cells: days.map((x) => ({ d: x.d, min: x.extras.find((y) => y.kind === kind)?.min ?? 0, names: kind === 'fora' ? x.out.map((b) => b.title).join(', ') : kinds.of(kind).l })) }))
  const rows = used.sort((a, b) => order(a) - order(b)).map((kind) => {
    const cells = days.map(({ d, totals }) => ({ d, x: totals.find((y) => y.kind === kind) }))
    const sum = (f: 'planned' | 'done') => cells.reduce((a, c) => a + (c.x?.[f] ?? 0), 0)
    return { kind, cells, planned: sum('planned'), done: sum('done') }
  }).filter((r) => r.planned || r.done)
  return (
    <div className="card">
      <div className="rt-bar">
        <button className="btn icon" onClick={() => setWk(addDays(wk, -7))} aria-label="Semana anterior"><Icon name="left" /></button>
        <div className="rt-date"><b>{wk === startOfWeek(t) ? 'Esta semana' : 'Semana'}</b><span className="small muted">{fmtDate(wk)} a {fmtDate(addDays(wk, 6), true)}</span></div>
        <button className="btn icon" onClick={() => setWk(addDays(wk, 7))} aria-label="Próxima semana"><Icon name="right" /></button>
      </div>
      {rows.length + extraRows.length ? (
        <div className="rt-week">
          <span />
          {days.map(({ d, name }) => <button key={d} className={'rt-wd' + (d === t ? ' today' : '')} title={name} onClick={() => openDay(d)}><span className="xs muted">{weekday(d)}</span><b>{parseISO(d).getDate()}</b></button>)}
          <span className="xs muted rt-sum">Feito na semana</span>
          {rows.map((r) => [
            <div key={r.kind} className="rt-wk-l"><KindChip kind={r.kind} size={26} /><span>{kinds.of(r.kind).l}</span></div>,
            ...r.cells.map(({ d, x }) => {
              const pct = !x ? 0 : x.planned ? Math.min(100, (100 * x.done) / x.planned) : 100
              return (
                <button key={r.kind + d} className={'rt-cell' + (!x ? ' none' : d > t ? ' fut' : '')} onClick={() => openDay(d)} aria-label={`${kinds.of(r.kind).l}, ${fmtDate(d)}: ${x ? `${fmtMin(x.done)} de ${fmtMin(x.planned)}` : 'sem bloco'}`}
                  title={`${longWeekday(d)}, ${fmtDate(d)}\n${kinds.of(r.kind).l}: ${x ? `${fmtMin(x.done)} de ${fmtMin(x.planned)}` : 'sem bloco'}`}>
                  {x && <i style={{ height: `${pct}%`, background: kinds.of(r.kind).color }} />}
                  {pct >= 100 && <Icon name="check" size={16} />}
                </button>
              )
            }),
            <div key={r.kind + 's'} className="rt-sum small"><b>{fmtMin(r.done)}</b> <span className="muted">de {fmtMin(r.planned)}</span></div>,
          ])}
          {extraRows.map((r) => [
            <div key={r.kind} className="rt-wk-l"><KindChip kind={r.kind} size={26} /><span>{kinds.of(r.kind).l}</span></div>,
            ...r.cells.map(({ d, min, names }) => min ? (
              <button key={r.kind + d} className="rt-cell" onClick={() => openDay(d)} title={`${longWeekday(d)}, ${fmtDate(d)}\n${names}: ${fmtMin(min)}`} style={{ background: kinds.of(r.kind).color }}><span className="xs">{fmtMin(min)}</span></button>
            ) : <span key={r.kind + d} />),
            <div key={r.kind + 's'} className="rt-sum small"><b>{fmtMin(r.cells.reduce((a, c) => a + c.min, 0))}</b></div>,
          ])}
        </div>
      ) : (
        <div className="empty"><b>Nada nesta semana</b>{start ? `Sua rotina começa em ${fmtDate(start, true)}.` : 'Escolha na aba Dia quando a rotina começa.'}</div>
      )}
      <p className="small muted" style={{ margin: '14px 0 0' }}>A cor sobe até o topo quando o tempo planejado foi cumprido. Um dia falho não desfaz o hábito; o que conta é voltar no dia seguinte, no mesmo horário.</p>
    </div>
  )
}

function TemplatesTab({ t }: { t: string }) {
  const data = useData()
  const st = useStore()
  const kinds = useKinds()
  const tpls = templatesOf(data)
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState<{ tpl: DayTemplate; block: DayBlock; isNew?: boolean } | null>(null)

  /** guarda os dias passados como eram e só então muda o modelo */
  const change = (list: DayTemplate[]) => {
    freezePast(data, t).forEach((d) => st.set('routineDays', { ...d, updatedAt: 0 }))
    list.forEach((x) => st.set('dayTemplates', x))
  }
  const [newFrom, setNewFrom] = useState<string | null>(null)
  const create = (from: DayTemplate, name: string) => {
    const id = uid()
    change([{ id, updatedAt: 0, name, weekdays: [], blocks: from.blocks }])
    setNewFrom(null)
    setOpen(id)
    requestAnimationFrame(() => document.getElementById('tpl-' + id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }
  const removeTpl = (x: DayTemplate) => {
    const normal = tpls.find((y) => y.id === NORMAL)!
    change([{ ...normal, weekdays: [...normal.weekdays, ...x.weekdays].sort() }, { ...x, deleted: true }])
  }

  return (
    <>
      <div className="card row wrap between">
        <span className="small">Os modelos valem para os dias que você ainda não ajustou. Dias passados não mudam.</span>
        <button className="btn primary sm" onClick={() => setNewFrom(NORMAL)}><Icon name="plus" size={14} /> Novo modelo</button>
        <label className="row small">Rotina a partir de <span style={{ width: 160 }}><DateField value={data.settings.dayStart ?? ''} onChange={(d) => d && st.updateSettings({ dayStart: d })} ariaLabel="Começo da rotina" /></span></label>
      </div>
      <div className="rt-tpls">
        {tpls.map((x) => {
          const preset = PRESETS.find((p) => p.id === x.id)
          return (
            <div key={x.id} id={'tpl-' + x.id} className={'card' + (open === x.id ? ' open' : '')}>
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  {open === x.id ? <input key={x.id} className="in" defaultValue={x.name} aria-label="Nome do modelo" onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== x.name && change([{ ...x, name: e.target.value.trim() }])} /> : <h3>{x.name} <TotalsTip name={x.name} blocks={x.blocks} /></h3>}
                  {x.hint && <div className="small muted">{x.hint}</div>}
                </div>
                <button className="btn sm" onClick={() => setOpen(open === x.id ? null : x.id)}>{open === x.id ? 'Pronto' : 'Editar'}</button>
              </div>
              <div style={{ margin: '12px 0 10px' }}><DayStrip blocks={x.blocks} /></div>
              <div className="rt-sums small">{totalsByKind(x.blocks, [], kinds).map((k) => <span key={k.kind}><i style={{ background: kinds.of(k.kind).color }} />{kinds.of(k.kind).l} <b>{fmtMin(k.planned)}</b></span>)}</div>
              <div className="rt-dows" role="group" aria-label={`Dias da semana de ${x.name}`}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} className={x.weekdays.includes(d) ? 'on' : ''} aria-pressed={x.weekdays.includes(d)} title={x.weekdays.includes(d) ? 'Para trocar, toque neste dia em outro modelo' : undefined} onClick={() => !x.weekdays.includes(d) && change(assignWeekday(tpls, x.id, d))}>{WEEKDAYS[d]}</button>)}
              </div>
              {open === x.id && (
                <div className="mt">
                  {x.blocks.map((b) => (
                    <button key={b.id} className="rt-line" onClick={() => setForm({ tpl: x, block: b })}>
                      <time>{hm(b.start)}</time><KindChip kind={b.kind} size={24} /><span className="grow">{b.title}</span><span className="small muted">{fmtMin(b.min)}</span><Icon name="edit" size={14} />
                    </button>
                  ))}
                  <div className="row wrap" style={{ marginTop: 10 }}>
                    <button className="btn sm" onClick={() => setForm({ tpl: x, isNew: true, block: { id: uid(), kind: 'pessoal', title: '', start: 14 * 60, min: 60 } })}><Icon name="plus" size={14} /> Bloco</button>
                    <button className="btn sm ghost" onClick={() => setNewFrom(x.id)}><Icon name="copy" size={14} /> Duplicar</button>
                    {preset ? x !== preset && <button className="btn sm ghost" onClick={() => change([{ ...preset, weekdays: x.weekdays }])}>Horários originais</button> : <button className="btn sm ghost danger" onClick={() => removeTpl(x)}><Icon name="trash" size={14} /> Excluir</button>}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {newFrom && <NewTemplate tpls={tpls} base={newFrom} onCreate={create} onClose={() => setNewFrom(null)} />}
      {form && <BlockForm block={form.block} isNew={form.isNew} blocks={form.tpl.blocks} onClose={() => setForm(null)} onSave={(blocks) => { change([{ ...form.tpl, blocks }]); setForm(null) }} />}
    </>
  )
}
