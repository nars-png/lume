// Relevância dos tópicos em cada plano: % das questões das provas anteriores (cadernos do TEC)
// que caíram no tópico. Serve para aplicar o princípio de Pareto no edital: poucos tópicos
// concentram a maior parte das questões.
import type { Data, ID, Plan } from '../types'
import type { TreeRow } from './tree'

/** 3 = núcleo dos 50% mais cobrados, 2 = até 80%, 1 = cai pouco, 0 = não caiu, null = sem dado */
export type Tier = 0 | 1 | 2 | 3 | null

export const TIER_LABEL: Record<3 | 2 | 1 | 0, string> = {
  3: 'Muito cobrado',
  2: 'Cobrado',
  1: 'Pouco cobrado',
  0: 'Não caiu nas provas analisadas',
}

const alive = (data: Data, id: ID) => !!data.topics[id] && !data.topics[id].deleted

/** tópicos vivos do plano (sem repetir) */
function planTopicIds(data: Data, plan: Plan): ID[] {
  return Array.from(new Set(plan.subjects.flatMap((ps) => ps.topicIds))).filter((id) => alive(data, id))
}

/** como descrever o número: "das questões" ou "da nota" (quando as provas têm pesos diferentes) */
export function relUnit(plan?: Plan): string {
  return plan?.relevanceUnit === 'pontos' ? 'da nota' : 'das questões'
}

export function hasRelevance(plan: Plan): boolean {
  return !!plan.relevance && Object.keys(plan.relevance).length > 0
}

/** % do próprio tópico (sem somar os subtópicos) */
export function ownRelevance(plan: Plan, topicId: ID): number | null {
  const v = plan.relevance?.[topicId]
  return v == null ? null : v
}

/**
 * Faixas de Pareto: ordena os tópicos do plano pela relevância e acumula. Os que somam
 * os primeiros 50% das questões são "muito cobrados" (3), até 80% "cobrados" (2), o resto
 * que já caiu "pouco cobrado" (1) e 0% "não caiu" (0). Tópico sem dado fica fora (null).
 */
export function paretoTiers(data: Data, plan: Plan): Map<ID, Tier> {
  const out = new Map<ID, Tier>()
  if (!hasRelevance(plan)) return out
  const ids = planTopicIds(data, plan)
  const vals = ids.map((id) => ({ id, v: ownRelevance(plan, id) })).filter((x): x is { id: ID; v: number } => x.v != null)
  const total = vals.reduce((a, x) => a + x.v, 0)
  vals.sort((a, b) => b.v - a.v)
  let acc = 0
  for (const { id, v } of vals) {
    const before = total ? acc / total : 1
    out.set(id, v <= 0 ? 0 : before < 0.5 ? 3 : before < 0.8 ? 2 : 1)
    acc += v
  }
  return out
}

/** soma da relevância de um tópico com todos os subtópicos dele que estão nas linhas */
export function rowRelevance(plan: Plan, rows: TreeRow[], row: TreeRow): number | null {
  const ids = [row.topic.id, ...rows.filter((x) => x.num.startsWith(row.num + '.')).map((x) => x.topic.id)]
  let any = false
  let sum = 0
  for (const id of ids) {
    const v = ownRelevance(plan, id)
    if (v != null) {
      any = true
      sum += v
    }
  }
  return any ? sum : null
}

/** a faixa de um tópico com subtópicos é a melhor faixa entre ele e os filhos */
export function rowTier(tiers: Map<ID, Tier>, rows: TreeRow[], row: TreeRow): Tier {
  const ids = [row.topic.id, ...rows.filter((x) => x.num.startsWith(row.num + '.')).map((x) => x.topic.id)]
  let best: Tier = null
  for (const id of ids) {
    const t = tiers.get(id)
    if (t != null && (best == null || t > best)) best = t
  }
  return best
}

/** % das questões do plano que caíram nesta disciplina (soma dos tópicos dela) */
export function subjectRelevance(data: Data, plan: Plan, subjectId: ID): number | null {
  const ps = plan.subjects.find((s) => s.subjectId === subjectId)
  if (!ps || !hasRelevance(plan)) return null
  let any = false
  let sum = 0
  for (const id of new Set(ps.topicIds)) {
    if (!alive(data, id)) continue
    const v = ownRelevance(plan, id)
    if (v != null) {
      any = true
      sum += v
    }
  }
  return any ? sum : null
}

/** Resumo de Pareto do plano: quantos tópicos concentram 80% das questões e quantos já estão concluídos */
export function paretoSummary(data: Data, plan: Plan) {
  const tiers = paretoTiers(data, plan)
  const top = [...tiers].filter(([, t]) => t != null && t >= 2).map(([id]) => id)
  const total = planTopicIds(data, plan).length
  const done = top.filter((id) => data.topics[id]?.done).length
  return { top: top.length, total, done, pct: total ? Math.round((100 * top.length) / total) : 0 }
}

/**
 * Reordena as linhas da árvore pela relevância (maior primeiro), mantendo cada subtópico
 * embaixo do seu tópico. A numeração original do edital (`num`) é preservada.
 */
export function sortRowsByRelevance(plan: Plan, rows: TreeRow[]): TreeRow[] {
  const score = new Map(rows.map((r) => [r.topic.id, rowRelevance(plan, rows, r) ?? -1]))
  const children = new Map<string, TreeRow[]>()
  const parentNum = (num: string) => (num.includes('.') ? num.slice(0, num.lastIndexOf('.')) : '')
  rows.forEach((r) => {
    const p = parentNum(r.num)
    if (!children.has(p)) children.set(p, [])
    children.get(p)!.push(r)
  })
  const out: TreeRow[] = []
  const walk = (p: string) => {
    const list = [...(children.get(p) ?? [])]
    list.sort((a, b) => score.get(b.topic.id)! - score.get(a.topic.id)!)
    list.forEach((r) => {
      out.push(r)
      walk(r.num)
    })
  }
  walk('')
  return out
}

/** formata a % com vírgula: 1,2% ; abaixo de 0,1 mostra "<0,1%" */
export function fmtRel(v: number): string {
  if (v <= 0) return '0%'
  if (v < 0.1) return '<0,1%'
  return (v >= 10 ? v.toFixed(0) : v.toFixed(1)).replace('.', ',').replace(/,0$/, '') + '%'
}
