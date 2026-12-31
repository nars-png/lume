// Balanço da semana (segunda a domingo): o que foi planejado e cumprido, o que ficou para trás e o ajuste sugerido.
// Arquivo puro (sem React nem store). Nada aqui muda metas: as sugestões só abrem as telas em que ela decide.
import type { Data, Goal, ID, Plan, Review, StudyLog } from '../types'
import { bulletinGoalOf, COURTS, weekTarget } from './bulletins'
import { addDays, parseISO, startOfWeek } from './date'
import { byDateOrder, isPending, isStudyDay, overdueGoals, rulesOf } from './goals'
import { effectiveReviews } from './reviews'
import { freeTime, routineOf, topicPriority } from './routine'

/** metas, revisões e estudos do plano escolhido (ou de todos) */
export interface BalanceInput {
  goals: Goal[]
  reviews: Review[]
  logs: StudyLog[]
  plan: Plan | null
}

/** feita = na semana; depois = cumprida mais tarde; remarcada = levada para outra semana; aberta = ainda dá tempo */
export type GoalOutcome = 'feita' | 'depois' | 'remarcada' | 'atrasada' | 'aberta'

export interface WeekBalance {
  start: string
  end: string
  /** a semana acabou, ou hoje é o domingo dela */
  closed: boolean
  goals: { goal: Goal; outcome: GoalOutcome }[]
  goalsDone: number
  plannedMin: number
  doneMin: number
  reviewsDone: number
  /** venceram até o fim da semana (ou até hoje) e não foram feitas nela */
  reviewsLeft: number
  minutes: number
  days: number
  qRight: number
  qTotal: number
  /** null = ela não marcou dia de simulado e não fez nenhum */
  mock: { done: boolean; right: number; total: number } | null
  /** null = a meta de informativos está desligada */
  bulletins: { done: number; target: number } | null
}

/** domingo conta como semana fechada: é o dia do balanço */
export const isSunday = (t: string) => parseISO(t).getDay() === 0

/** início da semana que o balanço abre: a atual no domingo; nos outros dias, a última que fechou */
export const balanceWeek = (t: string) => (isSunday(t) ? startOfWeek(t) : addDays(startOfWeek(t), -7))

const within = (d: string | null | undefined, a: string, b: string) => !!d && d >= a && d <= b

export function goalOutcome(g: Goal, end: string, t: string): GoalOutcome {
  if (g.done) return (g.doneAt ?? g.date) <= end ? 'feita' : 'depois'
  if (g.date > end) return 'remarcada'
  return g.date < t ? 'atrasada' : 'aberta'
}

export function weekBalance(data: Data, input: BalanceInput, start: string, t: string): WeekBalance {
  const end = addDays(start, 6)
  // a meta atrasada que foi remarcada continua valendo para a semana em que estava marcada (lateFrom)
  const goals = input.goals
    .filter((g) => !g.deleted && (within(g.date, start, end) || within(g.lateFrom, start, end)))
    .sort(byDateOrder)
    .map((goal) => ({ goal, outcome: goalOutcome(goal, end, t) }))
  const met = goals.filter((x) => x.outcome === 'feita')
  const sum = (l: typeof goals) => l.reduce((a, x) => a + x.goal.minutes, 0)

  // fazer uma revisão dá baixa nas mais antigas do mesmo assunto: por isso a conta é por assunto
  const alive = input.reviews.filter((r) => !r.deleted)
  const done = new Set(alive.filter((r) => r.status === 'feita' && within(r.doneAt, start, end)).map((r) => `${r.topicId} ${r.doneAt}`))
  const until = end < t ? end : t
  const left = new Set([
    ...effectiveReviews(alive, until).filter((r) => r.status === 'pendente' && r.dueDate <= until).map((r) => r.topicId),
    ...alive.filter((r) => r.status === 'feita' && r.dueDate <= end && !!r.doneAt && r.doneAt > end).map((r) => r.topicId),
  ])

  const logs = input.logs.filter((l) => !l.deleted && within(l.date, start, end))
  const mocks = logs.filter((l) => l.routine === 'simulado')
  const add = (l: StudyLog[], k: 'minutes' | 'qRight' | 'qTotal') => l.reduce((a, x) => a + x[k], 0)
  const bg = bulletinGoalOf(data.settings)
  const read = Object.values(data.bulletins ?? {}).filter((b) => !b.deleted && within(b.readAt, start, end)).length

  return {
    start,
    end,
    closed: t >= end,
    goals,
    goalsDone: met.length,
    plannedMin: sum(goals),
    doneMin: sum(met),
    reviewsDone: done.size,
    reviewsLeft: left.size,
    minutes: add(logs, 'minutes'),
    days: new Set(logs.filter((l) => l.minutes > 0 || l.qTotal > 0).map((l) => l.date)).size,
    qRight: add(logs, 'qRight'),
    qTotal: add(logs, 'qTotal'),
    mock: mocks.length || routineOf(data.settings).mockDay != null ? { done: mocks.length > 0, right: add(mocks, 'qRight'), total: add(mocks, 'qTotal') } : null,
    bulletins: bg.on ? { done: read, target: COURTS.reduce((a, c) => a + weekTarget(bg, c, start), 0) } : null,
  }
}

export interface Ahead {
  from: string
  to: string
  /** true = a semana que vem; false = o resto desta */
  next: boolean
  goalsMin: number
  goalsN: number
  lateMin: number
  /** tempo livre para metas, já descontados revisões e simulado */
  freeMin: number
}

/** O que vem pela frente: no domingo, a semana seguinte; nos outros dias, o resto desta. */
export function lookAhead(data: Data, input: BalanceInput, t: string): Ahead {
  const next = isSunday(t)
  const from = next ? addDays(t, 1) : t
  const to = addDays(startOfWeek(from), 6)
  const free = freeTime(data, t, { reviews: effectiveReviews(input.reviews, t), logs: Object.values(data.logs) })
  let freeMin = 0
  for (let d = from; d <= to; d = addDays(d, 1)) freeMin += free(d)
  const goals = input.goals.filter((g) => isPending(g) && within(g.date, from, to))
  const sum = (l: Goal[]) => l.reduce((a, g) => a + g.minutes, 0)
  return { from, to, next, goalsMin: sum(goals), goalsN: goals.length, lateMin: sum(overdueGoals(input.goals, t)), freeMin }
}

export type Tip =
  | { kind: 'atrasadas'; goals: Goal[]; minutes: number }
  /** o que vem não cabe no tempo livre; `cut` = as metas menos cobradas que resolvem a diferença */
  | { kind: 'cheia'; over: number; cut: Goal[] }
  /** duas semanas seguidas abaixo de 70% das metas; `perDay` = o que ela estudou em média por dia de estudo */
  | { kind: 'ritmo'; pct: [number, number]; perDay: number; limit: number }
  | { kind: 'materia'; subjectId: ID; pct: number; total: number }

/** abaixo disso, por duas semanas seguidas, o plano está maior que o tempo dela */
const LOW_PCT = 70
/** acerto com menos questões que isso diz pouco */
const MIN_QUESTIONS = 10

const pctOf = (b: WeekBalance) => (b.plannedMin ? Math.round((100 * b.doneMin) / b.plannedMin) : 100)

/** Ajustes sugeridos a partir da semana `b`, do mais urgente para o menos. */
export function weekTips(data: Data, input: BalanceInput, b: WeekBalance, t: string): Tip[] {
  const out: Tip[] = []
  const late = overdueGoals(input.goals, t)
  const ahead = lookAhead(data, input, t)
  if (late.length) out.push({ kind: 'atrasadas', goals: late, minutes: ahead.lateMin })

  const over = ahead.goalsMin + ahead.lateMin - ahead.freeMin
  if (over > 0 && ahead.goalsMin > 0) {
    const prio = topicPriority(data, input.plan, t)
    const cut: Goal[] = []
    let m = 0
    const pool = input.goals.filter((g) => isPending(g) && within(g.date, ahead.from, ahead.to) && g.topicId && !g.lateFrom && g.kind !== 'revisao')
    for (const g of pool.sort((x, y) => prio(x.topicId) - prio(y.topicId))) {
      if (m >= over || cut.length >= 3) break
      cut.push(g)
      m += g.minutes
    }
    out.push({ kind: 'cheia', over, cut })
  }

  const prev = weekBalance(data, input, addDays(b.start, -7), t)
  if (b.closed && b.plannedMin && prev.plannedMin && pctOf(b) < LOW_PCT && pctOf(prev) < LOW_PCT) {
    const { capacity, restDays } = rulesOf(data.settings)
    let days = 0
    for (let d = prev.start; d <= b.end; d = addDays(d, 1)) if (isStudyDay(d, restDays)) days++
    const perDay = Math.round((b.minutes + prev.minutes) / Math.max(1, days))
    out.push({ kind: 'ritmo', pct: [pctOf(prev), pctOf(b)], perDay, limit: capacity })
  }

  const min = data.settings.minScore ?? 70
  const bySubject = new Map<ID, { r: number; q: number }>()
  for (const l of input.logs) {
    if (l.deleted || !l.qTotal || !within(l.date, b.start, b.end)) continue
    const s = bySubject.get(l.subjectId) ?? { r: 0, q: 0 }
    bySubject.set(l.subjectId, { r: s.r + l.qRight, q: s.q + l.qTotal })
  }
  const weak = [...bySubject]
    .map(([subjectId, s]) => ({ subjectId, total: s.q, exact: (100 * s.r) / s.q }))
    .filter((x) => x.total >= MIN_QUESTIONS && x.exact < min)
    .sort((x, y) => x.exact - y.exact)[0]
  if (weak) out.push({ kind: 'materia', subjectId: weak.subjectId, pct: Math.round(weak.exact), total: weak.total })
  return out
}
