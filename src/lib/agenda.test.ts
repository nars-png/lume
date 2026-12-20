import { describe, expect, it } from 'vitest'
import type { CalEvent, StudyLog } from '../types'
import { daySlots, logEnd } from './agenda'

const at = (date: string, h: number, m: number) => new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h, m).getTime()
const log = (id: string, date: string, minutes: number, createdAt?: number): StudyLog => ({ id, updatedAt: 0, date, subjectId: 's', topicId: null, minutes, type: 'teoria', qRight: 0, qTotal: 0, pages: 0, note: '', createdAt })
const ev = (id: string, time?: string): CalEvent => ({ id, updatedAt: 0, date: '2026-12-20', title: id, kind: 'lembrete', time })

describe('agenda do dia', () => {
  it('estudo termina na hora do registro; registro de outro dia fica sem horário', () => {
    expect(logEnd(log('a', '2026-12-20', 60, at('2026-12-20', 15, 30)))).toBe(930)
    expect(logEnd(log('b', '2026-12-19', 60, at('2026-12-20', 9, 0)))).toBeNull()
    expect(logEnd(log('c', '2026-12-20', 60))).toBeNull()
  })
  it('itens sobrepostos ficam lado a lado', () => {
    const s = daySlots([log('a', '2026-12-20', 90, at('2026-12-20', 15, 30)), log('b', '2026-12-20', 30, at('2026-12-20', 20, 0))], [ev('r', '14:30'), ev('sem-hora')])
    const by = Object.fromEntries(s.map((x) => [x.item.log?.id ?? x.item.event?.id, x]))
    expect(by.a).toMatchObject({ start: 840, end: 930, lane: 0, lanes: 2 })
    expect(by.r).toMatchObject({ start: 870, end: 900, lane: 1, lanes: 2 })
    expect(by.b).toMatchObject({ start: 1170, end: 1200, lane: 0, lanes: 1 })
    expect(by['sem-hora']).toBeUndefined()
  })
})
