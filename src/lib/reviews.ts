import type { Review } from '../types'

/**
 * Quando uma revisão mais nova do mesmo tópico já venceu, as anteriores pendentes deixam de valer.
 * A curta de erros não substitui as outras: se uma revisão comum também venceu, é ela que fica, porque já começa pelos erros.
 */
export function effectiveReviews(rs: Review[], todayISO: string): Review[] {
  const latestDue = new Map<string, string>()
  rs.forEach((r) => {
    if (r.kind !== 'erros' && r.status === 'pendente' && r.dueDate <= todayISO && (latestDue.get(r.topicId) ?? '') < r.dueDate) latestDue.set(r.topicId, r.dueDate)
  })
  return rs.filter((r) => {
    const latest = latestDue.get(r.topicId)
    return r.status !== 'pendente' || !latest || (r.kind === 'erros' ? r.dueDate > todayISO : r.dueDate >= latest)
  })
}
