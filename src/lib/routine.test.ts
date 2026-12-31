import { beforeEach, describe, expect, it } from 'vitest'
import type { Data, Goal, Plan, Review, StudyLog } from '../types'
import { emptyData, live, useStore } from '../store'
import { causeGroups, causeSummary, errorsBySubject, errorsByTopic, freeTime, openErrors, planDay, topicPriority } from './routine'
import { morningMessage } from './notify'

const TUE = '2026-12-22'
const SAT = '2026-12-26'
const SUN = '2026-12-27'
const topic = (id: string) => ({ id, updatedAt: 0, subjectId: 's', parentId: null, title: id, order: 0 })
const rev = (id: string, p: Partial<Review> = {}): Review => ({ id, updatedAt: 0, topicId: 'pouco', subjectId: 's', dueDate: TUE, intervalDays: 7, sourceDate: '2026-12-15', status: 'pendente', ...p })
const goal = (id: string, p: Partial<Goal> = {}): Goal => ({ id, updatedAt: 0, date: TUE, order: 0, kind: 'estudo', title: '', subjectId: 's', topicId: null, minutes: 60, note: '', ...p })
const log = (id: string, p: Partial<StudyLog> = {}): StudyLog => ({ id, updatedAt: 0, date: TUE, subjectId: 's', topicId: null, minutes: 30, type: 'questoes', qRight: 0, qTotal: 0, pages: 0, note: '', ...p })
const plan: Plan = { id: 'p', updatedAt: 0, name: 'P', org: '', role: '', color: '', createdAt: '', subjects: [{ subjectId: 's', topicIds: ['muito', 'pouco', 'nunca'], weight: 0, knowledge: 3 }], relevance: { muito: 60, pouco: 5, nunca: 0 } }
const base = (p: Partial<Data> = {}): Data => ({ ...emptyData(), subjects: { s: { id: 's', updatedAt: 0, name: 'Const', color: '' } }, topics: { muito: topic('muito'), pouco: topic('pouco'), nunca: topic('nunca') }, plans: { p: plan }, ...p })
const run = (d: Data, t: string, x: { goals?: Goal[]; reviews?: Review[]; logs?: StudyLog[] }) => planDay(d, t, { goals: [], reviews: [], logs: [], plan, ...x })

describe('dia que cabe no tempo', () => {
  it('questões de ontem primeiro, depois as mais cobradas; o resto fica para depois', () => {
    const reviews = [rev('n', { topicId: 'nunca' }), rev('p'), rev('m', { topicId: 'muito' }), rev('q', { topicId: 'nunca', kind: 'questoes', intervalDays: 1 })]
    const d = base({ settings: { ...emptyData().settings, goalDayMin: 90 } })
    const day = run(d, TUE, { reviews, goals: [goal('g')] })
    expect(day.reviews.map((r) => r.id)).toEqual(['q', 'm', 'p'])
    expect(day.later.reviews.map((r) => r.id)).toEqual(['n'])
    expect(day.later.goals.map((g) => g.id)).toEqual(['g'])
    expect(day.planned).toBe(90)
  })

  it('conteúdo novo usa o que sobra e pode entrar só em parte', () => {
    const day = run(base(), TUE, { reviews: [rev('p'), rev('m', { topicId: 'muito' })], goals: [goal('g', { minutes: 150 })] })
    expect(day.goals).toEqual([{ goal: expect.objectContaining({ id: 'g' }), part: 120 }])
  })

  it('o que já foi estudado ou marcado como feito hoje desconta do limite', () => {
    const d = base({ reviews: { f: rev('f', { status: 'feita', doneAt: TUE }) } })
    const day = run(d, TUE, { logs: [log('l', { minutes: 100 })], reviews: [rev('p'), rev('m', { topicId: 'muito' })] })
    expect(day.used).toBe(130)
    expect(day.reviews.map((r) => r.id)).toEqual(['m'])
  })

  it('assunto com acerto baixo passa na frente', () => {
    const d = base({ logs: { l: log('l', { topicId: 'pouco', qRight: 4, qTotal: 10 }) } })
    const p = topicPriority(d, plan, TUE)
    expect(p('pouco')).toBe(topicPriority(base(), plan, TUE)('pouco') + 1)
  })

  it('sábado livre, simulado no domingo, sem repetir se já fez na semana', () => {
    // mesmo com o dia do caderno ainda salvo nos ajustes antigos
    const d = base({ settings: { ...emptyData().settings, routine: { errorsDay: 6, errorsMin: 60 } as object }, logs: { a: log('a', { topicId: 'pouco', qTotal: 10 }) } })
    expect(run(d, SAT, {}).special).toEqual([])
    expect(run(base(), SUN, {}).special).toEqual([{ kind: 'simulado', minutes: 120 }])
    expect(run(base(), SUN, { logs: [log('x', { date: '2026-12-24', routine: 'simulado' })] }).special).toEqual([])
    expect(run(base(), SUN, { logs: [log('x', { date: '2026-12-20', routine: 'simulado' })] }).special).toHaveLength(1)
  })

  it('sem limite mostra tudo', () => {
    const d = base({ settings: { ...emptyData().settings, goalDayMin: 30, routine: { fitDay: false } } })
    const day = run(d, TUE, { reviews: [rev('a'), rev('b')], goals: [goal('g')] })
    expect(day.reviews).toHaveLength(2)
    expect(day.goals).toHaveLength(1)
  })

  it('a notificação da manhã segue o mesmo limite', () => {
    const reviews = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`r${i}`, rev(`r${i}`)]))
    expect(morningMessage(base({ reviews }), TUE)!.title).toBe('Hoje: 6 revisões')
  })
})

describe('tempo livre para metas', () => {
  const free = (d: Data, reviews: Review[], logs: StudyLog[] = []) => freeTime(d, TUE, { reviews, logs })
  it('desconta revisões atrasadas e marcadas; as que não cabem passam para o dia seguinte', () => {
    const late = Array.from({ length: 7 }, (_, i) => rev('l' + i, { dueDate: '2026-12-20' }))
    const f = free(base(), [...late, rev('q', { dueDate: '2026-12-24' }), rev('feita', { dueDate: '2026-12-24', status: 'feita' })])
    expect([f(TUE), f('2026-12-23'), f('2026-12-24')]).toEqual([0, 150, 150])
  })
  it('desconta o já estudado hoje e o simulado; revisão da folga vai para o próximo dia', () => {
    const d = base({ settings: { ...emptyData().settings, restDays: [5] } })
    const f = free(d, [rev('sexta', { dueDate: '2026-12-25' })], [log('l', { minutes: 100 })])
    expect([f(TUE), f('2026-12-23'), f('2026-12-25'), f(SAT), f(SUN)]).toEqual([80, 180, 0, 150, 60])
  })
  it('no dia, a atrasada remarcada vem antes do conteúdo novo', () => {
    const day = run(base(), TUE, { goals: [goal('novo'), goal('atrasada', { order: 1, lateFrom: '2026-12-20' }), goal('rev', { order: 2, kind: 'revisao' })] })
    expect(day.goals.map((x) => x.goal.id)).toEqual(['rev', 'atrasada', 'novo'])
  })
})

describe('caderno de erros', () => {
  const logs = [
    log('a', { date: '2026-10-18', topicId: 'pouco', qRight: 5, qTotal: 10, errors: { lei: 3 } }),
    log('b', { date: '2026-12-19', topicId: 'muito', qRight: 8, qTotal: 10, errors: { juris: 2 } }),
  ]
  const open = (...ls: StudyLog[]) => openErrors(Object.fromEntries(ls.map((l) => [l.id, l])), TUE)
  it('junta por assunto e não esquece o erro com o tempo', () => {
    expect([...open(...logs).values()].map((x) => [x.topicId, x.count, x.unclassified])).toEqual([['pouco', 5, 2], ['muito', 2, 0]])
    expect(errorsByTopic(logs).map((x) => [x.topicId, x.count, x.total])).toEqual([['pouco', 5, 10], ['muito', 2, 10]])
  })
  it('o acertado sai; o errado de novo, o novo erro e o não refeito ficam', () => {
    // 4 refeitos (3 certos) + 10 novas (8 certas): sobram 1 não refeito + 1 de novo + 2 novos
    const rev = log('c', { date: '2026-12-20', topicId: 'pouco', type: 'revisao', qRight: 11, qTotal: 14, redo: { right: 3, total: 4 }, errors: { memoria: 3 } })
    expect(open(...logs, rev).get('pouco')).toMatchObject({ count: 4, unclassified: 0, causes: { lei: 1, memoria: 3 } })
    const last = log('d', { date: '2026-12-21', topicId: 'pouco', type: 'revisao', qRight: 4, qTotal: 4, redo: { right: 4, total: 4 } })
    expect(open(...logs, rev, last).has('pouco')).toBe(false)
  })
  it('questões novas, sem refazer, não tiram nada da lista', () => {
    expect(open(...logs, log('c', { date: '2026-12-20', topicId: 'pouco', qRight: 10, qTotal: 10 })).get('pouco')!.count).toBe(5)
  })
  it('a sessão do antigo caderno de sábado continua zerando o assunto', () => {
    expect(open(...logs, log('c', { date: '2026-12-20', topicId: 'pouco', qRight: 4, qTotal: 5, routine: 'erros' })).get('pouco')!.count).toBe(1)
  })
  it('reúne os motivos em três origens; o motivo antigo de atenção conta em leitura da questão', () => {
    const now = causeSummary([log('x', { qRight: 0, qTotal: 12, errors: { lei: 3, juris: 3, leitura: 2, pegadinha: 1, atencao: 1 } })])
    const before = causeSummary([log('y', { qRight: 0, qTotal: 10, errors: { lei: 4, atencao: 6 } })])
    expect(causeGroups(now, before).map((g) => [g.v, g.n, g.pct, g.delta])).toEqual([['fonte', 6, 60, 20], ['conteudo', 0, 0, 0], ['questao', 4, 40, -20]])
    expect(causeGroups(now, causeSummary(logs))[0].delta).toBeNull()
  })
  it('soma por disciplina, as que têm mais erros primeiro', () => {
    const o = log('o', { subjectId: 'z', qRight: 0, qTotal: 8, errors: { lei: 1 } })
    expect(errorsBySubject([...logs, o, log('ok', { subjectId: 'w', qRight: 5, qTotal: 5 })]).map((x) => [x.subjectId, x.wrong, x.total, x.classified])).toEqual([['z', 8, 8, 1], ['s', 7, 20, 5]])
  })
  it('resume os motivos', () => {
    expect(causeSummary(logs)).toMatchObject({ wrong: 7, classified: 5, causes: [{ v: 'lei', n: 3, pct: 60 }, { v: 'juris', n: 2, pct: 40 }] })
  })
})

describe('teoria hoje, questões amanhã', () => {
  const theory = { date: TUE, subjectId: 's', topicId: 'muito', minutes: 60, type: 'teoria' as const, qRight: 0, qTotal: 0, pages: 0, note: '' }
  const pend = () => live(useStore.getState().reviews).filter((r) => r.status === 'pendente')
  beforeEach(() => useStore.getState().replaceData(base()))

  it('a revisão de 24h vira questões, sem duplicar', () => {
    useStore.getState().saveLog(theory)
    const due = pend().filter((r) => r.dueDate === '2026-12-23')
    expect(due).toHaveLength(1)
    expect(due[0].kind).toBe('questoes')
    expect(pend()).toHaveLength(6)
  })
  it('um segundo dia de teoria do mesmo assunto também gera questões, sem refazer as revisões', () => {
    useStore.getState().saveLog(theory)
    useStore.getState().saveLog({ ...theory, date: '2026-12-24' })
    expect(pend()).toHaveLength(7)
    expect(pend().find((r) => r.dueDate === '2026-12-25')?.kind).toBe('questoes')
  })
  it('não gera para questões, nem quando desligado no registro', () => {
    useStore.getState().saveLog({ ...theory, type: 'questoes' }, { reviews: 'no' })
    useStore.getState().saveLog(theory, { reviews: 'no', questions: false })
    expect(pend()).toHaveLength(0)
  })
  it('registrar as questões cumpre a revisão', () => {
    useStore.getState().saveLog(theory)
    const r = pend().find((x) => x.kind === 'questoes')!
    useStore.getState().saveLog({ ...theory, date: '2026-12-23', type: 'questoes', qRight: 12, qTotal: 15, reviewId: r.id }, { reviews: 'no' })
    expect(useStore.getState().reviews[r.id].status).toBe('feita')
  })
})
