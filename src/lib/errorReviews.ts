// Erros dentro das revisões: cada revisão começa refazendo os erros do assunto e se completa com questões novas.
// Assunto com erros e sem revisão próxima ganha uma revisão curta, só dos erros.
// Arquivo puro (sem React nem store).
import type { Data, ID, Review } from '../types'
import { addDays } from './date'
import { rulesOf, studyDayFrom, nextStudyDay } from './goals'
import { openErrors, questionsIn, reviewMinutes, routineOf, topicPriority, type PendingError } from './routine'

/** revisão marcada até daqui a tantos dias conta como próxima */
export const NEAR_DAYS = 30
/** a revisão curta cai tantos dias depois do último erro ou da última revisão */
export const SHORT_AFTER = 7
/** revisões curtas por dia, no máximo, para não acumular */
const SHORT_PER_DAY = 2

/** o que fazer com os erros numa revisão: quantos refazer e quantas questões novas completam o tempo */
export function reviewMix(data: Data, r: Review, count: number): { redo: number; fresh: number } {
  const total = questionsIn(reviewMinutes(r, routineOf(data.settings)))
  const redo = Math.min(count, total)
  return { redo, fresh: r.kind === 'erros' ? 0 : total - redo }
}

const isPendingOf = (r: Review) => !r.deleted && !r.bulletinId && r.status === 'pendente'

/** o assunto (ou um tópico-pai) está em algum plano em uso; sem nenhum plano, vale tudo */
function inUse(data: Data): (id: ID) => boolean {
  const plans = Object.values(data.plans).filter((p) => !p.deleted)
  const ids = new Set(plans.filter((p) => !p.archived).flatMap((p) => p.subjects.flatMap((s) => s.topicIds)))
  return (id) => {
    if (!plans.length) return true
    let cur: ID | null = id
    for (let i = 0; cur && i < 20; i++) {
      if (ids.has(cur)) return true
      cur = data.topics[cur]?.parentId ?? null
    }
    return false
  }
}

/**
 * Revisões curtas a criar e a retirar para que todo assunto com erros tenha uma revisão nos próximos 30 dias.
 * Devolve só o que muda (aplicar o resultado e chamar de novo devolve vazio). O id é sempre o mesmo para os mesmos
 * erros: dois aparelhos não criam em dobro, e a que ela excluir ou ignorar só volta se houver erro novo.
 */
export function errorReviewChanges(data: Data, t: string): Review[] {
  const errors = new Map<ID, PendingError>()
  for (const e of openErrors(data.logs, t).values()) if (e.topicId) errors.set(e.topicId, e)
  const used = inUse(data)
  const out: Review[] = []
  const byTopic = new Map<ID, Review[]>()
  const load = new Map<string, number>()
  for (const r of Object.values(data.reviews)) {
    if (r.bulletinId) continue
    byTopic.set(r.topicId, [...(byTopic.get(r.topicId) ?? []), r])
  }
  const limit = addDays(t, NEAR_DAYS)
  const missing: PendingError[] = []
  for (const [topicId, all] of byTopic) {
    const pending = all.filter(isPendingOf)
    const normal = pending.filter((r) => r.kind !== 'erros').reduce((mn, r) => (!mn || r.dueDate < mn ? r.dueDate : mn), '')
    for (const r of pending.filter((x) => x.kind === 'erros')) {
      // sem erros, ou com uma revisão comum antes dela, a curta não faz falta
      if (!errors.has(topicId) || (normal && normal <= limit && normal <= r.dueDate)) out.push({ ...r, deleted: true, auto: true })
      else load.set(r.dueDate, (load.get(r.dueDate) ?? 0) + 1)
    }
  }
  const gone = new Set(out.map((r) => r.id))
  for (const [topicId, e] of errors) {
    const topic = data.topics[topicId]
    if (!topic || topic.deleted || !used(topicId)) continue
    const near = (byTopic.get(topicId) ?? []).some((r) => isPendingOf(r) && !gone.has(r.id) && (r.kind === 'erros' || r.dueDate <= limit))
    if (!near) missing.push(e)
  }
  const prio = topicPriority(data, null, t)
  const { restDays } = rulesOf(data.settings)
  for (const e of missing.sort((a, b) => prio(b.topicId) - prio(a.topicId) || b.count - a.count || (a.key < b.key ? -1 : 1))) {
    const topicId = e.topicId!
    const mine = byTopic.get(topicId) ?? []
    const base = `erros-${topicId}-${e.lastDate}-${e.count}-`
    const id = base + mine.filter((r) => r.id.startsWith(base) && (r.status === 'feita' || r.auto)).length
    if (data.reviews[id]) continue
    const last = mine.reduce((mx, r) => (!r.deleted && r.status === 'feita' && r.doneAt && r.doneAt > mx ? r.doneAt : mx), e.lastDate)
    let due = addDays(last, SHORT_AFTER)
    if (due <= t) due = addDays(t, 1)
    due = studyDayFrom(due, restDays)
    while ((load.get(due) ?? 0) >= SHORT_PER_DAY) due = nextStudyDay(due, restDays)
    load.set(due, (load.get(due) ?? 0) + 1)
    out.push({ id, updatedAt: 0, topicId, subjectId: data.topics[topicId].subjectId, kind: 'erros', dueDate: due, sourceDate: e.lastDate, intervalDays: Math.round((Date.parse(due) - Date.parse(e.lastDate)) / 864e5), status: 'pendente' })
  }
  return out
}
