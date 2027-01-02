import { describe, expect, it } from 'vitest'
import { buildNucleus, eligible, nucleusContent, nucleusName, nucleusRoute, syncNucleus } from './nucleus'
import { PAUSA_NUCLEO } from './fixes'
import type { Data, Plan } from '../types'

const mk = (id: string, relevance: Record<string, number>, more: Partial<Plan> = {}): Plan => ({
  id, updatedAt: 0, name: id, org: '', role: '', color: '', createdAt: '2026-12-31', relevance,
  subjects: [{ subjectId: 's', topicIds: Object.keys(relevance), weight: 1, knowledge: 3 }], ...more,
})
const world = (...plans: Plan[]): Data => ({
  subjects: { s: { id: 's', updatedAt: 0, name: 'S', color: '' } },
  topics: Object.fromEntries(['a', 'b', 'c', 'd', 'x', 'pai', 'filho'].map((id, order) => [id, { id, updatedAt: 0, subjectId: 's', parentId: id === 'filho' ? 'pai' : null, title: id, order }])),
  plans: Object.fromEntries(plans.map((p) => [p.id, p])),
  logs: {}, reviews: {}, cycles: {}, events: {}, goals: {}, bulletins: {}, devices: {}, challenges: {}, dayTemplates: {}, routineDays: {}, activities: {},
  settings: { updatedAt: 0, reviewIntervals: [1, 7], weeklyGoalMin: 0, weeklyQuestionsGoal: 0 },
})
const A = () => mk('A', { a: 80, b: 15, c: 5 })
const B = () => mk('B', { b: 5, d: 90, c: 5 })
const cfg = { from: ['A', 'B'], scope: 'tudo' as const, start: '2027-04-01', end: '2027-07-25' }
const ids = (p: Pick<Plan, 'subjects'>) => p.subjects.flatMap((s) => s.topicIds).sort().join('')
const create = (d: Data, c: Parameters<typeof buildNucleus>[1] = cfg): Plan => (d.plans.N = { ...mk('N', {}), ...buildNucleus(d, c)! })

describe('conteúdo do núcleo', () => {
  it('cada alcance junta o que promete', () => {
    const d = world(A(), B())
    const at = (s: 'cobrados' | 'equilibrado' | 'tudo') => ids(nucleusContent(d, [d.plans.A, d.plans.B], s))
    expect([at('cobrados'), at('equilibrado'), at('tudo')]).toEqual(['ad', 'abcd', 'abcd'])
    d.plans.A = mk('A', { a: 80, b: 15, c: 5, x: 0 })
    expect([at('equilibrado'), at('tudo')]).toEqual(['abcd', 'abcdx'])
  })
  it('a relevância é a média das provas, mesmo quando os totais são diferentes', () => {
    const d = world(A(), mk('B', { b: 2, d: 8 }))
    expect(nucleusContent(d, [d.plans.A, d.plans.B], 'tudo').relevance).toEqual({ a: 40, b: 17.5, c: 2.5, d: 40 })
  })
  it('subtópico é comum quando o outro plano tem o tópico-pai, e o pai entra junto', () => {
    const d = world(mk('A', { a: 90, pai: 10 }), mk('B', { d: 90, filho: 10 }))
    expect(Object.keys(nucleusContent(d, [d.plans.A, d.plans.B], 'equilibrado').relevance).sort()).toEqual(['a', 'd', 'filho', 'pai'])
  })
})

describe('núcleo vivo', () => {
  it('sem mudança nos planos, não refaz nada', () => {
    const d = world(A(), B())
    expect(syncNucleus(d, create(d))).toBeNull()
  })
  it('segue a relevância e o edital dos planos de origem', () => {
    const d = world(A(), B())
    const n = create(d)
    d.plans.B = mk('B', { d: 50, x: 50 })
    const next = syncNucleus(d, n)!
    expect(ids(next)).toBe('abcdx')
    expect(next.relevance!.x).toBe(25)
    expect(syncNucleus(d, next)).toBeNull()
  })
  it('mantém o que ela tirou, incluiu e editou', () => {
    const d = world(A(), B())
    const n = create(d)
    n.subjects = [{ ...n.subjects[0], topicIds: ['b', 'c', 'd', 'x'] }]
    n.relevance = { ...n.relevance, b: 33 }
    d.plans.B = mk('B', { b: 10, d: 90 })
    const next = syncNucleus(d, n)!
    expect(ids(next)).toBe('bcdx')
    expect(next.relevance).toEqual({ b: 33, c: 2.5, d: 45 })
    d.plans.B = B()
    expect(ids(syncNucleus(d, next)!)).toBe('bcdx')
  })
  it('para de acompanhar quando é encerrado ou quando um plano de origem é apagado', () => {
    const d = world(A(), B())
    const n = create(d)
    d.plans.A = mk('A', { a: 100 })
    expect(syncNucleus(d, { ...n, archived: true })).toBeNull()
    d.plans.A.deleted = true
    expect(syncNucleus(d, n)).toBeNull()
  })
  it('avisa que o cronograma ficou velho só quando já existe um', () => {
    const d = world(A(), B())
    const n = create(d)
    d.plans.A = mk('A', { a: 100 })
    expect(syncNucleus(d, n)!.nucleus!.stale).toBeUndefined()
    const routed = { ...n, route: {} as Plan['route'] }
    expect(syncNucleus(d, routed)!.nucleus!.stale).toBe(true)
    d.plans.A = A()
    expect(buildNucleus(d, cfg, routed)!.nucleus!.stale).toBeUndefined()
    expect(buildNucleus(d, { ...cfg, end: '2027-08-01' }, routed)!.nucleus!.stale).toBe(true)
  })
})

describe('escolha e período', () => {
  it('núcleos, a média antiga e planos sem análise não podem ser conciliados', () => {
    const d = world(A(), B(), mk(PAUSA_NUCLEO.planId, { a: 1 }), mk('vazio', {}))
    create(d)
    expect(eligible(d).map((p) => p.id)).toEqual(['A', 'B'])
  })
  it('o nome traz as siglas e o ano do fim', () => {
    const p = (name: string) => ({ ...A(), name })
    expect(nucleusName([p('AU — Advogado da União'), p('PF — Procurador Federal'), p('ENAM 2027')], '2030-05-01')).toBe('Núcleo Jurídico AU, PF e ENAM 2030')
  })
  it('a rota fica dentro do período, com a última semana para revisões', () => {
    const d = world(A(), B())
    const n = create(d)
    expect(nucleusRoute(d, n, '2027-01-01')).toMatchObject({ start: '2027-04-01', cfg: { kind: 'expressa', until: '2027-07-18' } })
    expect(nucleusRoute(d, n, '2027-05-01')!.start).toBe('2027-05-01')
    expect(nucleusRoute(d, n, '2027-07-25')).toBeNull()
  })
})
