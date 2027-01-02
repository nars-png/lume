import { describe, expect, it } from 'vitest'
import type { Challenge, Data, Plan, Review, StudyLog } from '../types'
import { emptyData } from '../store'
import { achievements, currentStreak, earnedMedals, type FamilyId } from './achievements'
import { challengeState, draftProblem, suggestions } from './challenges'
import { ENAP } from './editaisData'

let n = 0
const log = (date: string, p: Partial<StudyLog> = {}): StudyLog => ({ id: 'l' + n++, updatedAt: n, date, subjectId: 's', topicId: null, minutes: 60, type: 'questoes', qRight: 0, qTotal: 0, pages: 0, note: '', ...p })
const rec = <X extends { id: string }>(xs: X[]) => Object.fromEntries(xs.map((x) => [x.id, x]))
const base = (logs: StudyLog[], p: Partial<Data> = {}): Data => ({ ...emptyData(), subjects: { s: { id: 's', updatedAt: 0, name: 'Const', color: '' } }, logs: rec(logs), ...p })
const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `2027-01-${String(from + i).padStart(2, '0')}`)
const T = '2027-01-31'
const of = (d: Data, id: FamilyId, t = T) => achievements(d, t).find((s) => s.family.id === id)!

describe('medalhas', () => {
  it('a folga de domingo não quebra a sequência; faltar um dia de estudo quebra', () => {
    // seg 04 a sáb 09, folga no 10, seg 11 a ter 12, falta na 13, qui 14
    const d = base([...days(4, 9), ...days(11, 12), '2027-01-14'].map((x) => log(x)))
    expect(of(d, 'sequencia').value).toBe(8)
    expect(currentStreak(d, '2027-01-12')).toBe(8)
    expect(currentStreak(d, '2027-01-13')).toBe(8)
    expect(currentStreak(d, '2027-01-15')).toBe(1)
  })
  it('a semana vale com um dia de falta e tem a data do quinto dia', () => {
    const s = of(base([...days(4, 8), ...days(11, 14)].map((x) => log(x))), 'semanas')
    expect([s.value, s.dates]).toEqual([1, ['2027-01-08']])
  })
  it('revisão conta uma por assunto e dia, até 2 dias depois da data', () => {
    const r = (id: string, dueDate: string, doneAt: string, topicId = id): Review => ({ id, updatedAt: 0, topicId, subjectId: 's', dueDate, doneAt, intervalDays: 1, sourceDate: '2027-01-01', status: 'feita' })
    const d = base([], { reviews: rec([r('a', '2027-01-09', '2027-01-11'), r('b', '2027-01-08', '2027-01-11'), r('c', '2027-01-11', '2027-01-11', 'a')]) })
    expect(of(d, 'revisoes').value).toBe(1)
  })
  it('matéria vira de fraca para forte só com questões novas suficientes', () => {
    const weak = log('2027-01-04', { qRight: 10, qTotal: 20 })
    expect(of(base([weak, log('2027-01-05', { qRight: 20, qTotal: 20 })]), 'virada').value).toBe(0)
    const redo = log('2027-01-06', { qRight: 10, qTotal: 10, redo: { right: 10, total: 10 } })
    expect(of(base([weak, log('2027-01-05', { qRight: 20, qTotal: 20 }), redo]), 'virada').value).toBe(0)
    expect(of(base([weak, log('2027-01-05', { qRight: 20, qTotal: 20 }), redo, log('2027-01-07', { qRight: 8, qTotal: 10 })]), 'virada').dates).toEqual(['2027-01-07'])
  })
  it('simulado de várias matérias é um só, e a nota precisa de 30 questões', () => {
    const m = (date: string, qRight: number, qTotal: number) => log(date, { routine: 'simulado', qRight, qTotal })
    const d = base([m('2027-01-10', 13, 20), m('2027-01-10', 12, 20), m('2027-01-17', 10, 10)])
    expect(of(d, 'simulados').value).toBe(2)
    expect(of(d, 'corte')).toMatchObject({ value: 62, level: 1 })
  })
  it('simulados de dois concursos no mesmo dia não misturam as notas', () => {
    const m = (mockPlan: string, qRight: number) => log('2027-01-10', { routine: 'simulado', mockPlan, qRight, qTotal: 40 })
    const d = base([m('enap', 32), m('ufc', 16)])
    expect([of(d, 'simulados').value, of(d, 'corte').value]).toEqual([2, 80])
  })
  it('recomeço pede pausa de verdade e três dias na volta', () => {
    expect(of(base(['2027-01-04', '2027-01-08', '2027-01-09', '2027-01-11'].map((x) => log(x))), 'recomeco').level).toBe(0)
    expect(of(base(['2027-01-04', '2027-01-09', '2027-01-11', '2027-01-12'].map((x) => log(x))), 'recomeco').dates).toEqual(['2027-01-12'])
  })
  it('registro apagado não conta', () => {
    expect(earnedMedals(achievements(base([log('2027-01-04', { deleted: true })]), T))).toEqual([])
  })
})

describe('desafios', () => {
  const plan: Plan = { id: ENAP.id, updatedAt: 0, name: 'ENAP 2027', org: '', role: '', color: '', createdAt: '', subjects: [{ subjectId: 's', topicIds: ['a'], weight: 0, knowledge: 3 }] }
  const ch = (p: Partial<Challenge> = {}): Challenge => ({ id: 'c', updatedAt: 0, key: 'questoes', kind: 'questoes', title: '', start: '2027-01-04', end: '2027-01-10', targets: [{ metric: 'questoes', goal: 20 }, { metric: 'aproveitamento', goal: 70 }], ...p })

  it('fecha no primeiro dia em que tudo está cumprido e continua fechado', () => {
    const d = base([log('2027-01-04', { qRight: 9, qTotal: 10 }), log('2027-01-05', { qRight: 6, qTotal: 10 }), log('2027-01-06', { qRight: 0, qTotal: 20 })])
    expect(challengeState(d, ch(), '2027-01-04').status).toBe('ativo')
    expect(challengeState(d, ch(), '2027-01-20')).toMatchObject({ status: 'concluido', doneOn: '2027-01-05' })
    expect(of({ ...d, challenges: { c: ch() } }, 'desafios').dates).toEqual(['2027-01-05'])
  })
  it('estudo fora do período não conta; fora do prazo, encerra', () => {
    const d = base([log('2027-01-03', { qRight: 30, qTotal: 30 }), log('2027-01-11', { qRight: 30, qTotal: 30 })])
    expect(challengeState(d, ch(), '2027-01-03').status).toBe('futuro')
    expect(challengeState(d, ch(), '2027-01-12')).toMatchObject({ status: 'encerrado', progress: 0 })
  })
  it('oferece a primeira semana do ENAP de 04 a 10/01, e só uma vez', () => {
    const d = base([log('2026-12-30')], { plans: { [plan.id]: plan } })
    const s = suggestions(d, '2026-12-31', '2026-12-31').find((x) => x.kind === 'estreia')!
    expect(s).toMatchObject({ start: '2027-01-04', end: '2027-01-10', targets: [{ metric: 'dias', goal: 5 }, { metric: 'minutos', goal: 600 }] })
    const taken = { ...d, challenges: { c: ch({ ...s }) } }
    expect(suggestions(taken, '2026-12-31', '2026-12-31').some((x) => x.kind === 'estreia')).toBe(false)
  })

  it('o próprio conta só o plano ou a disciplina escolhidos', () => {
    const rv = (id: string, subjectId: string) => ({ id, updatedAt: 0, topicId: id, subjectId, dueDate: '2027-01-05', doneAt: '2027-01-05', intervalDays: 1, sourceDate: '2027-01-04', status: 'feita' as const })
    const tp = (id: string, subjectId: string) => ({ id, updatedAt: 0, subjectId, parentId: null, title: id, order: 0, done: true, doneAt: '2027-01-05' })
    const d = base([log('2027-01-05', { pages: 12 }), log('2027-01-05', { subjectId: 'z', pages: 30 })], { reviews: rec([rv('a', 's'), rv('b', 'z')]), topics: rec([tp('a', 's'), tp('b', 'z')]), plans: { [plan.id]: plan } })
    const targets = (['revisoes', 'topicos', 'paginas'] as const).map((metric) => ({ metric, goal: 99 }))
    const values = (p: Partial<Challenge>) => challengeState(d, ch({ targets, ...p }), '2027-01-06').targets.map((x) => x.value)
    expect(values({})).toEqual([2, 2, 42])
    expect(values({ subjectId: 's' })).toEqual([1, 1, 12])
    expect(values({ planId: plan.id })).toEqual([1, 1, 12])
  })
  it('meta marcada à mão conta um por dia e só dentro do período', () => {
    const c = ch({ targets: [{ metric: 'manual', goal: 2, label: 'Lei seca' }], marks: ['2027-01-03', '2027-01-05', '2027-01-05', '2027-01-07'] })
    expect(challengeState(base([]), c, '2027-01-06')).toMatchObject({ status: 'ativo', progress: 0.5 })
    expect(challengeState(base([]), c, '2027-01-08').doneOn).toBe('2027-01-07')
  })
  it('recusa desafio impossível ou que se cumpre sozinho', () => {
    const ok = { title: 'x', start: '2027-01-04', end: '2027-01-10', targets: [{ metric: 'dias' as const, goal: 7 }] }
    expect(draftProblem(ok)).toBeNull()
    expect(draftProblem({ ...ok, targets: [{ metric: 'dias', goal: 8 }] })).toMatch('7 dias')
    expect(draftProblem({ ...ok, end: '2027-01-03' })).toBeTruthy()
    expect(draftProblem({ ...ok, targets: [{ metric: 'aproveitamento', goal: 80 }] })).toMatch('questões')
    expect(draftProblem({ ...ok, targets: [{ metric: 'questoes', goal: 0 }] })).toBeTruthy()
  })
})
