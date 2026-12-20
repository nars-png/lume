import { describe, expect, it } from 'vitest'
import type { StudyLog } from '../types'
import { logEnd } from './agenda'

const at = (date: string, h: number, m: number) => new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h, m).getTime()
const log = (id: string, date: string, minutes: number, createdAt?: number): StudyLog => ({ id, updatedAt: 0, date, subjectId: 's', topicId: null, minutes, type: 'teoria', qRight: 0, qTotal: 0, pages: 0, note: '', createdAt })

describe('agenda do dia', () => {
  it('estudo termina na hora do registro; registro de outro dia fica sem horário', () => {
    expect(logEnd(log('a', '2026-12-20', 60, at('2026-12-20', 15, 30)))).toBe(930)
    expect(logEnd(log('b', '2026-12-19', 60, at('2026-12-20', 9, 0)))).toBeNull()
    expect(logEnd(log('c', '2026-12-20', 60))).toBeNull()
  })
})
