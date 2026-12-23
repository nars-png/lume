import type { Goal, ID, Settings } from '../types'
import { addDays, parseISO } from './date'

export const DEFAULT_GOAL_DAY_MIN = 180

export interface GoalRules {
  /** minutos de metas que cabem num dia */
  capacity: number
  /** dias da semana sem estudo, 0 = domingo */
  restDays: number[]
  /** hoje: metas de antes disso são atrasadas e ganham prioridade ao serem remarcadas */
  today?: string
  /** minutos livres para metas no dia, já descontadas as revisões (ver freeTime em routine.ts); sem isso vale `capacity` */
  free?: (date: string) => number
}

export function rulesOf(s: Settings): GoalRules {
  return { capacity: s.goalDayMin && s.goalDayMin > 0 ? s.goalDayMin : DEFAULT_GOAL_DAY_MIN, restDays: s.restDays ?? [] }
}

export const isStudyDay = (date: string, restDays: number[]) => restDays.length >= 7 || !restDays.includes(parseISO(date).getDay())

/** o próprio dia, se for de estudo, ou o próximo dia de estudo */
export function studyDayFrom(date: string, restDays: number[]): string {
  let d = date
  for (let i = 0; i < 7 && !isStudyDay(d, restDays); i++) d = addDays(d, 1)
  return d
}

/** próximo dia de estudo depois de `date` */
export const nextStudyDay = (date: string, restDays: number[]) => studyDayFrom(addDays(date, 1), restDays)

/** avança n dias de estudo (n pode ser 0: só ajusta para um dia de estudo) */
export function addStudyDays(date: string, n: number, restDays: number[]): string {
  let d = studyDayFrom(date, restDays)
  for (let i = 0; i < n; i++) d = nextStudyDay(d, restDays)
  return d
}

export const byDateOrder = (a: Goal, b: Goal) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order)

export const isPending = (g: Goal) => !g.deleted && !g.done

/**
 * Escada de prioridade das metas, pedida pela Ariana: revisão (0) > conteúdo atrasado e remarcado (1) >
 * conteúdo novo ou adiado (2). As revisões espaçadas vêm antes de todas, descontadas do tempo do dia.
 */
export const goalTier = (g: Goal) => (g.kind === 'revisao' ? 0 : g.lateFrom ? 1 : 2)

/** pela escada; entre as atrasadas, a mais antiga primeiro. O resto fica na ordem em que estava. */
export const byPriority = (a: Goal, b: Goal) => {
  const t = goalTier(a) - goalTier(b)
  if (t || goalTier(a) !== 1 || a.lateFrom === b.lateFrom) return t
  return a.lateFrom! < b.lateFrom! ? -1 : 1
}

export type Change = { date: string; order: number; lateFrom?: string }
export type Changes = Record<ID, Change>

/**
 * Remarca as metas `movedIds` para `target` (ou o próximo dia de estudo a partir dele).
 * Cada dia é preenchido pela escada de prioridade (goalTier) até acabar o tempo livre dele; o que não
 * couber passa para o próximo dia de estudo, e assim por diante, até sobrar folga.
 * Uma meta atrasada guarda o dia original em `lateFrom` e continua na frente do conteúdo novo
 * mesmo que seja remarcada de novo. Metas cumpridas não se movem.
 * Devolve só as metas que mudaram de data ou posição.
 */
export function reschedule(goals: Goal[], movedIds: ID[], target: string, rules: GoalRules): Changes {
  const moved = new Set(movedIds)
  const pending = goals.filter(isPending)
  let carry = pending
    .filter((g) => moved.has(g.id))
    .sort(byDateOrder)
    .map((g) => (rules.today && g.date < rules.today && !g.lateFrom ? { ...g, lateFrom: g.date } : g))
  if (!carry.length) return {}
  const byDay = new Map<string, Goal[]>()
  for (const g of pending) {
    if (moved.has(g.id)) continue
    const l = byDay.get(g.date) ?? []
    l.push(g)
    byDay.set(g.date, l)
  }
  const out: Changes = {}
  let d = studyDayFrom(target, rules.restDays)
  for (let guard = 0; carry.length && guard < 5000; guard++) {
    const existing = (byDay.get(d) ?? []).sort((a, b) => a.order - b.order)
    const free = rules.free ? rules.free(d) : rules.capacity
    const queue = [...carry, ...existing].sort(byPriority)
    const keep: Goal[] = []
    const over: Goal[] = []
    let used = 0
    for (const g of queue) {
      // meta maior que um dia inteiro nunca caberia: fica sozinha num dia com pelo menos metade do tempo livre
      const oversize = !keep.length && g.minutes > rules.capacity && free >= rules.capacity / 2
      if (!over.length && (used + g.minutes <= free || oversize)) {
        keep.push(g)
        used += g.minutes
      } else over.push(g)
    }
    keep.forEach((g, i) => {
      if (g.date !== d || g.order !== i) out[g.id] = { date: d, order: i, ...(g.lateFrom ? { lateFrom: g.lateFrom } : {}) }
    })
    carry = over
    const nd = nextStudyDay(d, rules.restDays)
    // metas que ficaram em dias de folga no caminho entram na fila do próximo dia de estudo
    if (carry.length) for (let x = addDays(d, 1); x < nd; x = addDays(x, 1)) carry.push(...(byDay.get(x) ?? []).sort((a, b) => a.order - b.order))
    d = nd
  }
  return out
}

/** Empurra todas as metas pendentes a partir de `from` em n dias de estudo, mantendo a forma do cronograma. */
export function pushSchedule(goals: Goal[], from: string, n: number, rules: GoalRules): Changes {
  const out: Changes = {}
  if (n <= 0) return out
  for (const g of goals) {
    if (!isPending(g) || g.date < from) continue
    const date = addStudyDays(g.date, n, rules.restDays)
    if (date !== g.date) out[g.id] = { date, order: g.order }
  }
  return out
}

export const overdueGoals = (goals: Goal[], today: string) => goals.filter((g) => isPending(g) && g.date < today).sort(byDateOrder)
