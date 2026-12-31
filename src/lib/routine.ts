// Ritmo do estudo: monta um dia que cabe no tempo disponível e organiza os erros.
// Arquivo puro (sem React nem store): também é usado pelo robô das notificações.
//
// Os erros são refeitos dentro das revisões (ver errorReviews.ts); não há mais dia do caderno.
// Ordem do dia: simulado (no dia escolhido) → questões da teoria de ontem →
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
  shortMin: 15,
  bulletinReviewMin: 10,
  mockDay: 0,
  mockMin: 120,
}

export const routineOf = (s: Settings): Routine => ({ ...DEFAULT_ROUTINE, ...(s.routine ?? {}) })

/** tipos de estudo que pedem questões no dia seguinte */
export const isTheory = (t: StudyType) => t === 'teoria' || t === 'leitura' || t === 'videoaula'

export type CauseGroup = 'fonte' | 'conteudo' | 'questao'
export const CAUSE_GROUPS: { v: CauseGroup; l: string }[] = [
  { v: 'fonte', l: 'Faltou ler lei ou jurisprudência' },
  { v: 'conteudo', l: 'Teoria ou memória' },
  { v: 'questao', l: 'Leitura da questão' },
]

export const CAUSES: { v: ErrorCause; g: CauseGroup; l: string; short: string; fix: string; old?: boolean }[] = [
  { v: 'lei', g: 'fonte', l: 'Faltou a letra da lei', short: 'Lei', fix: 'Leia no Planalto os artigos cobrados nas questões erradas antes da próxima revisão.' },
  { v: 'juris', g: 'fonte', l: 'Faltou jurisprudência', short: 'Jurisprudência', fix: 'Leia as súmulas e os julgados citados nos comentários e leve as teses para o Anki.' },
  { v: 'teoria', g: 'conteudo', l: 'Não entendi a teoria', short: 'Teoria', fix: 'Volte ao ponto no PDF (ou numa aula curta) antes de fazer mais questões.' },
  { v: 'memoria', g: 'conteudo', l: 'Eu sabia, mas esqueci', short: 'Esquecimento', fix: 'Crie cartões no Anki e não pule a próxima revisão deste assunto.' },
  { v: 'leitura', g: 'questao', l: 'Li errado', short: 'Leitura', fix: 'Leia o comando antes das alternativas e marque o que a questão pede (“exceto”, “incorreta”).' },
  { v: 'pegadinha', g: 'questao', l: 'Caí na pegadinha', short: 'Pegadinha', fix: 'Desconfie de palavras absolutas (sempre, nunca, somente) e anote a troca que enganou você.' },
  { v: 'atencao', g: 'questao', l: 'Li errado ou pegadinha (registro antigo)', short: 'Leitura ou pegadinha', fix: 'Resolva mais devagar, marcando o comando da questão e as palavras absolutas.', old: true },
]
export const CAUSE = Object.fromEntries(CAUSES.map((c) => [c.v, c])) as Record<ErrorCause, (typeof CAUSES)[number]>

export const sumErrors = (e?: StudyLog['errors']) => Object.values(e ?? {}).reduce((a, n) => a + (n ?? 0), 0)

/** minutos previstos de uma revisão */
export const reviewMinutes = (r: Review, rt: Routine) => (r.bulletinId ? rt.bulletinReviewMin : r.kind === 'erros' ? rt.shortMin : r.kind === 'questoes' ? rt.questionsMin : rt.reviewMin)

/** questões que cabem no tempo, a 2 minutos cada: 15 em meia hora */
export const questionsIn = (min: number) => Math.max(1, Math.round(min / 2))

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
  /** questões erradas que ela ainda não acertou ao refazer */
  count: number
  causes: Partial<Record<ErrorCause, number>>
  /** erros sem motivo marcado */
  unclassified: number
  lastDate: string
}

const byTime = (a: StudyLog, b: StudyLog) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt ?? a.updatedAt) - (b.createdAt ?? b.updatedAt))

/**
 * Erros que ainda não foram acertados, por assunto. Erro refeito e acertado sai; refeito e errado de novo
 * fica para a próxima revisão; o que ela não refez também fica.
 */
function collectErrors(logs: StudyLog[], t: string): Map<string, PendingError> {
  const out = new Map<string, PendingError>()
  for (const l of logs.filter((x) => !x.deleted && x.date <= t).sort(byTime)) {
    const key = l.topicId ?? 'disciplina:' + l.subjectId
    // as sessões do antigo caderno refaziam o assunto inteiro
    if (l.routine === 'erros' && !l.redo) out.delete(key)
    let e = out.get(key)
    if (e && l.redo?.total) {
      // as refeitas saem da conta; as erradas de novo voltam logo abaixo, com o motivo de agora
      const causes = { ...e.causes }
      let n = Math.min(e.count, l.redo.total)
      const count = e.count - n
      const free = Math.min(n, e.unclassified)
      n -= free
      for (const [c, v] of (Object.entries(causes) as [ErrorCause, number][]).sort((a, b) => b[1] - a[1])) {
        const x = Math.min(n, v)
        n -= x
        if (v > x) causes[c] = v - x
        else delete causes[c]
      }
      e = { ...e, count, causes, unclassified: e.unclassified - free }
      if (count > 0) out.set(key, e)
      else out.delete(key)
    }
    const wrong = l.qTotal - l.qRight
    if (wrong <= 0) continue
    const cur = out.get(key)
    const next: PendingError = cur ? { ...cur, causes: { ...cur.causes } } : { key, topicId: l.topicId, subjectId: l.subjectId, count: 0, causes: {}, unclassified: 0, lastDate: l.date }
    next.count += wrong
    next.lastDate = l.date
    for (const [c, n] of Object.entries(l.errors ?? {}) as [ErrorCause, number][]) next.causes[c] = (next.causes[c] ?? 0) + n
    next.unclassified += Math.max(0, wrong - sumErrors(l.errors))
    out.set(key, next)
  }
  return out
}

let cache: { logs: Data['logs']; t: string; map: Map<string, PendingError> } | null = null
/** erros a refazer, pelo id do tópico ('disciplina:<id>' quando o estudo não tem tópico). Vale para todos os planos. */
export function openErrors(logs: Data['logs'], t: string): Map<string, PendingError> {
  if (cache?.logs !== logs || cache.t !== t) cache = { logs, t, map: collectErrors(Object.values(logs ?? {}), t) }
  return cache.map
}

/** questões erradas por assunto num conjunto de estudos, dos que têm mais erros para os que têm menos */
export function errorsByTopic(logs: StudyLog[]): (PendingError & { total: number })[] {
  const out = new Map<string, PendingError & { total: number }>()
  for (const l of [...logs].filter((x) => !x.deleted && x.qTotal > 0).sort(byTime)) {
    const key = l.topicId ?? 'disciplina:' + l.subjectId
    const e = out.get(key) ?? { key, topicId: l.topicId, subjectId: l.subjectId, count: 0, total: 0, causes: {}, unclassified: 0, lastDate: '' }
    const wrong = Math.max(0, l.qTotal - l.qRight)
    e.total += l.qTotal
    e.count += wrong
    if (wrong) e.lastDate = l.date
    for (const [c, n] of Object.entries(l.errors ?? {}) as [ErrorCause, number][]) e.causes[c] = (e.causes[c] ?? 0) + n
    e.unclassified += Math.max(0, wrong - sumErrors(l.errors))
    out.set(key, e)
  }
  return [...out.values()].filter((e) => e.count > 0).sort((a, b) => b.count - a.count || (a.lastDate < b.lastDate ? 1 : -1))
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

export interface GroupShare {
  v: CauseGroup
  l: string
  n: number
  pct: number
  /** diferença, em pontos, para o período anterior; null = poucos erros marcados para comparar */
  delta: number | null
  causes: CauseSummary['causes']
}

/** com menos erros marcados que isso, a % ainda muda muito */
export const MIN_CLASSIFIED = 10

/** os motivos reunidos em três origens, na ordem fixa de CAUSE_GROUPS */
export function causeGroups(sum: CauseSummary, before?: CauseSummary): GroupShare[] {
  const of = (x: CauseSummary, g: CauseGroup) => x.causes.filter((c) => CAUSE[c.v].g === g)
  const share = (x: CauseSummary, g: CauseGroup) => (x.classified ? (100 * of(x, g).reduce((a, c) => a + c.n, 0)) / x.classified : 0)
  const compare = !!before && before.classified >= MIN_CLASSIFIED && sum.classified >= MIN_CLASSIFIED
  return CAUSE_GROUPS.map((g) => ({
    ...g,
    n: of(sum, g.v).reduce((a, c) => a + c.n, 0),
    pct: Math.round(share(sum, g.v)),
    delta: compare ? Math.round(share(sum, g.v) - share(before, g.v)) : null,
    causes: of(sum, g.v),
  }))
}

/** questões erradas por disciplina, das que têm mais erros para as que têm menos */
export function errorsBySubject(logs: StudyLog[]): (CauseSummary & { subjectId: ID; total: number })[] {
  const by = new Map<ID, StudyLog[]>()
  for (const l of logs) if (!l.deleted && l.qTotal > 0) by.set(l.subjectId, [...(by.get(l.subjectId) ?? []), l])
  return [...by]
    .map(([subjectId, ls]) => ({ subjectId, total: ls.reduce((a, l) => a + l.qTotal, 0), ...causeSummary(ls) }))
    .filter((x) => x.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total)
}

/** erros deste registro ainda sem motivo */
export const unmarked = (l: StudyLog) => Math.max(0, l.qTotal - l.qRight - sumErrors(l.errors))

export interface DayPlan {
  /** limite do dia, em minutos */
  limit: number
  /** já estudado hoje */
  used: number
  /** soma do que foi escolhido para o resto do dia */
  planned: number
  special: { kind: 'simulado'; minutes: number }[]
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

/** simulado marcado para o dia `d` */
function specialsOn(d: string, logs: StudyLog[], rt: Routine): DayPlan['special'] {
  const dow = parseISO(d).getDay()
  const out: DayPlan['special'] = []
  // simulado feito em outro dia da semana dispensa o do dia marcado
  if (rt.mockDay === dow && !logs.some((l) => l.routine === 'simulado' && l.date > addDays(d, -6) && l.date <= d)) out.push({ kind: 'simulado', minutes: rt.mockMin })
  return out
}

/**
 * Tempo livre para metas em cada dia a partir de `t`: o limite do dia menos o simulado,
 * o que já foi estudado hoje e as revisões pendentes. Revisão que não cabe no dia (ou cai na folga)
 * ocupa o próximo dia de estudo. `reviews` = todas as pendentes, atrasadas e futuras.
 */
export function freeTime(data: Data, t: string, input: { reviews: Review[]; logs: StudyLog[] }): (date: string) => number {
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
      const special = specialsOn(next, logs, rt).reduce((a, s) => a + s.minutes, 0)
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
export function planDay(data: Data, t: string, input: { goals: Goal[]; reviews: Review[]; logs: StudyLog[]; plan: Plan | null }): DayPlan {
  const rt = routineOf(data.settings)
  const limit = rulesOf(data.settings).capacity
  const logs = input.logs.filter((l) => !l.deleted)
  const used = usedOn(data, t, logs, rt)
  const special = specialsOn(t, logs, rt)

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
