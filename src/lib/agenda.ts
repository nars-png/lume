// Posições dos itens na grade de horas (visões Semana e Dia do calendário). Arquivo puro.
import type { CalEvent, StudyLog } from '../types'
import { pad, toISO } from './date'
import { minutesOf } from './reminders'

export interface Slot<T> {
  item: T
  /** minutos desde 00:00 */
  start: number
  end: number
  lane: number
  lanes: number
}

/** Hora em que o estudo foi registrado, se for do mesmo dia do estudo (senão vai para "dia inteiro"). */
export function logEnd(l: StudyLog): number | null {
  if (!l.createdAt) return null
  const d = new Date(l.createdAt)
  if (toISO(d) !== l.date) return null
  return d.getHours() * 60 + d.getMinutes()
}

export const hm = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(Math.round(min % 60))}`

/** Estudo: termina na hora do registro e começa `minutes` antes. Lembrete: bloco de 30 min. */
export function daySlots(logs: StudyLog[], events: CalEvent[]): Slot<{ log?: StudyLog; event?: CalEvent }>[] {
  const raw: { item: { log?: StudyLog; event?: CalEvent }; start: number; end: number }[] = []
  for (const l of logs) {
    const end = logEnd(l)
    if (end == null) continue
    raw.push({ item: { log: l }, start: Math.max(0, end - Math.max(l.minutes, 0)), end })
  }
  for (const e of events) if (e.time) raw.push({ item: { event: e }, start: minutesOf(e.time), end: minutesOf(e.time) + 30 })
  raw.forEach((r) => (r.end = Math.min(1440, Math.max(r.end, r.start + 25))))
  raw.sort((a, b) => a.start - b.start || b.end - a.end)
  // faixas lado a lado para itens que se sobrepõem
  const out: Slot<{ log?: StudyLog; event?: CalEvent }>[] = []
  let group: Slot<{ log?: StudyLog; event?: CalEvent }>[] = []
  let groupEnd = -1
  const flush = () => {
    const n = Math.max(1, ...group.map((g) => g.lane + 1))
    group.forEach((g) => (g.lanes = n))
    out.push(...group)
    group = []
  }
  for (const r of raw) {
    if (r.start >= groupEnd && group.length) flush()
    const laneEnds: number[] = []
    group.forEach((g) => (laneEnds[g.lane] = Math.max(laneEnds[g.lane] ?? 0, g.end)))
    let lane = laneEnds.findIndex((e) => e <= r.start)
    if (lane < 0) lane = laneEnds.length
    group.push({ ...r, lane, lanes: 1 })
    groupEnd = Math.max(groupEnd, r.end)
  }
  if (group.length) flush()
  return out
}
