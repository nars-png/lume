import { beforeEach, describe, expect, it } from 'vitest'
import type { Data, Goal, Plan, Review } from '../types'
import { emptyData, getData, live, useStore } from '../store'
import { canUndoRoute, defaultRoute, intervalsFor, routePreview, routeSteps } from './route'
import { TOPIC_GUIDE } from './topicGuide'
import { TEC_RELEVANCE } from './relevanceData'

const MON = '2027-03-01'
const topic = (id: string, subjectId: string, order: number, p = {}) => ({ id, updatedAt: 0, subjectId, parentId: null, title: id, order, ...p })
const goal = (id: string, p: Partial<Goal> = {}): Goal => ({ id, updatedAt: 0, date: MON, order: 0, kind: 'questoes', title: '', subjectId: 'a', topicId: null, minutes: 60, note: 'Volta 1\nTEC', planId: 'p', ...p })
// disciplina a: a1 pouco, a2 muito, a3 médio · b: b1 muito, b2 nada
const plan: Plan = { id: 'p', updatedAt: 0, name: 'P', org: '', role: '', color: '', createdAt: '', subjects: [{ subjectId: 'a', topicIds: ['a1', 'a2', 'a3'], weight: 0, knowledge: 3 }, { subjectId: 'b', topicIds: ['b1', 'b2'], weight: 0, knowledge: 3 }], relevance: { a1: 5, a2: 40, a3: 20, b1: 30, b2: 0 } }
const base = (p: Partial<Data> = {}): Data => ({
  ...emptyData(),
  subjects: { a: { id: 'a', updatedAt: 0, name: 'A', color: '' }, b: { id: 'b', updatedAt: 0, name: 'B', color: '' } },
  topics: { a1: topic('a1', 'a', 0), a2: topic('a2', 'a', 1), a3: topic('a3', 'a', 2), b1: topic('b1', 'b', 0), b2: topic('b2', 'b', 1) },
  plans: { p: plan },
  ...p,
})
const order = (d: Data, cfg = defaultRoute(d, plan, 'expressa')) => routeSteps(d, d.plans.p, cfg).map((s) => s.topicId)

describe('ordem das rotas', () => {
  it('expressa: prioritários (80%) primeiro, alternando disciplinas; o resto no fim, sem excluir ninguém', () => {
    const d = base()
    const steps = routeSteps(d, plan, defaultRoute(d, plan, 'expressa'))
    expect(steps.map((s) => s.topicId)).toEqual(['a2', 'b1', 'a3', 'a1', 'b2'])
    expect(steps.map((s) => s.level)).toEqual(['top', 'top', 'top', 'low', 'low'])
  })
  it('tradicional: ordem do edital em cada disciplina', () => {
    const d = base()
    const o = order(d, defaultRoute(d, plan, 'tradicional'))
    expect(o.filter((x) => x[0] === 'a')).toEqual(['a1', 'a2', 'a3'])
    expect(o.filter((x) => x[0] === 'b')).toEqual(['b1', 'b2'])
  })
  it('as disciplinas do ciclo vêm antes; dentro de cada parte valem os mais cobrados', () => {
    const d = base({ cycles: { c: { id: 'c', updatedAt: 0, planId: 'p', items: [{ id: 'i', subjectId: 'b', minutes: 60 }], roundStart: MON, roundStartTs: 0, rounds: 0 } } })
    expect(order(d)).toEqual(['b1', 'a2', 'a3', 'b2', 'a1'])
  })
  it('fora: concluídos, metas do cronograma já cumpridas e disciplinas excluídas', () => {
    const d = base({ goals: { g: goal('g', { topicId: 'a2', done: true }) } })
    d.topics.b1 = { ...d.topics.b1, done: true }
    expect(order(d)).toEqual(['a3', 'a1', 'b2'])
    expect(order(d, { ...defaultRoute(d, plan, 'expressa'), skip: ['b'] })).toEqual(['a3', 'a1'])
  })
  it('antecipar e deixar para o fim', () => {
    const d = base()
    const cfg = { ...defaultRoute(d, plan, 'expressa'), pins: { a1: 'top', a2: 'low' } as const }
    const steps = routeSteps(d, plan, cfg)
    expect(steps[0]).toMatchObject({ topicId: 'a1', level: 'top' })
    expect(steps[steps.length - 1]).toMatchObject({ topicId: 'a2', level: 'low' })
  })
  it('subtópicos entram no lugar do tópico-pai e dividem a relevância dele', () => {
    const d = base()
    d.topics.x = topic('x', 'a', 0, { parentId: 'a2' })
    d.topics.y = topic('y', 'a', 1, { parentId: 'a2' })
    d.plans = { p: { ...plan, subjects: [{ ...plan.subjects[0], topicIds: ['a1', 'a2', 'a3', 'x', 'y'] }, plan.subjects[1]] } }
    const steps = routeSteps(d, d.plans.p, defaultRoute(d, d.plans.p, 'expressa'))
    expect(steps.map((s) => s.topicId)).not.toContain('a2')
    expect(steps.find((s) => s.topicId === 'x')?.rel).toBe(20)
  })
  it('sem relevância, todos têm o mesmo tratamento e vale a ordem do edital', () => {
    const p = { ...plan, relevance: undefined }
    const d = base({ plans: { p } })
    const cfg = defaultRoute(d, p, 'personalizada')
    expect(cfg.order).toBe('edital')
    expect(routeSteps(d, p, cfg).every((s) => s.level === 'top')).toBe(true)
  })
  it('a base vem antes do assunto que depende dela, mesmo caindo pouco', () => {
    const [id, g] = Object.entries(TOPIC_GUIDE).find(([, x]) => x.base)!
    const p = { ...plan, subjects: [{ subjectId: 'a', topicIds: [g.base!, 'a3', id], weight: 0, knowledge: 3 }], relevance: { [id]: 60, a3: 35, [g.base!]: 1 } }
    const d = base({ plans: { p }, topics: { a3: topic('a3', 'a', 1), [id]: topic(id, 'a', 2), [g.base!]: topic(g.base!, 'a', 0) } })
    const steps = routeSteps(d, p, defaultRoute(d, p, 'expressa'))
    expect(steps.map((s) => s.topicId)).toEqual([g.base, id, 'a3'])
    expect(steps[0]).toMatchObject({ baseOf: id, level: 'low' })
  })
  it('as bases do catálogo existem e não formam círculo', () => {
    const known = new Set(Object.values(TEC_RELEVANCE).flatMap((x) => Object.keys(x.values)))
    for (const id of Object.keys(TOPIC_GUIDE)) {
      expect(known.has(id)).toBe(true)
      const seen = new Set<string>()
      for (let c: string | undefined = id; c; c = TOPIC_GUIDE[c]?.base) {
        expect(seen.has(c)).toBe(false)
        seen.add(c)
      }
    }
  })
})

describe('datas', () => {
  const run = (d: Data, extra = 0) => routePreview(d, plan, defaultRoute(d, plan, 'expressa'), MON, '2026-12-24', extra)
  it('conteúdo novo só no tempo que sobra das questões e revisões dos tópicos anteriores', () => {
    const d = base({ settings: { ...emptyData().settings, goalDayMin: 120 } })
    const days = run(d).days.map((x) => [x.date, x.steps.map((s) => s.topicId).join()])
    // 90 min no dia 1; no dia 2 entram 30 min de questões e os outros 90
    expect(days.slice(0, 3)).toEqual([[MON, 'a2'], ['2027-03-02', 'b1'], ['2027-03-03', 'a3']])
  })
  it('sem conteúdo novo no dia do simulado e nas folgas', () => {
    const d = base({ settings: { ...emptyData().settings, goalDayMin: 120, restDays: [2] } })
    const dows = run(d).days.map((x) => new Date(x.date + 'T12:00').getDay())
    expect(dows).not.toContain(0)
    expect(dows).not.toContain(2)
  })
  it('revisões e metas já marcadas ocupam o dia', () => {
    const r: Review = { id: 'r', updatedAt: 0, topicId: 'a1', subjectId: 'a', dueDate: MON, intervalDays: 7, sourceDate: '2027-02-22', status: 'pendente' }
    const d = base({ reviews: { r }, goals: { mine: goal('mine', { note: '', minutes: 90 }) }, settings: { ...emptyData().settings, goalDayMin: 180 } })
    expect(run(d).days[0].date).toBe('2027-03-02')
  })
  it('mais tempo por dia termina antes; tempo insuficiente é avisado', () => {
    const d = base({ settings: { ...emptyData().settings, goalDayMin: 120 } })
    expect(run(d, 60).last! < run(d).last!).toBe(true)
    expect(run(base({ settings: { ...emptyData().settings, restDays: [0, 1, 2, 3, 4, 5] , routine: { errorsMin: 180 } } })).tooLong).toBe(true)
  })
})

describe('aplicar e desfazer', () => {
  beforeEach(() => useStore.getState().replaceData(base({ goals: { velha: goal('velha', { topicId: 'a1' }), volta: goal('volta', { title: 'Revisão da volta 1 + simulado', note: '1) Refaça' }), feita: goal('feita', { topicId: 'b2', done: true }), minha: goal('minha', { note: 'minha meta' }), outra: goal('outra', { planId: 'q' }) } })))
  const pend = () => live(getData().goals).filter((g) => !g.done).map((g) => g.id)

  it('troca só as metas pendentes do cronograma e guarda o anterior', () => {
    const s = useStore.getState()
    s.applyRoute('p', defaultRoute(getData(), plan, 'expressa'), MON)
    const p = getData().plans.p
    expect(p.route).toMatchObject({ kind: 'expressa', replaced: ['velha', 'volta'] })
    expect(getData().goals.velha.deleted).toBe(true)
    expect(pend()).toEqual(expect.arrayContaining(['minha', 'outra']))
    expect(live(getData().goals).filter((g) => g.route === p.route!.id).map((g) => g.topicId).sort()).toEqual(['a1', 'a2', 'a3', 'b1'])
    expect(canUndoRoute(getData(), p)).toBe(true)
    s.undoRoute('p')
    expect(pend().sort()).toEqual(['minha', 'outra', 'velha', 'volta'])
    expect(getData().plans.p.route).toBeUndefined()
  })
  it('refazer a rota troca as metas da rota anterior e desfazer volta para ela', () => {
    const s = useStore.getState()
    s.applyRoute('p', defaultRoute(getData(), plan, 'expressa'), MON)
    const first = getData().plans.p.route!.id
    s.applyRoute('p', defaultRoute(getData(), plan, 'tradicional'), MON)
    expect(live(getData().goals).some((g) => g.route === first)).toBe(false)
    s.undoRoute('p')
    expect(getData().plans.p.route?.id).toBe(first)
    expect(live(getData().goals).filter((g) => g.route === first)).toHaveLength(4)
  })
  it('depois de cumprir uma meta da rota não dá mais para desfazer', () => {
    const s = useStore.getState()
    s.applyRoute('p', defaultRoute(getData(), plan, 'expressa'), MON)
    s.setGoalDone(live(getData().goals).find((g) => g.route)!.id, true)
    expect(canUndoRoute(getData(), getData().plans.p)).toBe(false)
  })
})

describe('revisões de cada tópico', () => {
  const withRoute = (extra: Partial<Plan> = {}): Plan => ({ ...plan, ...extra, route: { ...defaultRoute(base(), plan, 'expressa'), id: 'r', start: MON, createdAt: MON, replaced: [] } })
  it('menos cobrado sem 14 e 120 dias; prioritário com todas', () => {
    const d = base({ plans: { p: withRoute() } })
    expect(intervalsFor(d, 'a1', 'p', MON)).toEqual([1, 7, 30, 60])
    expect(intervalsFor(d, 'a2', 'p', MON)).toEqual([1, 7, 14, 30, 60, 120])
  })
  it('sem rota no plano, ou com o plano pausado na visão geral, valem os Ajustes', () => {
    const full = [1, 7, 14, 30, 60, 120]
    expect(intervalsFor(base(), 'a1', 'p', MON)).toEqual(full)
    const paused = base({ plans: { p: withRoute({ hold: { kind: 'pausa', since: '2026-12-22' } }) } })
    expect(intervalsFor(paused, 'a1', null, MON)).toEqual(full)
  })
  it('em dois planos com rota, vale a que pede mais revisões', () => {
    const q = { ...withRoute(), id: 'q', relevance: { a1: 90, a2: 5 } }
    expect(intervalsFor(base({ plans: { p: withRoute(), q } }), 'a1', null, MON)).toHaveLength(6)
  })
})
