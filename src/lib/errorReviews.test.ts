import { beforeEach, describe, expect, it } from 'vitest'
import type { Data, Plan, Review, StudyLog } from '../types'
import { emptyData, getData, live, useStore } from '../store'
import { errorReviewChanges, reviewMix } from './errorReviews'
import { effectiveReviews } from './reviews'

const T = '2027-01-12' // terça
const topic = (id: string) => ({ id, updatedAt: 0, subjectId: 's', parentId: null, title: id, order: 0 })
const log = (topicId: string | null, p: Partial<StudyLog> = {}): StudyLog => ({ id: 'l' + topicId, updatedAt: 0, date: T, subjectId: 's', topicId, minutes: 30, type: 'questoes', qRight: 10, qTotal: 15, pages: 0, note: '', ...p })
const rev = (p: Partial<Review> = {}): Review => ({ id: 'r', updatedAt: 0, topicId: 'a', subjectId: 's', dueDate: '2027-01-19', intervalDays: 7, sourceDate: T, status: 'pendente', ...p })
const plan: Plan = { id: 'p', updatedAt: 0, name: 'P', org: '', role: '', color: '', createdAt: '', subjects: [{ subjectId: 's', topicIds: ['a', 'b', 'c'], weight: 0, knowledge: 3 }] }
const rec = <X extends { id: string }>(xs: X[]) => Object.fromEntries(xs.map((x) => [x.id, x]))
const base = (logs: StudyLog[], reviews: Review[] = [], p: Partial<Data> = {}): Data => ({ ...emptyData(), subjects: { s: { id: 's', updatedAt: 0, name: 'Const', color: '' } }, topics: rec(['a', 'b', 'c', 'd'].map(topic)), plans: { p: plan }, logs: rec(logs), reviews: rec(reviews), ...p })
const apply = (d: Data, t = T): Data => ({ ...d, reviews: { ...d.reviews, ...rec(errorReviewChanges(d, t)) } })
const shorts = (d: Data) => live(d.reviews).filter((r) => r.kind === 'erros' && r.status === 'pendente')

describe('erros dentro da revisão', () => {
  it('completa com questões novas até 15 em 30 minutos; a curta é só dos erros', () => {
    const d = base([])
    expect(reviewMix(d, rev(), 5)).toEqual({ redo: 5, fresh: 10 })
    expect(reviewMix(d, rev(), 22)).toEqual({ redo: 15, fresh: 0 })
    expect(reviewMix(d, rev({ kind: 'erros' }), 5)).toEqual({ redo: 5, fresh: 0 })
  })
})

describe('revisão curta', () => {
  it('só quando não há revisão nos próximos 30 dias, uma semana depois do erro', () => {
    expect(errorReviewChanges(base([log('a')], [rev({ dueDate: '2027-02-11' })]), T)).toEqual([])
    const d = apply(base([log('a')], [rev({ dueDate: '2027-02-12' })]))
    expect(shorts(d).map((r) => [r.topicId, r.dueDate])).toEqual([['a', '2027-01-19']])
    expect(errorReviewChanges(d, T)).toEqual([])
  })
  it('ignora assunto sem erro, sem tópico ou só de plano encerrado', () => {
    const other: Plan = { ...plan, id: 'x', archived: true, subjects: [{ subjectId: 's', topicIds: ['d'], weight: 0, knowledge: 3 }] }
    expect(errorReviewChanges(base([log('a', { qRight: 15 }), log(null), log('d')], [], { plans: { p: plan, x: other } }), T)).toEqual([])
  })
  it('erros antigos não caem todos no mesmo dia nem na folga', () => {
    const old = { date: '2026-12-01' }
    const d = apply(base([log('a', old), log('b', old), log('c', old)], [], { settings: { ...emptyData().settings, restDays: [4] } }))
    expect(shorts(d).map((r) => r.dueDate).sort()).toEqual(['2027-01-13', '2027-01-13', '2027-01-15'])
  })
  it('sai quando os erros acabam ou quando entra uma revisão comum antes dela', () => {
    const d = apply(base([log('a')]))
    expect(shorts(apply({ ...d, logs: rec([log('a', { qRight: 15 })]) }))).toEqual([])
    const n = apply({ ...d, reviews: { ...d.reviews, r: rev({ dueDate: '2027-01-15' }) } })
    expect(shorts(n)).toEqual([])
    expect(errorReviewChanges(n, T)).toEqual([])
    // se a comum sair, a curta volta
    expect(shorts(apply({ ...n, reviews: { ...n.reviews, r: rev({ deleted: true }) } }))).toHaveLength(1)
  })
  it('a que ela excluiu ou ignorou só volta com erro novo', () => {
    for (const p of [{ deleted: true }, { status: 'ignorada' as const }]) {
      const d = apply(base([log('a')]))
      const off = { ...d, reviews: rec([{ ...shorts(d)[0], ...p }]) }
      expect(errorReviewChanges(off, T)).toEqual([])
      expect(shorts(apply({ ...off, logs: rec([log('a'), log('a', { id: 'l2', date: '2027-01-14' })]) }, '2027-01-14'))).toHaveLength(1)
    }
  })
  it('não toma o lugar da revisão comum quando as duas venceram', () => {
    const s = rev({ id: 's', kind: 'erros', dueDate: '2027-01-11' })
    expect(effectiveReviews([rev({ dueDate: '2027-01-08' }), s], T).map((r) => r.id)).toEqual(['r'])
    expect(effectiveReviews([rev({ dueDate: '2027-03-08' }), s], T)).toHaveLength(2)
  })
})

describe('ao registrar a revisão', () => {
  const st = () => useStore.getState()
  const settle = (t: string) => errorReviewChanges(getData(), t).forEach((r) => st().set('reviews', r))
  beforeEach(() => st().replaceData(base([log('a')])))
  it('o que errou de novo volta numa nova curta; quando acerta tudo, acaba', () => {
    settle(T)
    const [s1] = shorts(getData())
    const study = { subjectId: 's', topicId: 'a', minutes: 15, type: 'revisao' as const, pages: 0, note: '' }
    st().saveLog({ ...study, date: '2027-01-19', qRight: 3, qTotal: 5, redo: { right: 3, total: 5 }, reviewId: s1.id })
    settle('2027-01-19')
    const [s2, ...rest] = shorts(getData())
    expect([s2.dueDate, rest.length]).toEqual(['2027-01-26', 0])
    st().saveLog({ ...study, date: '2027-01-26', qRight: 2, qTotal: 2, redo: { right: 2, total: 2 }, reviewId: s2.id })
    settle('2027-01-26')
    expect(shorts(getData())).toEqual([])
  })
  it('marcar como feita sem registro mantém os erros e marca outra', () => {
    settle(T)
    const [s1] = shorts(getData())
    st().setReviewStatus(s1.id, 'feita')
    settle(T)
    expect(shorts(getData())).toHaveLength(1)
    expect(shorts(getData())[0].id).not.toBe(s1.id)
  })
  it('a curta não impede programar as revisões comuns do assunto', () => {
    settle(T)
    st().saveLog({ subjectId: 's', topicId: 'a', minutes: 60, type: 'questoes', date: T, qRight: 1, qTotal: 1, pages: 0, note: '' })
    settle(T)
    expect(live(getData().reviews).filter((r) => r.kind !== 'erros')).toHaveLength(6)
    expect(shorts(getData())).toEqual([])
  })
})
