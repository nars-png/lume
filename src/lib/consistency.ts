import type { Goal, StudyLog } from '../types'
import { addDays, diffDays, parseISO, startOfWeek } from './date'

/** minutos estudados por dia (conta o dia com tempo ou questões registradas) */
export function minutesByDay(logs: StudyLog[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of logs) {
    if (l.deleted || (l.minutes <= 0 && l.qTotal <= 0)) continue
    m.set(l.date, (m.get(l.date) ?? 0) + Math.max(0, l.minutes))
  }
  return m
}

export interface Run {
  start: string
  end: string
  days: number
  studying: boolean
}

/** sequências de dias estudados e intervalos sem estudo entre `from` e `to` (inclusive) */
export function runs(studied: Map<string, number>, from: string, to: string): Run[] {
  const out: Run[] = []
  if (from > to) return out
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const s = studied.has(d)
    const last = out[out.length - 1]
    if (last && last.studying === s) {
      last.end = d
      last.days++
    } else out.push({ start: d, end: d, days: 1, studying: s })
  }
  return out
}

export function bestStreak(studied: Map<string, number>): number {
  const days = [...studied.keys()].sort()
  let best = 0
  let cur = 0
  let prev = ''
  for (const d of days) {
    cur = prev && diffDays(d, prev) === 1 ? cur + 1 : 1
    best = Math.max(best, cur)
    prev = d
  }
  return best
}

export interface MonthStat {
  month: number
  days: number
  minutes: number
}

export function monthsOfYear(studied: Map<string, number>, year: number): MonthStat[] {
  const out = Array.from({ length: 12 }, (_, month) => ({ month, days: 0, minutes: 0 }))
  for (const [d, min] of studied) {
    if (!d.startsWith(String(year))) continue
    const m = out[parseISO(d).getMonth()]
    m.days++
    m.minutes += min
  }
  return out
}

export interface WeekStat {
  start: string
  days: number
  minutes: number
  goalsDone: number
  goalsTotal: number
}

/** últimas n semanas (segunda a domingo), da mais recente para a mais antiga */
export function lastWeeks(studied: Map<string, number>, goals: Goal[], today: string, n: number): WeekStat[] {
  const out: WeekStat[] = []
  let start = startOfWeek(today)
  for (let i = 0; i < n; i++, start = addDays(start, -7)) {
    const end = addDays(start, 6)
    let days = 0
    let minutes = 0
    for (let d = start; d <= end && d <= today; d = addDays(d, 1)) {
      if (studied.has(d)) {
        days++
        minutes += studied.get(d)!
      }
    }
    const wg = goals.filter((g) => !g.deleted && g.date >= start && g.date <= end)
    out.push({ start, days, minutes, goalsDone: wg.filter((g) => g.done).length, goalsTotal: wg.length })
  }
  return out
}

/** minutos e dias estudados por dia da semana (0 = domingo) no período */
export function byWeekday(studied: Map<string, number>, from: string, to: string) {
  const out = Array.from({ length: 7 }, () => ({ minutes: 0, days: 0, total: 0 }))
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const w = out[parseISO(d).getDay()]
    w.total++
    if (studied.has(d)) {
      w.days++
      w.minutes += studied.get(d)!
    }
  }
  return out
}

export type DayMark = 'ok' | 'miss' | 'rest' | 'none'

/** Marca de cada dia na faixa de constância: ✓ estudou, ✗ faltou (depois do primeiro estudo),
 * folga (dia de descanso sem estudo) ou vazio (antes de começar, ou hoje ainda sem estudo). */
export function dayMarks(studied: Map<string, number>, t: string, n: number, restDays: number[] = []): { date: string; mark: DayMark }[] {
  const first = [...studied.keys()].sort()[0]
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(t, i - n + 1)
    let mark: DayMark = 'none'
    if (studied.has(date)) mark = 'ok'
    else if (first && date > first && date < t) mark = restDays.includes(parseISO(date).getDay()) ? 'rest' : 'miss'
    return { date, mark }
  })
}
