import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Goal, Plan } from '../types'
import { emptyData, getData, live, useStore } from '../store'
import { goalVisible, holdOf, shiftTo } from './hold'
import { dayAgenda } from './notify'

const T = '2026-12-22'
const goal = (id: string, date: string, p: Partial<Goal> = {}): Goal => ({ id, updatedAt: 0, date, order: 0, kind: 'estudo', title: id, subjectId: null, topicId: null, minutes: 60, note: '', planId: 'p', ...p })
const plan: Plan = { id: 'p', updatedAt: 0, name: 'Núcleo', org: '', role: '', color: '#000', createdAt: '2026-12-19', subjects: [{ subjectId: 's', topicIds: ['t'], weight: 0, knowledge: 3 }] }
const st = () => useStore.getState()
const date = (id: string) => st().goals[id].date

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 22, 12))
  st().replaceData({
    ...emptyData(),
    plans: { p: plan },
    topics: { t: { id: 't', updatedAt: 0, subjectId: 's', parentId: null, title: 'LINDB', order: 0, done: true, doneAt: '2026-12-20' } },
    goals: { feita: goal('feita', '2026-12-20', { done: true }), a: goal('a', '2026-12-21'), b: goal('b', '2026-12-22'), c: goal('c', '2026-12-24'), outro: goal('outro', '2026-12-22', { planId: 'q' }) },
    logs: { l: { id: 'l', updatedAt: 0, date: '2026-12-20', subjectId: 's', topicId: 't', minutes: 75, type: 'questoes', qRight: 8, qTotal: 10, pages: 0, note: '', goalId: 'feita' } },
    cycles: { c: { id: 'c', updatedAt: 0, planId: 'p', items: [], roundStart: '2026-12-19', roundStartTs: 5, rounds: 2 } },
  })
})

describe('pausar e retomar o planejamento', () => {
  it('pausar com data leva as metas para a volta, no mesmo ritmo, e acaba sozinho no dia', () => {
    st().resumePlan('p', { date: '2027-03-01', mode: 'continuar', kind: 'pausa' })
    expect([date('a'), date('b'), date('c')]).toEqual(['2027-03-01', '2027-03-02', '2027-03-04'])
    expect([date('feita'), date('outro')]).toEqual(['2026-12-20', T])
    expect(holdOf(st().plans.p, '2027-02-28')?.kind).toBe('pausa')
    expect(holdOf(st().plans.p, '2027-03-01')).toBeNull()
    expect(st().cycles.c).toMatchObject({ roundStart: '2026-12-19', rounds: 2 })
    expect(dayAgenda(getData(), T).lateGoals).toEqual([])
  })

  it('pausar sem data esconde só as pendentes; continuar hoje traz de volta sem atraso', () => {
    st().holdPlan('p', 'pausa')
    expect(live(st().goals).filter((g) => goalVisible(getData(), g)).map((g) => g.id)).toEqual(['feita', 'outro'])
    expect(dayAgenda(getData(), T).goals.map((g) => g.id)).toEqual(['outro'])
    st().resumePlan('p', { date: T, mode: 'continuar', kind: 'pausa' })
    expect(st().plans.p.hold).toBeUndefined()
    expect([date('a'), date('b'), date('c')]).toEqual([T, '2026-12-23', '2026-12-25'])
  })

  it('recomeçar abre volta nova e mantém o que foi cumprido', () => {
    st().resumePlan('p', { date: '2027-03-01', mode: 'recomecar', kind: 'parada' })
    expect(st().goals.feita.done).toBe(true)
    expect(st().cycles.c).toMatchObject({ roundStart: '2027-03-01', roundStartTs: 0, rounds: 2 })
  })

  it('recomeçar do zero reabre as metas, mas preserva os estudos e só desmarca tópicos se pedido', () => {
    st().resumePlan('p', { date: '2027-03-01', mode: 'recomecar', zero: true, kind: 'parada' })
    expect(st().goals.feita).toMatchObject({ done: false, date: '2027-03-01' })
    expect(date('a')).toBe('2027-03-02')
    expect(st().cycles.c.rounds).toBe(0)
    expect(st().topics.t.done).toBe(true)
    expect(live(st().logs)).toHaveLength(1)
    st().resumePlan('p', { date: T, mode: 'recomecar', zero: true, uncheckTopics: true, kind: 'parada' })
    expect(st().topics.t.done).toBe(false)
  })

  it('encerrar guarda tudo e reabrir devolve as metas', () => {
    st().endPlan('p')
    expect(goalVisible(getData(), st().goals.a)).toBe(false)
    st().resumePlan('p', { date: T, mode: 'continuar', kind: 'pausa' })
    expect(st().plans.p.archived).toBe(false)
    expect(goalVisible(getData(), st().goals.a)).toBe(true)
  })

  it('apagar tira metas pendentes e ciclo e mantém estudos, tópicos e metas cumpridas', () => {
    st().erasePlan('p', false)
    expect(live(st().goals).map((g) => g.id)).toEqual(['feita', 'outro'])
    expect(live(st().cycles)).toHaveLength(0)
    expect(live(st().plans)).toHaveLength(1)
    st().erasePlan('p', true)
    expect(live(st().plans)).toHaveLength(0)
    expect(live(st().logs)).toHaveLength(1)
    expect(st().topics.t.done).toBe(true)
  })

  it('pula os dias de folga e mantém juntas as metas do mesmo dia', () => {
    const gs = [goal('x', '2026-12-21'), goal('y', '2026-12-21', { order: 1 }), goal('z', '2026-12-22')]
    // 28/02/2027 é domingo
    expect(shiftTo(gs, '2027-02-28', [0])).toEqual({ x: { date: '2027-03-01', order: 0 }, y: { date: '2027-03-01', order: 1 }, z: { date: '2027-03-02', order: 0 } })
  })
})
