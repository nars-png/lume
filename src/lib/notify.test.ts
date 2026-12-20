import { describe, expect, it } from 'vitest'
import type { Data, Goal, Review } from '../types'
import { emptyData } from '../store'
import { eveningMessage, localNow, messageFor, morningMessage } from './notify'

const T = '2026-12-21'
const goal = (id: string, p: Partial<Goal> = {}): Goal => ({ id, updatedAt: 0, date: T, order: 0, kind: 'estudo', title: '', subjectId: 's1', topicId: null, minutes: 60, note: '', ...p })
const review = (id: string, p: Partial<Review> = {}): Review => ({ id, updatedAt: 0, topicId: 't1', subjectId: 's1', dueDate: T, intervalDays: 1, sourceDate: '2026-12-20', status: 'pendente', ...p })

function data(p: Partial<Data> = {}): Data {
  return {
    ...emptyData(),
    subjects: { s1: { id: 's1', updatedAt: 0, name: 'Direito Constitucional', color: '#000' } },
    topics: { t1: { id: 't1', updatedAt: 0, subjectId: 's1', parentId: null, title: 'Controle de constitucionalidade', order: 0 } },
    ...p,
  }
}

describe('notificações', () => {
  it('resumo do dia lista metas pendentes e revisões', () => {
    const d = data({
      goals: { a: goal('a', { order: 0 }), b: goal('b', { order: 1, title: 'Questões TEC', minutes: 30 }), c: goal('c', { done: true }) },
      reviews: { r: review('r') },
    })
    const m = morningMessage(d, T)!
    expect(m.title).toBe('Hoje: 2 metas (1h30) · 1 revisão')
    expect(m.body).toContain('• Direito Constitucional')
    expect(m.body).toContain('• Questões TEC')
    expect(m.body).toContain('Revisar: Controle de constitucionalidade')
  })

  it('sem nada para hoje não notifica', () => {
    const d = data({ goals: { a: goal('a', { date: '2026-12-22' }) }, reviews: { r: review('r', { dueDate: '2026-12-25' }) } })
    expect(morningMessage(d, T)).toBeNull()
    expect(eveningMessage(d, T)).toBeNull()
  })

  it('lembrete da noite só quando falta algo', () => {
    const done = data({ goals: { a: goal('a', { done: true }) } })
    expect(eveningMessage(done, T)).toBeNull()
    const d = data({ goals: { a: goal('a', { done: true }), b: goal('b', { order: 1 }) }, reviews: { r: review('r') } })
    const m = eveningMessage(d, T)!
    expect(m.title).toBe('Ainda faltam 1 meta e 1 revisão hoje')
    expect(m.body).toContain('1 de 2 metas')
  })

  it('ignora revisão de tópico apagado e conta revisão atrasada uma vez por tópico', () => {
    const d = data({
      reviews: { r1: review('r1', { dueDate: '2026-12-10' }), r2: review('r2', { dueDate: '2026-12-19' }), x: review('x', { topicId: 'gone' }) },
    })
    expect(morningMessage(d, T)!.title).toBe('Hoje: 1 revisão')
  })

  it('usa a hora local do aparelho', () => {
    // 09:10 UTC = 06:10 em Fortaleza (UTC-3)
    const at = new Date('2026-12-21T09:10:00Z')
    expect(localNow('America/Fortaleza', at)).toEqual({ date: T, hour: 6, time: '06:10' })
    const d = data({ goals: { a: goal('a') } })
    expect(messageFor(d, { tz: 'America/Fortaleza', morningHour: 6, eveningHour: 19 }, at)?.tag).toBe('lume-dia')
    expect(messageFor(d, { tz: 'America/Fortaleza', morningHour: 7, eveningHour: 19 }, at)).toBeNull()
    expect(messageFor(d, { tz: 'America/Fortaleza', morningHour: 7, eveningHour: 6 }, at)?.tag).toBe('lume-falta')
  })
})
