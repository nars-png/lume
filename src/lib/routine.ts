// Ritmo do estudo: monta um dia que cabe no tempo disponível e organiza os erros.
// Arquivo puro (sem React nem store): também é usado pelo robô das notificações.
//
// Ordem do dia: caderno de erros / simulado (nos dias escolhidos) → questões da teoria de ontem →
// revisões, das mais cobradas para as menos → metas atrasadas remarcadas → conteúdo novo com o tempo que sobrar.
// Nada muda de data sozinho: o que não cabe continua pendente e volta a disputar lugar amanhã.
import type { Data, ErrorCause, Goal, ID, Plan, Review, Routine, Settings, StudyLog, StudyType } from '../types'
import { addDays, parseISO } from './date'
import { byPriority, isStudyDay, rulesOf } from './goals'
import { paretoTiers } from './relevance'

export const DEFAULT_ROUTINE: Routine = {
  nextDayQuestions: true,
  fitDay: true,
  questionsMin: 30,
  reviewMin: 30,
  errorsDay: 6,
  errorsMin: 60,
  bulletinReviewMin: 10,
  mockDay: 0,
  mockMin: 120,
}

export const routineOf = (s: Settings): Routine => ({ ...DEFAULT_ROUTINE, ...(s.routine ?? {}) })

/** tipos de estudo que pedem questões no dia seguinte */
export const isTheory = (t: StudyType) => t === 'teoria' || t === 'leitura' || t === 'videoaula'

export const CAUSES: { v: ErrorCause; l: string; short: string; fix: string }[] = [
  { v: 'lei', l: 'Faltou a letra da lei', short: 'Lei', fix: 'Leia no Planalto os artigos cobrados nas questões erradas antes da próxima revisão.' },
  { v: 'juris', l: 'Faltou jurisprudência', short: 'Jurisprudência', fix: 'Leia as súmulas e os julgados citados nos comentários e leve as teses para o Anki.' },
  { v: 'teoria', l: 'Não entendi a teoria', short: 'Teoria', fix: 'Volte ao ponto no PDF (ou numa aula curta) antes de fazer mais questões.' },
  { v: 'memoria', l: 'Eu sabia, mas esqueci', short: 'Esquecimento', fix: 'Crie cartões no Anki e não pule a próxima revisão deste assunto.' },
  { v: 'atencao', l: 'Li errado ou caí na pegadinha', short: 'Atenção', fix: 'Resolva mais devagar, marcando o comando da questão e as palavras absolutas.' },
]
export const CAUSE = Object.fromEntries(CAUSES.map((c) => [c.v, c])) as Record<ErrorCause, (typeof CAUSES)[number]>

export const sumErrors = (e?: StudyLog['errors']) => Object.values(e ?? {}).reduce((a, n) => a + (n ?? 0), 0)

/** minutos previstos de uma revisão */
export const reviewMinutes = (r: Review, rt: Routine) => (r.bulletinId ? rt.bulletinReviewMin : r.kind === 'questoes' ? rt.questionsMin : rt.reviewMin)

/** acerto abaixo disso deixa o assunto na frente dos outros */
const minScoreOf = (s: Settings) => s.minScore ?? 70

/**
 * Prioridade de um assunto: o quanto cai na prova (0 a 3, faixas de Pareto) mais 1 se o acerto
 * recente está abaixo do mínimo. Sem dado de relevância vale 1,5 (entre "pouco cobrado" e "cobrado").
 */
export function topicPriority(data: Data, plan: Plan | null, t: string): (topicId: ID | null) => number {
  const plans = plan ? [plan] : Object.values(data.plans ?? {}).filter((p) => !p.deleted && !p.archived)
  const tiers = plans.map((p) => paretoTiers(data, p))
  const from = addDays(t, -30)
  const score = new Map<ID, { r: number; q: number }>()
  for (const l of Object.values(data.logs ?? {})) {
    if (l.deleted || !l.topicId || !l.qTotal || l.date < from) continue
    const s = score.get(l.topicId) ?? { r: 0, q: 0 }
    score.set(l.topicId, { r: s.r + l.qRight, q: s.q + l.qTotal })
  }
  return (topicId) => {
    if (!topicId) return 1.5
    let tier: number | null = null
    // sem dado no próprio subtópico, vale a faixa do tópico-pai
    let cur: ID | null = topicId
    for (let i = 0; cur && tier == null && i < 20; i++) {
      for (const m of tiers) {
        const v = m.get(cur)
        if (v != null && (tier == null || v > tier)) tier = v
      }
      cur = data.topics[cur]?.parentId ?? null
    }
    const s = score.get(topicId)
    const weak = !!s && s.q >= 10 && (100 * s.r) / s.q < minScoreOf(data.settings)
    return (tier ?? 1.5) + (weak ? 1 : 0)
  }
}

export interface PendingError {
  key: string
  topicId: ID | null
  subjectId: ID
  /** questões erradas desde a última vez que o assunto passou pelo caderno */
  count: number
  causes: Partial<Record<ErrorCause, number>>
  /** erros sem motivo marcado */
  unclassified: number
  lastDate: string
  priority: number
}

const byTime = (a: StudyLog, b: StudyLog) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? a.updatedAt) - (b.createdAt ?? b.updatedAt))

/**
 * Assuntos com erros dos últimos 30 dias ainda não revistos no caderno de erros, mais importantes primeiro.
 * Rever o assunto no caderno zera a conta; o que ela errar de novo ali volta na semana seguinte.
 */
export function pendingErrors(logs: StudyLog[], t: string, priority: (id: ID | null) => number): PendingError[] {
  const from = addDays(t, -30)
  const out = new Map<string, PendingError>()
  for (const l of logs.filter((x) => !x.deleted && x.date >= from && x.date <= t).sort(byTime)) {
    const key = l.topicId ?? 'disciplina:' + l.subjectId
    if (l.routine === 'erros') out.delete(key)
    const wrong = l.qTotal - l.qRight
    if (wrong <= 0) continue
    const e = out.get(key) ?? { key, topicId: l.topicId, subjectId: l.subjectId, count: 0, causes: {}, unclassified: 0, lastDate: l.date, priority: priority(l.topicId) }
    e.count += wrong
    e.lastDate = l.date
    for (const [c, n] of Object.entries(l.errors ?? {}) as [ErrorCause, number][]) e.causes[c] = (e.causes[c] ?? 0) + n
    e.unclassified += Math.max(0, wrong - sumErrors(l.errors))
    out.set(key, e)
  }
  return [...out.values()].sort((a, b) => b.priority - a.priority || b.count - a.count || (a.lastDate < b.lastDate ? 1 : -1))
}

export interface CauseSummary {
  wrong: number
  classified: number
  causes: { v: ErrorCause; n: number; pct: number }[]
}

/** motivos dos erros num conjunto de estudos, do mais frequente para o menos */
export function causeSummary(logs: StudyLog[]): CauseSummary {
  const n: Partial<Record<ErrorCause, number>> = {}
  let wrong = 0
  for (const l of logs) {
    if (l.deleted) continue
    wrong += Math.max(0, l.qTotal - l.qRight)
    for (const [c, v] of Object.entries(l.errors ?? {}) as [ErrorCause, number][]) n[c] = (n[c] ?? 0) + v
  }
  const classified = sumErrors(n)
  const causes = CAUSES.map((c) => ({ v: c.v, n: n[c.v] ?? 0, pct: classified ? Math.round((100 * (n[c.v] ?? 0)) / classified) : 0 }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n)
  return { wrong, classified, causes }
}

export interface DayPlan {
  /** limite do dia, em minutos */
  limit: number
  /** já estudado hoje */
  used: number
  /** soma do que foi escolhido para o resto do dia */
  planned: number
  special: { kind: 'erros' | 'simulado'; minutes: number }[]
  reviews: Review[]
  /** `part` = só cabe esta parte da meta hoje */
  goals: { goal: Goal; part?: number }[]
  later: { reviews: Review[]; goals: Goal[] }
}

/** minutos já gastos hoje; marcado como feito sem registro também gastou tempo */
function usedOn(data: Data, t: string, logs: StudyLog[], rt: Routine): number {
  const todays = logs.filter((l) => l.date === t)
  const loggedReviews = new Set(todays.map((l) => l.reviewId))
  const loggedGoals = new Set(todays.map((l) => l.goalId))
  const ticked =
    Object.values(data.reviews ?? {}).filter((r) => !r.deleted && r.status === 'feita' && r.doneAt === t && r.dueDate <= t && !loggedReviews.has(r.id)).reduce((a, r) => a + reviewMinutes(r, rt), 0) +
    Object.values(data.goals ?? {}).filter((g) => !g.deleted && g.done && g.doneAt === t && !loggedGoals.has(g.id)).reduce((a, g) => a + g.minutes, 0)
  return todays.reduce((a, l) => a + l.minutes, 0) + ticked
}

/** caderno de erros e simulado marcados para o dia `d` */
function specialsOn(d: string, logs: StudyLog[], rt: Routine, hasErrors: boolean): DayPlan['special'] {
  const dow = parseISO(d).getDay()
  const out: DayPlan['special'] = []
  // simulado feito em outro dia da semana dispensa o do dia marcado
  if (rt.mockDay === dow && !logs.some((l) => l.routine === 'simulado' && l.date > addDays(d, -6) && l.date <= d)) out.push({ kind: 'simulado', minutes: rt.mockMin })
  const errorsLeft = rt.errorsMin - logs.filter((l) => l.routine === 'erros' && l.date === d).reduce((a, l) => a + l.minutes, 0)
  if (rt.errorsDay === dow && hasErrors && errorsLeft > 0) out.push({ kind: 'erros', minutes: errorsLeft })
  return out
}

/**
 * Tempo livre para metas em cada dia a partir de `t`: o limite do dia menos o caderno de erros, o simulado,
 * o que já foi estudado hoje e as revisões pendentes. Revisão que não cabe no dia (ou cai na folga)
 * ocupa o próximo dia de estudo. `reviews` = todas as pendentes, atrasadas e futuras.
 */
export function freeTime(data: Data, t: string, input: { reviews: Review[]; logs: StudyLog[]; errorCount: number }): (date: string) => number {
  const rt = routineOf(data.settings)
  const { capacity, restDays } = rulesOf(data.settings)
  const logs = input.logs.filter((l) => !l.deleted)
  const due = new Map<string, number>()
  for (const r of input.reviews) {
    if (r.deleted || r.status !== 'pendente') continue
    const d = r.dueDate < t ? t : r.dueDate
    due.set(d, (due.get(d) ?? 0) + reviewMinutes(r, rt))
  }
  const free = new Map<string, number>()
  let next = t
  let backlog = 0
  return (date) => {
    for (; next <= date; next = addDays(next, 1)) {
      const special = specialsOn(next, logs, rt, next > t || input.errorCount > 0).reduce((a, s) => a + s.minutes, 0)
      const time = isStudyDay(next, restDays) ? Math.max(0, capacity - special - (next === t ? usedOn(data, t, logs, rt) : 0)) : 0
      const load = backlog + (due.get(next) ?? 0)
      free.set(next, Math.max(0, time - load))
      backlog = Math.max(0, load - time)
    }
    return free.get(date) ?? 0
  }
}

/** menor pedaço de meta que vale a pena começar */
const MIN_PART = 30

/**
 * Escolhe o que cabe hoje.
 * `goals` = metas de hoje; `reviews` = revisões pendentes que já venceram; `logs` = todos os estudos.
 */
export function planDay(data: Data, t: string, input: { goals: Goal[]; reviews: Review[]; logs: StudyLog[]; plan: Plan | null; errorCount: number }): DayPlan {
  const rt = routineOf(data.settings)
  const limit = rulesOf(data.settings).capacity
  const logs = input.logs.filter((l) => !l.deleted)
  const used = usedOn(data, t, logs, rt)
  const special = specialsOn(t, logs, rt, input.errorCount > 0)

  const prio = topicPriority(data, input.plan, t)
  const rank = new Map(input.reviews.map((r) => [r.id, prio(r.topicId)]))
  const reviews = [...input.reviews].sort(
    (a, b) =>
      Number(b.kind === 'questoes') - Number(a.kind === 'questoes') ||
      rank.get(b.id)! - rank.get(a.id)! ||
      (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.intervalDays - b.intervalDays)
  )
  const goals = input.goals.filter((g) => !g.done && !g.deleted).sort((a, b) => byPriority(a, b) || a.order - b.order)
  const specialMin = special.reduce((a, s) => a + s.minutes, 0)
  if (!rt.fitDay)
    return { limit, used, planned: specialMin + reviews.reduce((a, r) => a + reviewMinutes(r, rt), 0) + goals.reduce((a, g) => a + g.minutes, 0), special, reviews, goals: goals.map((goal) => ({ goal })), later: { reviews: [], goals: [] } }

  let left = limit - used - specialMin
  let planned = specialMin
  const take = (m: number) => {
    left -= m
    planned += m
  }
  const out: DayPlan = { limit, used, planned: 0, special, reviews: [], goals: [], later: { reviews: [], goals: [] } }
  for (const r of reviews) {
    const m = reviewMinutes(r, rt)
    if (m <= left) {
      out.reviews.push(r)
      take(m)
    } else out.later.reviews.push(r)
  }
  for (const goal of goals) {
    if (goal.minutes <= left) {
      out.goals.push({ goal })
      take(goal.minutes)
    } else if (left >= MIN_PART) {
      out.goals.push({ goal, part: left })
      take(left)
    } else out.later.goals.push(goal)
  }
  return { ...out, planned }
}
