import { describe, expect, it } from 'vitest'
import type { StudyLog } from '../types'
import { bestStreak, byWeekday, lastWeeks, minutesByDay, monthsOfYear, runs } from './consistency'

const log = (date: string, minutes: number, qTotal = 0): StudyLog => ({ id: date + minutes, updatedAt: 0, date, subjectId: 's', topicId: null, minutes, type: 'teoria', qRight: 0, qTotal, pages: 0, note: '' })
const studied = minutesByDay([log('2026-12-01', 60), log('2026-12-02', 30), log('2026-12-02', 30), log('2026-12-03', 0, 10), log('2026-12-05', 90), log('2026-11-30', 0)])

describe('constância', () => {
  it('conta dias com tempo ou questões', () => {
    expect([...studied.keys()].sort()).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'])
    expect(studied.get('2026-12-02')).toBe(60)
  })
  it('sequências e intervalos', () => {
    expect(runs(studied, '2026-11-30', '2026-12-05').map((r) => [r.studying, r.days])).toEqual([[false, 1], [true, 3], [false, 1], [true, 1]])
    expect(bestStreak(studied)).toBe(3)
  })
  it('meses, semanas e dias da semana', () => {
    expect(monthsOfYear(studied, 2026)[11]).toEqual({ month: 11, days: 4, minutes: 210 })
    const w = lastWeeks(studied, [], '2026-12-06', 2)
    expect(w[0]).toMatchObject({ start: '2026-11-30', days: 4, minutes: 210 })
    expect(byWeekday(studied, '2026-11-30', '2026-12-06')[2]).toEqual({ minutes: 60, days: 1, total: 1 })
  })
})

describe('marcas da faixa de constância', () => {
  it('✓ nos dias estudados, ✗ nos dias sem estudo depois do primeiro, vazio antes e hoje', async () => {
    const { dayMarks } = await import('./consistency')
    // 2026-12-04 é sexta, 2026-12-06 é domingo (folga)
    const m = dayMarks(studied, '2026-12-07', 9, [0]).map((d) => d.mark)
    expect(m).toEqual(['none', 'none', 'ok', 'ok', 'ok', 'miss', 'ok', 'rest', 'none'])
  })
})
