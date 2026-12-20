// Horário dos registros de estudo no calendário. Arquivo puro.
import type { StudyLog } from '../types'
import { pad, toISO } from './date'

/** Hora em que o estudo foi registrado, se for do mesmo dia do estudo (senão vai para "dia inteiro"). */
export function logEnd(l: StudyLog): number | null {
  if (!l.createdAt) return null
  const d = new Date(l.createdAt)
  if (toISO(d) !== l.date) return null
  return d.getHours() * 60 + d.getMinutes()
}

export const hm = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(Math.round(min % 60))}`
