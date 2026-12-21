import { useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { useStore, live } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { Bar, Modal, PctTag, QStat, RelChip, SubjectChip, Empty } from '../components/ui'
import { fmtRel, hasRelevance, relUnit, paretoSummary, paretoTiers, rowRelevance, rowTier, sortRowsByRelevance, subjectRelevance } from '../lib/relevance'
import { ImportEdital } from '../components/ImportEdital'
import { LinkTopic } from '../components/LinkTopic'
import { editalProgress, scopedLogs, totals, planSubjectOf } from '../lib/stats'
import { subjectTree, plansWithTopic, type TreeRow } from '../lib/tree'
import { planDrop, planMove, type MoveKind } from '../lib/move'
import { bestMatches } from '../lib/match'
import { fmtDate, fmtMin } from '../lib/date'
import type { Data, ID, Plan, StudyLog } from '../types'
import type { Scope } from '../lib/stats'
import { Picker } from '../components/Picker'

export default function Edital() {
  const { data, scope } = useScope()
  const setUI = useStore((s) => s.setUI)
  const plans = live(data.plans).filter((p) => !p.archived)
  if (!scope.plan) {
    return (
      <div className="card">
        <Empty title="Escolha um plano">
          <p>O edital verticalizado é de cada concurso. Escolha qual abrir:</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            {plans.map((p) => (
              <button key={p.id} className="btn" onClick={() => setUI({ activePlanId: p.id })}>
                <span className="dot" style={{ background: p.color }} /> {p.name}
              </button>
            ))}
            {!plans.length && <a href="#planos">Criar um plano</a>}
          </div>
        </Empty>
      </div>
    )
  }
  return <PlanEdital data={data} scope={scope} plan={scope.plan} />
}

type Filter = 'todos' | 'relevantes' | 'pendentes' | 'concluidos'
type SubjSort = 'edital' | 'relevancia' | 'nome' | 'avanco' | 'desempenho'
type SubjFilter = 'todas' | 'pendentes' | 'nao-iniciadas' | 'abaixo'
const SORT_LABEL: Record<SubjSort, string> = { edital: 'Ordem do edital', relevancia: 'Mais cobrados primeiro', nome: 'Nome', avanco: 'Menor avanço', desempenho: 'Pior desempenho' }
const SFILTER_LABEL: Record<SubjFilter, string> = { todas: 'Todas', pendentes: 'Com tópicos pendentes', 'nao-iniciadas': 'Não iniciadas', abaixo: 'Desempenho abaixo do mínimo' }
const pref = <T extends string>(k: string, d: T) => (localStorage.getItem(k) as T) || d

function PlanEdital({ data, scope, plan }: { data: Data; scope: Scope; plan: Plan }) {
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const [editing, setEditing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [addSubj, setAddSubj] = useState(false)
  const [linking, setLinking] = useState<ID | null>(null)
  const [open, setOpen] = useState<Record<ID, boolean>>({})
  const [filter, setFilter] = useState<Filter>('todos')
  const [sort, setSortS] = useState<SubjSort>(() => pref('lume-edital-ordem', 'edital'))
  const [sfilter, setSFilterS] = useState<SubjFilter>(() => pref('lume-edital-mostrar', 'todas'))
  const setSort = (v: SubjSort) => (localStorage.setItem('lume-edital-ordem', v), setSortS(v))
  const setSFilter = (v: SubjFilter) => (localStorage.setItem('lume-edital-mostrar', v), setSFilterS(v))
  const minScore = data.settings.minScore ?? 70
  const [adding, setAdding] = useState<{ subjectId: ID; parentId: ID | null } | null>(null)
  const [menu, setMenu] = useState<ID | null>(null)
  const [drag, setDrag] = useState<{ id: ID; subjectId: ID } | null>(null)
  const [over, setOver] = useState<{ id: ID; where: 'before' | 'after' | 'inside' } | null>(null)
  const notify = useUI((s) => s.notify)
  const move = (rows: TreeRow[], id: ID, kind: MoveKind) => {
    const m = planMove(rows, id, kind)
    if (m) st.moveTopic(m)
    setMenu(null)
  }
  const zone = (e: React.DragEvent<HTMLElement>): 'before' | 'after' | 'inside' => {
    const r = e.currentTarget.getBoundingClientRect()
    const y = (e.clientY - r.top) / r.height
    return y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'inside'
  }

  const logs = useMemo(() => scopedLogs(data, scope), [data, scope])
  const byTopic = useMemo(() => {
    const m = new Map<ID, StudyLog[]>()
    logs.forEach((l) => l.topicId && (m.get(l.topicId) ?? m.set(l.topicId, []).get(l.topicId)!).push(l))
    return m
  }, [logs])
  const prog = editalProgress(data, scope)
  const relOn = hasRelevance(plan)
  const tiers = useMemo(() => paretoTiers(data, plan), [data, plan])
  const pareto = useMemo(() => paretoSummary(data, plan), [data, plan])
  const subjInfo = useMemo(
    () =>
      plan.subjects
        .filter((ps) => data.subjects[ps.subjectId] && !data.subjects[ps.subjectId].deleted)
        .map((ps, idx) => {
          const tt = totals(logs.filter((l) => planSubjectOf(data, scope, l) === ps.subjectId))
          const pr = editalProgress(data, scope, ps.subjectId)
          return { ps, idx, name: data.subjects[ps.subjectId].name, tt, pr, rel: subjectRelevance(data, plan, ps.subjectId) }
        }),
    [plan, data, scope, logs]
  )
  const shownSubjects = subjInfo
    .filter((x) =>
      sfilter === 'pendentes' ? x.pr.done < x.pr.total : sfilter === 'nao-iniciadas' ? x.tt.minutes === 0 && x.tt.qTotal === 0 : sfilter === 'abaixo' ? x.tt.pct != null && x.tt.pct < minScore : true
    )
    .sort((a, b) =>
      sort === 'nome' ? a.name.localeCompare(b.name, 'pt-BR')
      : sort === 'avanco' ? a.pr.pct - b.pr.pct || a.idx - b.idx
      : sort === 'desempenho' ? (a.tt.pct ?? 101) - (b.tt.pct ?? 101) || a.idx - b.idx
      : sort === 'relevancia' ? (b.rel ?? -1) - (a.rel ?? -1) || a.idx - b.idx
      : a.idx - b.idx
    )
  const allOpen = shownSubjects.length > 0 && shownSubjects.every((x) => open[x.ps.subjectId])

  return (
    <div className="stack">
      <div className="card">
        <div className="row wrap between">
          <div>
            <div className="label">Progresso no edital · {plan.name}</div>
            <div className="mt" style={{ marginTop: 6 }}>
              <b>{prog.done}</b> de <b>{prog.total}</b> tópicos concluídos em {plan.subjects.length} disciplinas
            </div>
          </div>
          <b style={{ fontSize: '1.6rem' }}>{prog.pct}%</b>
        </div>
        <div className="mt"><Bar pct={prog.pct} kind="ok" /></div>
        {relOn && pareto.top > 0 && (
          <div className="mt pareto small">
            <Icon name="flame" size={16} />
            <span>
              <b>{pareto.top}</b> de {pareto.total} tópicos ({pareto.pct}%) concentram 80% {relUnit(plan)} das provas anteriores. Você já concluiu <b>{pareto.done}</b> deles.
            </span>
            {filter !== 'relevantes' && <button className="btn sm ghost" onClick={() => setFilter('relevantes')}>Ver só esses</button>}
          </div>
        )}
        {plan.relevanceSource && relOn && <div className="xs muted" style={{ marginTop: 4 }}>Fonte: {plan.relevanceSource}</div>}
      </div>

      <div className="row wrap" style={{ gap: 14, alignItems: 'flex-end' }}>
        <label className="ed-sel">
          <span className="label">Ordenar por</span>
          <Picker value={sort} options={(Object.keys(SORT_LABEL) as SubjSort[]).map((k) => ({ value: k, label: SORT_LABEL[k] }))} onChange={(v) => v && setSort(v as SubjSort)} placeholder="Ordem" search={false} />
        </label>
        <label className="ed-sel">
          <span className="label">Mostrar</span>
          <Picker value={sfilter} options={(Object.keys(SFILTER_LABEL) as SubjFilter[]).map((k) => ({ value: k, label: k === 'abaixo' ? `Desempenho abaixo de ${minScore}%` : SFILTER_LABEL[k] }))} onChange={(v) => v && setSFilter(v as SubjFilter)} placeholder="Mostrar" search={false} />
        </label>
        {sfilter === 'abaixo' && (
          <label className="ed-sel" style={{ width: 120 }}>
            <span className="label">Meu mínimo</span>
            <input className="in" type="number" min={1} max={100} value={minScore} onChange={(e) => st.updateSettings({ minScore: Math.max(1, Math.min(100, Number(e.target.value) || 70)) })} />
          </label>
        )}
        {sfilter !== 'todas' && <span className="small muted" style={{ paddingBottom: 10 }}>{shownSubjects.length} de {subjInfo.length} disciplinas</span>}
      </div>

      <div className="row wrap between">
        <div className="tabs">
          {(['todos', 'relevantes', 'pendentes', 'concluidos'] as Filter[]).filter((f) => f !== 'relevantes' || relOn).map((f) => (
            <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)} title={f === 'relevantes' ? `Só os tópicos que somam 80% ${relUnit(plan)} (princípio de Pareto)` : undefined}>
              {f === 'todos' ? 'Todos' : f === 'relevantes' ? <><Icon name="flame" size={13} /> Mais cobrados</> : f === 'pendentes' ? 'Pendentes' : 'Concluídos'}
            </button>
          ))}
        </div>
        <div className="row wrap">
          <button className="btn sm ghost" onClick={() => setOpen({ ...open, ...Object.fromEntries(shownSubjects.map((x) => [x.ps.subjectId, !allOpen])) })}>
            <Icon name={allOpen ? 'up' : 'down'} size={14} /> {allOpen ? 'Recolher todas' : 'Expandir todas'}
          </button>
          <a className="btn sm" href={`https://www.google.com/search?q=${encodeURIComponent(`edital ${plan.name} ${plan.role} conteúdo programático pdf`)}`} target="_blank" rel="noreferrer">
            <Icon name="search" size={14} /> Buscar edital
          </a>
          <button className="btn sm" onClick={() => setImporting(true)}><Icon name="import" size={14} /> Importar texto</button>
          <button className={'btn sm' + (editing ? ' primary' : '')} onClick={() => setEditing(!editing)}><Icon name="edit" size={14} /> {editing ? 'Concluir edição' : 'Editar edital'}</button>
        </div>
      </div>

      {!plan.subjects.length && (
        <div className="card">
          <Empty title="Edital vazio">
            <p>Importe o conteúdo programático colando o texto do edital, ou adicione as disciplinas e tópicos à mão.</p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <button className="btn primary" onClick={() => setImporting(true)}><Icon name="import" /> Importar texto do edital</button>
              <button className="btn" onClick={() => setAddSubj(true)}><Icon name="plus" /> Adicionar disciplina</button>
            </div>
          </Empty>
        </div>
      )}

      {shownSubjects.length === 0 && plan.subjects.length > 0 && (
        <div className="card"><Empty title="Nenhuma disciplina neste filtro"><button className="btn" onClick={() => setSFilter('todas')}>Mostrar todas</button></Empty></div>
      )}
      {shownSubjects.map(({ ps, tt, pr, rel }) => {
        const s = data.subjects[ps.subjectId]
        const tree = subjectTree(data, scope, ps.subjectId)
        const rows = relOn && sort === 'relevancia' ? sortRowsByRelevance(plan, tree) : tree
        const showRel = relOn || editing
        const isOpen = open[ps.subjectId] ?? false
        const collapsed = new Set<ID>()
        return (
          <div key={ps.subjectId} className={'subj' + (editing ? ' editing' : '') + (showRel ? ' has-rel' : '')}>
            <div className="subj-h" onClick={() => setOpen({ ...open, [ps.subjectId]: !isOpen })}>
              <SubjectChip name={s.name} color={s.color} />
              <b className="grow">{s.name}</b>
              {rel != null && rel > 0 && <span className="tag warn rel-s" title={`Parte ${relUnit(plan)} das provas anteriores que vem desta disciplina`}><Icon name="flame" size={11} /> {fmtRel(rel)}</span>}
              {tt.qTotal > 0 && <span className="small muted hide-m">{tt.qRight} / {tt.qTotal} questões</span>}
              <span onClick={(e) => e.stopPropagation()}>{tt.qTotal > 0 ? <QStat right={tt.qRight} total={tt.qTotal} compact /> : <PctTag pct={null} />}</span>
              <div className="hide-m" style={{ width: 110 }}><Bar pct={pr.pct} color={s.color} /></div>
              <b style={{ width: 42, textAlign: 'right' }}>{pr.pct}%</b>
              {editing && (
                <button className="btn icon ghost" title="Remover disciplina do plano" onClick={(e) => {
                  e.stopPropagation()
                  if (confirm(`Remover ${s.name} deste plano? Os tópicos e o histórico continuam no catálogo.`)) st.savePlan({ ...plan, subjects: plan.subjects.filter((x) => x.subjectId !== ps.subjectId) })
                }}><Icon name="trash" size={16} /></button>
              )}
              <Icon name={isOpen ? 'up' : 'down'} />
            </div>
            {isOpen && (
              <>
                <div className="trow head">
                  <span />
                  <span>Tópico</span>
                  {showRel && <span className="num" title={`% ${relUnit(plan)} das provas anteriores`}>Relevância</span>}
                  <span className="num">Questões</span>
                  <span className="num hide-m">Último</span>
                  <span className="num hide-m">Tempo</span>
                  <span />
                </div>
                {rows.map((r) => {
                  const t = r.topic
                  if (t.parentId && collapsed.has(t.parentId)) {
                    collapsed.add(t.id)
                    return null
                  }
                  // tempo e questões somam os subtópicos; "concluído" é só deste tópico
                  const childRows = rows.filter((x) => x.num.startsWith(r.num + '.'))
                  const childIds = childRows.map((x) => x.topic.id)
                  const isDone = !!t.done
                  const ids = [t.id, ...childRows.map((x) => x.topic.id)]
                  const tl = ids.flatMap((id) => byTopic.get(id) ?? [])
                  const tot = totals(tl)
                  const last = tl.reduce<string | null>((a, l) => (!a || l.date > a ? l.date : a), null)
                  const shared = plansWithTopic(data, t.id)
                  if (filter === 'relevantes' && (rowTier(tiers, rows, r) ?? 0) < 2) return null
                  if (filter === 'pendentes' && isDone) return null
                  if (filter === 'concluidos' && !isDone && !childIds.some((id) => data.topics[id]?.done)) return null
                  return (
                    <div
                      key={t.id}
                      className={'trow' + (isDone ? ' done' : '') + (drag?.id === t.id ? ' dragging' : '') + (over?.id === t.id ? ' drop-' + over.where : '')}
                      draggable={editing}
                      onDragStart={(e) => { if (!editing) return; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); setDrag({ id: t.id, subjectId: ps.subjectId }) }}
                      onDragEnd={() => { setDrag(null); setOver(null) }}
                      onDragOver={(e) => {
                        if (!drag || drag.subjectId !== ps.subjectId || drag.id === t.id) return
                        const where = zone(e)
                        if (!planDrop(rows, drag.id, t.id, where)) return
                        e.preventDefault()
                        if (over?.id !== t.id || over.where !== where) setOver({ id: t.id, where })
                      }}
                      onDragLeave={() => over?.id === t.id && setOver(null)}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (drag) {
                          const m = planDrop(rows, drag.id, t.id, zone(e))
                          if (m) st.moveTopic(m)
                          else notify('Não dá para colocar um tópico dentro dele mesmo.')
                        }
                        setDrag(null)
                        setOver(null)
                      }}
                    >
                      <input type="checkbox" checked={isDone} onChange={() => st.toggleTopicDone(t.id)} style={{ width: 17, height: 17, accentColor: 'var(--ok)' }} aria-label="Concluído" />
                      <div className="tt" style={{ paddingLeft: r.depth * 18 }}>
                        {editing && <span className="grip hide-m" title="Arraste para mover: no meio de outro tópico para virar subtópico dele, na borda de cima/baixo para ficar antes/depois"><Icon name="grip" size={14} /></span>}
                        <span className="n">{r.num}</span>
                        <span className="x" title={t.title}>{t.title}</span>
                        {shared.length > 1 && (
                          <span className="tag warn" title={`Também em: ${shared.filter((n) => n !== plan.name).join(', ')}`}><Icon name="link" size={11} /> {shared.length}</span>
                        )}
                      </div>
                      {showRel && (
                        <span className="num">
                          {editing ? (
                            <input
                              className="in rel-in"
                              type="number"
                              min={0}
                              max={100}
                              step={0.1}
                              placeholder="%"
                              title={`% ${relUnit(plan)} das provas anteriores que vem deste tópico`}
                              defaultValue={plan.relevance?.[t.id] ?? ''}
                              onBlur={(e) => {
                                const raw = e.target.value.replace(',', '.').trim()
                                const cur = plan.relevance?.[t.id]
                                const relevance = { ...(plan.relevance ?? {}) }
                                if (raw === '') {
                                  if (cur == null) return
                                  delete relevance[t.id]
                                } else {
                                  const v = Math.max(0, Math.min(100, Number(raw)))
                                  if (!Number.isFinite(v) || v === cur) return
                                  relevance[t.id] = v
                                }
                                st.savePlan({ ...plan, relevance })
                              }}
                            />
                          ) : (
                            <RelChip value={rowRelevance(plan, rows, r)} tier={rowTier(tiers, rows, r)} source={plan.relevanceSource} unit={relUnit(plan)} />
                          )}
                        </span>
                      )}
                      <span className="num"><QStat right={tot.qRight} total={tot.qTotal} /></span>
                      <span className="num hide-m muted">{last ? fmtDate(last) : '—'}</span>
                      <span className="num hide-m">{tot.minutes ? fmtMin(tot.minutes) : <span className="muted">—</span>}</span>
                      <div className="acts">
                        {editing ? (
                          <>
                            <button className="btn icon ghost hide-m" title="Transformar em subtópico (do tópico de cima)" disabled={!planMove(rows, t.id, 'indent')} onClick={() => move(rows, t.id, 'indent')}><Icon name="indent" size={15} /></button>
                            <button className="btn icon ghost hide-m" title="Promover a tópico" disabled={!planMove(rows, t.id, 'outdent')} onClick={() => move(rows, t.id, 'outdent')}><Icon name="outdent" size={15} /></button>
                            <button className="btn icon ghost" title="Mais ações" aria-label="Mais ações" onClick={() => setMenu(menu === t.id ? null : t.id)}><Icon name="dots" size={16} /></button>
                            {menu === t.id && (
                              <>
                                <div style={{ position: 'fixed', inset: 0, zIndex: 34 }} onClick={() => setMenu(null)} />
                                <div className="rowmenu">
                                  <button disabled={!planMove(rows, t.id, 'indent')} onClick={() => move(rows, t.id, 'indent')}><Icon name="indent" size={15} /> Transformar em subtópico</button>
                                  <button disabled={!planMove(rows, t.id, 'outdent')} onClick={() => move(rows, t.id, 'outdent')}><Icon name="outdent" size={15} /> Promover a tópico</button>
                                  <hr />
                                  <button disabled={!planMove(rows, t.id, 'up')} onClick={() => move(rows, t.id, 'up')}><Icon name="arrowUp" size={15} /> Mover para cima</button>
                                  <button disabled={!planMove(rows, t.id, 'down')} onClick={() => move(rows, t.id, 'down')}><Icon name="arrowDown" size={15} /> Mover para baixo</button>
                                  <hr />
                                  <button onClick={() => { setMenu(null); setAdding({ subjectId: ps.subjectId, parentId: t.id }) }}><Icon name="plus" size={15} /> Adicionar subtópico</button>
                                  <button onClick={() => { setMenu(null); const v = prompt('Nome do tópico', t.title); if (v?.trim()) st.set('topics', { ...t, title: v.trim() }) }}><Icon name="edit" size={15} /> Renomear</button>
                                  <button className="danger" onClick={() => { setMenu(null); st.removeTopicFromPlan(plan.id, t.id) }}><Icon name="x" size={15} /> Remover deste plano</button>
                                </div>
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <button className="btn icon ghost hide-m" title="Vincular a tópico equivalente de outro edital" onClick={() => setLinking(t.id)}><Icon name="link" size={15} /></button>
                            <button className="btn icon ghost" title="Registrar estudo" onClick={() => openStudy({ subjectId: ps.subjectId, topicId: t.id })}><Icon name="play" size={15} /></button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
                {!rows.length && <div className="trow"><span /><span className="muted small">Nenhum tópico. {editing ? '' : 'Clique em "Editar edital" para adicionar.'}</span></div>}
                {editing && (
                  <div style={{ padding: '8px 16px', borderTop: '1px solid var(--line)' }}>
                    <button className="btn sm ghost" onClick={() => setAdding({ subjectId: ps.subjectId, parentId: null })}><Icon name="plus" size={14} /> Adicionar tópico</button>
                  </div>
                )}
              </>
            )}
          </div>
        )
      })}

      {editing && plan.subjects.length > 0 && (
        <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setAddSubj(true)}><Icon name="plus" /> Adicionar disciplina</button>
      )}

      {importing && <ImportEdital plan={plan} onClose={() => setImporting(false)} />}
      {addSubj && <AddSubject plan={plan} onClose={() => setAddSubj(false)} />}
      {linking && <LinkTopic topicId={linking} onClose={() => setLinking(null)} />}
      {adding && <AddTopic plan={plan} subjectId={adding.subjectId} parentId={adding.parentId} onClose={() => setAdding(null)} onAdded={(sid) => setOpen({ ...open, [sid]: true })} />}
    </div>
  )
}

function AddSubject({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const st = useStore()
  const { data } = useScope()
  const available = live(data.subjects).filter((s) => !plan.subjects.some((p) => p.subjectId === s.id))
  const [mode, setMode] = useState<'new' | 'existing'>(available.length ? 'existing' : 'new')
  const [name, setName] = useState('')
  const [sel, setSel] = useState(available[0]?.id ?? '')
  const [withTopics, setWithTopics] = useState(true)

  function save() {
    if (mode === 'new') {
      const id = st.addSubject(name)
      st.savePlan({ ...plan, subjects: [...plan.subjects, { subjectId: id, topicIds: [], weight: 0, knowledge: 3 }] })
    } else if (sel) {
      const topicIds = withTopics ? live(data.topics).filter((t) => t.subjectId === sel).map((t) => t.id) : []
      st.savePlan({ ...plan, subjects: [...plan.subjects, { subjectId: sel, topicIds, weight: 0, knowledge: 3 }] })
    }
    onClose()
  }
  return (
    <Modal title="Adicionar disciplina" onClose={onClose} footer={<button className="btn primary" disabled={mode === 'new' ? !name.trim() : !sel} onClick={save}>Adicionar</button>}>
      {available.length > 0 && (
        <div className="tabs">
          <button className={mode === 'existing' ? 'on' : ''} onClick={() => setMode('existing')}>Do catálogo</button>
          <button className={mode === 'new' ? 'on' : ''} onClick={() => setMode('new')}>Nova</button>
        </div>
      )}
      {mode === 'existing' ? (
        <>
          <Picker value={sel || null} options={available.map((s) => ({ value: s.id, label: `${s.name} (${live(data.topics).filter((t) => t.subjectId === s.id).length} tópicos)` }))} onChange={(v) => setSel(v ?? '')} placeholder="Escolha a disciplina" searchPlaceholder="Buscar disciplina" />
          <label className="check"><input type="checkbox" checked={withTopics} onChange={(e) => setWithTopics(e.target.checked)} /> Incluir todos os tópicos dessa disciplina (depois você remove os que não caem)</label>
          <div className="small muted">Usar a disciplina do catálogo faz o estudo dela contar também neste plano.</div>
        </>
      ) : (
        <input className="in" autoFocus placeholder="Nome da disciplina" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && save()} />
      )}
    </Modal>
  )
}

function AddTopic({ plan, subjectId, parentId, onClose, onAdded }: { plan: Plan; subjectId: ID; parentId: ID | null; onClose: () => void; onAdded: (sid: ID) => void }) {
  const st = useStore()
  const { data } = useScope()
  const [title, setTitle] = useState('')
  const inPlan = new Set(plan.subjects.flatMap((s) => s.topicIds))
  const sugg = title.trim().length > 3 ? bestMatches(title, live(data.topics).filter((t) => !inPlan.has(t.id)), (t) => t.title, 0.5, 4) : []
  const parent = parentId ? data.topics[parentId] : null

  function create() {
    const sid = parent?.subjectId ?? subjectId
    const id = st.addTopic(sid, parentId, title)
    st.addTopicToPlan(plan.id, subjectId, id)
    onAdded(subjectId)
    setTitle('')
  }
  function useExisting(id: ID) {
    st.addTopicToPlan(plan.id, subjectId, id)
    // inclui também os subtópicos do existente
    live(data.topics).filter((t) => t.parentId === id).forEach((t) => st.addTopicToPlan(plan.id, subjectId, t.id))
    onAdded(subjectId)
    onClose()
  }
  return (
    <Modal title={parent ? `Subtópico de “${parent.title.slice(0, 40)}”` : `Novo tópico em ${data.subjects[subjectId]?.name}`} onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Fechar</button><button className="btn primary" disabled={!title.trim()} onClick={create}>Adicionar</button></>}>
      <input className="in" autoFocus placeholder="Nome do tópico" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && title.trim() && create()} />
      {sugg.length > 0 && (
        <div>
          <div className="label">Já existe em outro plano? Use o mesmo tópico:</div>
          {sugg.map((m) => (
            <div key={m.item.id} className="list-item">
              <div className="grow small">
                <b>{m.item.title}</b>
                <div className="xs muted">{data.subjects[m.item.subjectId]?.name} · {plansWithTopic(data, m.item.id).join(', ') || 'catálogo'}</div>
              </div>
              <button className="btn sm" onClick={() => useExisting(m.item.id)}><Icon name="link" size={14} /> Usar este</button>
            </div>
          ))}
        </div>
      )}
      <div className="xs muted">Dica: Enter adiciona e mantém a janela aberta para o próximo tópico.</div>
    </Modal>
  )
}
