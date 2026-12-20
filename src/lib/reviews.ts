import type { Review } from '../types'

/** Quando uma revisão mais nova do mesmo tópico já venceu, as anteriores pendentes deixam de valer. */
export function effectiveReviews(rs: Review[], todayISO: string): Review[] {
  const latestDue = new Map<string, string>()
  rs.forEach((r) => {
    if (r.status === 'pendente' && r.dueDate <= todayISO && (latestDue.get(r.topicId) ?? '') < r.dueDate) latestDue.set(r.topicId, r.dueDate)
  })
  return rs.filter((r) => !(r.status === 'pendente' && r.dueDate < (latestDue.get(r.topicId) ?? '')))
}
