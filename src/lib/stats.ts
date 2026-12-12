import type { Data, ID, Plan, StudyLog, Topic } from '../types'
import { live } from '../store'

/** Escopo de um plano: conjunto de tópicos e disciplinas que ele cobre. */
export interface Scope {
  plan: Plan | null
  topicIds: Set<ID>
  subjectIds: Set<ID>
}

export function scopeOf(data: Data, planId: ID | 'all'): Scope {
  const plan = planId === 'all' ? null : data.plans[planId] ?? null
  if (!plan || plan.deleted) {
    return { plan: null, topicIds: new Set(live(data.topics).map((t) => t.id)), subjectIds: new Set(live(data.subjects).map((s) => s.id)) }
  }
  const topicIds = new Set<ID>()
  const subjectIds = new Set<ID>()
  plan.subjects.forEach((ps) => {
    subjectIds.add(ps.subjectId)
    ps.topicIds.forEach((t) => data.topics[t] && !data.topics[t].deleted && topicIds.add(t))
  })
  return { plan, topicIds, subjectIds }
}

function ancestors(topics: Record<ID, Topic>, id: ID): ID[] {
  const out: ID[] = []
  let cur = topics[id]?.parentId
  let guard = 0
  while (cur && guard++ < 20) {
    out.push(cur)
    cur = topics[cur]?.parentId ?? null
  }
  return out
}

/** Um estudo conta para o plano se o tópico (ou um tópico-pai) está no edital do plano.
 *  Estudos sem tópico contam para os planos que têm a disciplina. */
export function logInScope(data: Data, scope: Scope, l: StudyLog): boolean {
  if (!scope.plan) return true
  if (!l.topicId) return scope.subjectIds.has(l.subjectId)
  if (scope.topicIds.has(l.topicId)) return true
  return ancestors(data.topics, l.topicId).some((a) => scope.topicIds.has(a))
}

/** Na visão do plano, a qual disciplina do plano o estudo pertence (o tópico pode vir de outra disciplina do catálogo) */
export function planSubjectOf(data: Data, scope: Scope, l: StudyLog): ID {
  if (!scope.plan || !l.topicId) return l.subjectId
  const chain = [l.topicId, ...ancestors(data.topics, l.topicId)]
  for (const ps of scope.plan.subjects) if (chain.some((t) => ps.topicIds.includes(t))) return ps.subjectId
  return l.subjectId
}

export function scopedLogs(data: Data, scope: Scope): StudyLog[] {
  return live(data.logs)
    .filter((l) => logInScope(data, scope, l))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.updatedAt - a.updatedAt))
}

export interface Totals {
  minutes: number
  qRight: number
  qTotal: number
  pages: number
  pct: number | null
}
export function totals(logs: StudyLog[]): Totals {
  const t = logs.reduce((acc, l) => ({ minutes: acc.minutes + l.minutes, qRight: acc.qRight + l.qRight, qTotal: acc.qTotal + l.qTotal, pages: acc.pages + l.pages }), { minutes: 0, qRight: 0, qTotal: 0, pages: 0 })
  return { ...t, pct: t.qTotal ? Math.round((100 * t.qRight) / t.qTotal) : null }
}

/** Tópicos "contáveis" do edital: os que não têm filhos dentro do mesmo escopo */
export function countableTopics(data: Data, scope: Scope, subjectId?: ID): Topic[] {
  let ids: ID[]
  if (scope.plan) {
    ids = scope.plan.subjects.filter((ps) => !subjectId || ps.subjectId === subjectId).flatMap((ps) => ps.topicIds)
  } else {
    ids = live(data.topics).filter((t) => !subjectId || t.subjectId === subjectId).map((t) => t.id)
  }
  const set = new Set(ids.filter((id) => data.topics[id] && !data.topics[id].deleted))
  const hasChildInSet = new Set<ID>()
  set.forEach((id) => {
    const p = data.topics[id].parentId
    if (p && set.has(p)) hasChildInSet.add(p)
  })
  return [...set].filter((id) => !hasChildInSet.has(id)).map((id) => data.topics[id])
}

export function editalProgress(data: Data, scope: Scope, subjectId?: ID) {
  const ts = countableTopics(data, scope, subjectId)
  const done = ts.filter((t) => t.done).length
  return { done, total: ts.length, pct: ts.length ? Math.round((100 * done) / ts.length) : 0 }
}

export function streak(logs: StudyLog[], todayISO: string, addDays: (s: string, n: number) => string): number {
  const days = new Set(logs.filter((l) => l.minutes > 0 || l.qTotal > 0).map((l) => l.date))
  let d = days.has(todayISO) ? todayISO : addDays(todayISO, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function sumBy<T>(arr: T[], key: (t: T) => string, val: (t: T) => number): Record<string, number> {
  const out: Record<string, number> = {}
  arr.forEach((x) => {
    const k = key(x)
    out[k] = (out[k] ?? 0) + val(x)
  })
  return out
}

export function topicLabel(data: Data, id: ID | null): string {
  if (!id) return ''
  const t = data.topics[id]
  return t ? t.title : '(tópico removido)'
}

/** numeração hierárquica de um tópico dentro de uma lista ordenada */
export function sortTopics(ts: Topic[]): Topic[] {
  return [...ts].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}

import type { Review } from '../types'
export function reviewsInScope(data: Data, scope: Scope): Review[] {
  return live(data.reviews).filter((r) => data.topics[r.topicId] && !data.topics[r.topicId].deleted && logInScope(data, scope, { topicId: r.topicId, subjectId: r.subjectId } as StudyLog))
}

/** Quando uma revisão mais nova do mesmo tópico já venceu, as anteriores pendentes deixam de valer. */
export function effectiveReviews(rs: Review[], todayISO: string): Review[] {
  const latestDue = new Map<string, string>()
  rs.forEach((r) => {
    if (r.status === 'pendente' && r.dueDate <= todayISO && (latestDue.get(r.topicId) ?? '') < r.dueDate) latestDue.set(r.topicId, r.dueDate)
  })
  return rs.filter((r) => !(r.status === 'pendente' && r.dueDate < (latestDue.get(r.topicId) ?? '')))
}
