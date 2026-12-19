import { describe, expect, it } from 'vitest'
import type { Goal, Settings, StudyLog } from '../types'
import { DEFAULT_QPH, questionsPerHour, weeklyTargets } from './weekly'

const settings: Settings = { updatedAt: 0, reviewIntervals: [1], weeklyGoalMin: 28 * 60, weeklyQuestionsGoal: 300 }
const goal = (date: string, minutes: number, kind: Goal['kind'] = 'estudo'): Goal => ({ id: date + kind + minutes, updatedAt: 0, date, order: 0, kind, title: '', subjectId: null, topicId: null, minutes, note: '' })
const log = (date: string, minutes: number, qTotal: number): StudyLog => ({ id: date + minutes, updatedAt: 0, date, subjectId: 's', topicId: null, minutes, type: 'questoes', qRight: 0, qTotal, pages: 0, note: '' })

describe('metas da semana', () => {
  it('questões por hora vem do histórico recente, com padrão sem histórico', () => {
    expect(questionsPerHour([], '2026-12-21')).toEqual({ qph: DEFAULT_QPH, fromHistory: false })
    expect(questionsPerHour([log('2026-12-10', 60, 40), log('2026-12-11', 60, 20), log('2026-10-01', 60, 500)], '2026-12-21')).toEqual({ qph: 30, fromHistory: true })
  })
  it('automático soma as metas da semana e estima as questões', () => {
    const goals = [goal('2026-12-21', 60), goal('2026-12-21', 75, 'questoes'), goal('2026-12-27', 75, 'questoes'), goal('2026-12-28', 600)]
    const t = weeklyTargets(settings, goals, [log('2026-12-10', 60, 40)], '2026-12-21', '2026-12-21')
    expect(t.minutes).toBe(210)
    expect(t.questionMin).toBe(150)
    expect(t.questions).toBe(Math.round((150 / 60) * 40 / 5) * 5)
  })
  it('sem metas na semana ou no modo manual, usa os valores manuais', () => {
    expect(weeklyTargets(settings, [], [], '2026-12-21', '2026-12-21')).toMatchObject({ minutes: 28 * 60, questions: 300, hasPlan: false })
    expect(weeklyTargets({ ...settings, weeklyGoalMode: 'manual' }, [goal('2026-12-21', 60)], [], '2026-12-21', '2026-12-21')).toMatchObject({ minutes: 28 * 60, questions: 300 })
  })
})
