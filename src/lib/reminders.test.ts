import { describe, expect, it } from 'vitest'
import type { CalEvent } from '../types'
import { diffMinutes, dueReminders, upcomingReminders } from './reminders'

const ev = (id: string, date: string, time?: string, extra: Partial<CalEvent> = {}): CalEvent => ({ id, updatedAt: 0, date, time, title: id, kind: 'lembrete', notify: true, ...extra })

describe('lembretes', () => {
  it('diferença em minutos atravessa a meia-noite', () => {
    expect(diffMinutes('2026-12-21', '00:10', '2026-12-20', '23:50')).toBe(20)
  })
  it('avisa só os que já chegaram, dentro da janela, ainda não avisados', () => {
    const events = Object.fromEntries(
      [
        ev('agora', '2026-12-20', '14:00'),
        ev('futuro', '2026-12-20', '14:30'),
        ev('velho', '2026-12-20', '10:00'),
        ev('feito', '2026-12-20', '13:50', { done: true }),
        ev('avisado', '2026-12-20', '13:55', { notifiedAt: 1 }),
        ev('sem-aviso', '2026-12-20', '13:58', { notify: false }),
        ev('sem-hora', '2026-12-20'),
      ].map((e) => [e.id, e])
    )
    expect(dueReminders({ events }, '2026-12-20', '14:05').map((e) => e.id)).toEqual(['agora'])
    expect(dueReminders({ events }, '2026-12-20', '14:05', 90, new Set(['agora']))).toEqual([])
  })
  it('próximos: de hoje em diante e lembretes pendentes recentes, por data e hora', () => {
    const list = [ev('b', '2026-12-22', '09:00'), ev('a', '2026-12-22', '08:00'), ev('sem-hora', '2026-12-22'), ev('ontem', '2026-12-19'), ev('ontem-feito', '2026-12-19', undefined, { done: true }), ev('longe', '2027-03-01')]
    expect(upcomingReminders(list, '2026-12-20').map((e) => e.id)).toEqual(['ontem', 'a', 'b', 'sem-hora'])
  })
})
