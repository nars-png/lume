import type { Goal, Settings, StudyLog } from '../types'
import { addDays } from './date'

/** questões por hora usadas enquanto não há histórico suficiente */
export const DEFAULT_QPH = 30
/** dias de histórico considerados para questões por hora */
export const QPH_WINDOW_DAYS = 28

export interface WeeklyTargets {
  mode: 'auto' | 'manual'
  /** minutos de estudo na semana (0 = sem meta) */
  minutes: number
  /** questões na semana (0 = sem meta) */
  questions: number
  /** no modo automático: há metas no calendário nesta semana */
  hasPlan: boolean
  /** questões por hora usadas no cálculo */
  qph: number
  /** qph veio do histórico (false = estimativa padrão) */
  qphFromHistory: boolean
  /** minutos planejados de metas de questões na semana */
  questionMin: number
  /** questionMin veio de metas do tipo questões (false = metade do tempo planejado) */
  questionFromGoals: boolean
}

/** questões por hora nos registros de questões dos últimos dias */
export function questionsPerHour(logs: StudyLog[], today: string): { qph: number; fromHistory: boolean } {
  const from = addDays(today, -QPH_WINDOW_DAYS)
  let q = 0
  let min = 0
  for (const l of logs) {
    if (l.deleted || l.date < from || l.date > today || !l.qTotal || !l.minutes) continue
    q += l.qTotal
    min += l.minutes
  }
  if (q < 20 || min < 30) return { qph: DEFAULT_QPH, fromHistory: false }
  return { qph: Math.round((q / min) * 60), fromHistory: true }
}

/**
 * Metas da semana. Automático: horas = soma das metas do calendário da semana;
 * questões = tempo das metas de questões (ou, sem elas, metade do tempo planejado) × questões por hora.
 * Manual: valores dos Ajustes. Sem metas na semana, o automático usa os valores manuais.
 */
export function weeklyTargets(settings: Settings, goals: Goal[], logs: StudyLog[], weekStart: string, today: string): WeeklyTargets {
  const mode = settings.weeklyGoalMode ?? 'auto'
  const end = addDays(weekStart, 6)
  const week = goals.filter((g) => !g.deleted && g.date >= weekStart && g.date <= end)
  const planned = week.reduce((a, g) => a + g.minutes, 0)
  const qMinGoals = week.filter((g) => g.kind === 'questoes').reduce((a, g) => a + g.minutes, 0)
  const questionMin = qMinGoals || Math.round(planned / 2)
  const { qph, fromHistory } = questionsPerHour(logs, today)
  const manual = { minutes: settings.weeklyGoalMin, questions: settings.weeklyQuestionsGoal }
  const base = { mode, hasPlan: planned > 0, qph, qphFromHistory: fromHistory, questionMin, questionFromGoals: qMinGoals > 0 }
  if (mode === 'manual' || !planned) return { ...base, ...manual }
  return { ...base, minutes: planned, questions: Math.round((questionMin / 60) * qph / 5) * 5 }
}
