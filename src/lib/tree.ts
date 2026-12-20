import type { Data, ID, Topic } from '../types'
import { live } from '../store'
import type { Scope } from './stats'

export interface TreeRow {
  topic: Topic
  depth: number
  num: string
  hasChildren: boolean
}

/** Tópicos de uma disciplina, em árvore, no escopo do plano (ou do catálogo inteiro) */
export function subjectTopicIds(data: Data, scope: Scope, subjectId: ID): ID[] {
  if (scope.plan) {
    const ps = scope.plan.subjects.find((s) => s.subjectId === subjectId)
    return ps ? ps.topicIds.filter((id) => data.topics[id] && !data.topics[id].deleted) : []
  }
  return live(data.topics)
    .filter((t) => t.subjectId === subjectId)
    .map((t) => t.id)
}

export function buildTree(data: Data, ids: ID[]): TreeRow[] {
  const set = new Set(ids)
  const order = new Map(ids.map((id, i) => [id, i]))
  const kids = new Map<ID | null, Topic[]>()
  ids.forEach((id) => {
    const t = data.topics[id]
    const p = t.parentId && set.has(t.parentId) ? t.parentId : null
    if (!kids.has(p)) kids.set(p, [])
    kids.get(p)!.push(t)
  })
  const sorter = (a: Topic, b: Topic) => (a.parentId === b.parentId ? a.order - b.order : 0) || (order.get(a.id)! - order.get(b.id)!)
  const out: TreeRow[] = []
  const walk = (pid: ID | null, depth: number, prefix: string) => {
    const list = (kids.get(pid) ?? []).sort(sorter)
    list.forEach((t, i) => {
      const num = prefix ? `${prefix}.${i + 1}` : `${i + 1}`
      const hasChildren = (kids.get(t.id) ?? []).length > 0
      out.push({ topic: t, depth, num, hasChildren })
      walk(t.id, depth + 1, num)
    })
  }
  walk(null, 0, '')
  return out
}

export function subjectTree(data: Data, scope: Scope, subjectId: ID): TreeRow[] {
  return buildTree(data, subjectTopicIds(data, scope, subjectId))
}

/** planos (ativos) que contêm o tópico */
export function plansWithTopic(data: Data, topicId: ID): string[] {
  const chain: ID[] = []
  let cur: ID | null = topicId
  let g = 0
  while (cur && g++ < 20) {
    chain.push(cur)
    cur = data.topics[cur]?.parentId ?? null
  }
  return live(data.plans)
    .filter((p) => !p.archived && p.subjects.some((ps) => chain.some((t) => ps.topicIds.includes(t))))
    .map((p) => p.name)
}

