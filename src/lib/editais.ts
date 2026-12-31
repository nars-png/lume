// Ajuste dos planos aos editais de 29 e 30/12/2026: o ENAP e a DPU ganham o que faltava e o
// AGU Unificado dá lugar a três planos (Advogado da União, Procurador Federal e Fazenda Nacional).
// Arquivo puro: devolve só o que muda. Os ids são fixos, então aplicar em dois aparelhos não duplica nada.
import type { CalEvent, Data, ID, Plan, PlanSubject, Subject, Topic } from '../types'
import { AGU_ORIGINAL, AGU_PLANS, AGU_UNIFICADO, DPU, DPU_REMOVE, ENAP, ENAP_REMOVE, LEMBRETE_ENAP, NEW_SUBJECTS, NEW_TOPICS, PFN_ESTIMATIVA, PFN_PESOS_ESTIMADOS, POLITICAS_ANTIGO, type EditalPlan } from './editaisData'
import { isPending } from './goals'
import { TEC_RELEVANCE } from './relevanceData'

export const EDITAIS_FIX = 'editais-agu-enap-2026-12'

const ENAP_SITE = 'cebraspe.org.br/concursos/agu_26_enap'
const AGU_SITE = 'cebraspe.org.br/concursos/agu_26'
const EVENTS: (Pick<CalEvent, 'id' | 'date' | 'title' | 'note'> & { planId: ID })[] = [
  { id: 'edital-enap-inicio', date: '2027-01-06', title: 'ENAP: abre a inscrição (e o pedido de isenção, até 12/01)', note: `R$ 96, em ${ENAP_SITE}. Vai até 28/01.`, planId: ENAP.id },
  { id: 'edital-enap-fim', date: '2027-01-28', title: 'ENAP: último dia de inscrição', note: `Em ${ENAP_SITE}.`, planId: ENAP.id },
  { id: 'edital-enap-taxa', date: '2027-02-01', title: 'ENAP: último dia para pagar a taxa', note: 'R$ 96.', planId: ENAP.id },
  { id: 'edital-agu-inicio', date: '2027-05-11', title: 'AGU: abre a inscrição (e o pedido de isenção, até 17/05)', note: `Taxa única de R$ 375, em ${AGU_SITE}. Exige o ENAP. Vai até 03/06.`, planId: AGU_PLANS[0].id },
  { id: 'edital-agu-fim', date: '2027-06-03', title: 'AGU: último dia de inscrição', note: `Em ${AGU_SITE}. A taxa pode ser paga até 07/06.`, planId: AGU_PLANS[0].id },
]

export interface EditaisChange {
  subjects: Subject[]
  topics: Topic[]
  plans: Plan[]
  events: CalEvent[]
}

/** junta as matérias do edital às do plano: mantém ordem, peso e domínio que ela já tinha */
function mergeSubjects(current: PlanSubject[], edital: PlanSubject[], drop: Set<ID>): PlanSubject[] {
  const out = current.map((ps) => {
    const add = edital.find((e) => e.subjectId === ps.subjectId)?.topicIds ?? []
    return { ...ps, topicIds: Array.from(new Set([...ps.topicIds.filter((id) => !drop.has(id)), ...add])) }
  })
  return [...out, ...edital.filter((e) => !current.some((ps) => ps.subjectId === e.subjectId))]
}

export function editaisFix(data: Data): EditaisChange | null {
  const enap = data.plans[ENAP.id]
  const agu = data.plans[AGU_UNIFICADO]
  const dpu = data.plans[DPU.id]
  const hasEnap = !!enap && !enap.deleted
  const hasDpu = !!dpu && !dpu.deleted
  const hasAgu = !!agu && !agu.deleted
  if (!hasEnap && !hasDpu && !hasAgu) return null
  const out: EditaisChange = { subjects: [], topics: [], plans: [], events: [] }

  // tópicos do catálogo que ela apagou não voltam; os que faltam são criados no fim da disciplina
  const dead = (id: ID) => !!data.topics[id]?.deleted
  const known = (id: ID) => (!!data.topics[id] && !data.topics[id].deleted) || NEW_TOPICS.some((t) => t.id === id && !dead(id))
  const clean = (list: PlanSubject[]) => list.map((ps) => ({ ...ps, topicIds: ps.topicIds.filter(known) })).filter((ps) => ps.topicIds.length)

  for (const s of NEW_SUBJECTS) if (!data.subjects[s.id]) out.subjects.push({ ...s, updatedAt: 0 })
  const next = new Map<ID, number>()
  for (const t of NEW_TOPICS) {
    if (data.topics[t.id]) continue
    const order = next.get(t.subjectId) ?? Math.max(-1, ...Object.values(data.topics).filter((x) => !x.deleted && x.subjectId === t.subjectId && !x.parentId).map((x) => x.order)) + 1
    next.set(t.subjectId, order + 1)
    out.topics.push({ id: t.id, updatedAt: 0, subjectId: t.subjectId, parentId: null, title: t.title, order })
  }

  // o que ela já estudou fica no plano, mesmo fora do edital
  const studied = new Set(Object.values(data.logs).filter((l) => !l.deleted).map((l) => l.topicId))
  const adjust = (plan: Plan, edital: EditalPlan, remove: ID[], examDate: string): Plan => {
    const drop = new Set(remove.filter((id) => !studied.has(id) && !data.topics[id]?.done))
    const subjects = mergeSubjects(plan.subjects, clean(edital.subjects), drop).filter((ps) => ps.topicIds.length)
    return { ...plan, examDate: plan.examDate ?? examDate, subjects, ...relevanceOf(plan, edital, remove) }
  }
  // encerrado, e não apagado: dá para reabrir em Planos. Se ela já montou metas nele, continua aberto.
  const close = (plan: Plan): Plan =>
    plan.archived || Object.values(data.goals).some((g) => g.planId === plan.id && isPending(g)) ? plan : { ...plan, archived: true, endedAt: '2026-12-31', hold: undefined }
  // ela não vai fazer a DPU (31/12/2026): o conteúdo fica só para referência
  if (hasDpu) out.plans.push(close(adjust(dpu, DPU, DPU_REMOVE, '2027-03-14')))
  if (hasEnap) {
    out.plans.push(adjust(enap, ENAP, ENAP_REMOVE, '2027-03-21'))
    const old = data.events[LEMBRETE_ENAP]
    if (old && !old.deleted && !old.done) out.events.push({ ...old, done: true })
  }

  if (hasAgu) {
    const original = new Set(AGU_ORIGINAL)
    const extra = agu.subjects.map((ps) => ({ ...ps, topicIds: ps.topicIds.filter((id) => !original.has(id) && !dead(id)) })).filter((ps) => ps.topicIds.length)
    for (const { subjects, relevance, source, ...p } of AGU_PLANS) {
      if (data.plans[p.id]) continue
      const mine = clean(subjects).map((ps) => ({ ...ps, knowledge: agu.subjects.find((o) => o.subjectId === ps.subjectId)?.knowledge ?? ps.knowledge }))
      out.plans.push({ ...p, updatedAt: 0, org: 'AGU', createdAt: '2026-12-30', subjects: mergeSubjects(mine, extra, new Set()), relevance, relevanceSource: source })
    }
    const closed = close(agu)
    if (closed !== agu) out.plans.push(closed)
  }

  for (const e of EVENTS) if (!data.events[e.id] && (e.planId === ENAP.id ? hasEnap : hasAgu)) out.events.push({ ...e, updatedAt: 0, kind: 'lembrete' })
  // o tópico antigo de políticas públicas não fica solto: sai do catálogo se nenhum plano, estudo ou meta usa
  const old = data.topics[POLITICAS_ANTIGO]
  const plans = { ...data.plans, ...Object.fromEntries(out.plans.map((p) => [p.id, p])) }
  const used =
    Object.values(plans).some((p) => !p.deleted && p.subjects.some((ps) => ps.topicIds.includes(POLITICAS_ANTIGO))) ||
    [data.logs, data.goals, data.reviews].some((c) => Object.values(c).some((x) => !x.deleted && x.topicId === POLITICAS_ANTIGO)) ||
    Object.values(data.topics).some((t) => !t.deleted && t.parentId === POLITICAS_ANTIGO)
  if (old && !old.deleted && !old.done && !used) out.topics.push({ ...old, deleted: true })
  return out
}

/** relevância nova do plano; o valor que ela mudou à mão continua valendo */
function relevanceOf(plan: Plan, edital: EditalPlan, remove: ID[]): Pick<Plan, 'relevance' | 'relevanceSource'> {
  const before = TEC_RELEVANCE[plan.id]?.values ?? {}
  const relevance: Record<ID, number> = { ...(plan.relevance ?? {}) }
  for (const id of remove) if (relevance[id] === before[id]) delete relevance[id]
  for (const [id, v] of Object.entries(edital.relevance)) if (relevance[id] == null || relevance[id] === before[id]) relevance[id] = v
  return { relevance, relevanceSource: edital.source }
}

/** 31/12/2026: a estimativa da PFN dá lugar ao caderno do TEC do cargo */
export const PFN_TEC_FIX = 'relevancia-pfn-2026-12'

/** Plano da PFN com os números reais. O que ela mudou à mão (número ou peso) fica. null = plano ainda não existe aqui. */
export function pfnFix(data: Data): Plan | null {
  const novo = AGU_PLANS.find((p) => p.role === 'Procurador da Fazenda Nacional')!
  const plan = data.plans[novo.id]
  if (!plan || plan.deleted) return null
  const relevance: Record<ID, number> = { ...(plan.relevance ?? {}) }
  for (const [id, v] of Object.entries(novo.relevance)) if (relevance[id] === PFN_ESTIMATIVA[id]) relevance[id] = v
  const peso = new Map(novo.subjects.map((ps) => [ps.subjectId, ps.weight]))
  const subjects = plan.subjects.map((ps) => (ps.weight === PFN_PESOS_ESTIMADOS[ps.subjectId] ? { ...ps, weight: peso.get(ps.subjectId) ?? ps.weight } : ps))
  return { ...plan, subjects, relevance, relevanceSource: novo.source }
}
