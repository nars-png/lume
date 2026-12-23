import { describe, expect, it } from 'vitest'
import type { Goal } from '../types'
import { overdueGoals, pushSchedule, reschedule, type Changes } from './goals'

let n = 0
const g = (date: string, minutes: number, p: Partial<Goal> = {}): Goal => ({
  id: 'g' + ++n,
  updatedAt: 0,
  date,
  order: 0,
  kind: 'estudo',
  title: 't',
  subjectId: null,
  topicId: null,
  minutes,
  note: '',
  ...p,
})
// 2026-12-14 é segunda, 2026-12-16 é quarta
const apply = (goals: Goal[], ch: Changes) => goals.map((x) => ({ ...x, ...ch[x.id] }))
const days = (goals: Goal[]) => {
  const out: Record<string, string[]> = {}
  for (const x of [...goals].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order))) (out[x.date] ??= []).push(x.title)
  return out
}
const rules = { capacity: 180, restDays: [3] } // sem estudo na quarta

describe('remarcar metas', () => {
  it('remarcar um dia inteiro cheio empurra todo o cronograma um dia, pulando a folga', () => {
    const gs = [
      g('2026-12-14', 90, { title: 'A1' }), g('2026-12-14', 90, { title: 'A2', order: 1 }),
      g('2026-12-15', 90, { title: 'B1' }), g('2026-12-15', 90, { title: 'B2', order: 1 }),
      g('2026-12-17', 90, { title: 'C1' }), g('2026-12-17', 90, { title: 'C2', order: 1 }),
    ]
    const out = days(apply(gs, reschedule(gs, [gs[0].id, gs[1].id], '2026-12-15', rules)))
    expect(out).toEqual({ '2026-12-15': ['A1', 'A2'], '2026-12-17': ['B1', 'B2'], '2026-12-18': ['C1', 'C2'] })
  })

  it('remarcar algumas metas só empurra até achar folga', () => {
    const gs = [
      g('2026-12-14', 60, { title: 'A1' }), g('2026-12-14', 60, { title: 'A2', order: 1 }),
      g('2026-12-15', 120, { title: 'B1' }), g('2026-12-15', 30, { title: 'B2', order: 1 }),
      g('2026-12-17', 60, { title: 'C1' }),
      g('2026-12-18', 180, { title: 'D1' }),
    ]
    const out = days(apply(gs, reschedule(gs, [gs[1].id], '2026-12-15', rules)))
    expect(out).toEqual({ '2026-12-14': ['A1'], '2026-12-15': ['A2', 'B1'], '2026-12-17': ['B2', 'C1'], '2026-12-18': ['D1'] })
  })

  it('não mexe em metas cumpridas e não deixa a data cair na folga', () => {
    const gs = [g('2026-12-15', 60, { title: 'X' }), g('2026-12-16', 30, { title: 'feita', done: true })]
    const ch = reschedule(gs, [gs[0].id], '2026-12-16', rules)
    expect(ch[gs[0].id].date).toBe('2026-12-17')
    expect(ch[gs[1].id]).toBeUndefined()
  })

  it('metas que estavam num dia que virou folga entram na fila ao empurrar', () => {
    const gs = [g('2026-12-15', 180, { title: 'B' }), g('2026-12-16', 180, { title: 'W' }), g('2026-12-17', 180, { title: 'C' })]
    const gs2 = [g('2026-12-14', 180, { title: 'A' }), ...gs]
    const out = days(apply(gs2, reschedule(gs2, [gs2[0].id], '2026-12-15', rules)))
    expect(out).toEqual({ '2026-12-15': ['A'], '2026-12-17': ['B'], '2026-12-18': ['W'], '2026-12-19': ['C'] })
  })

  it('um dia já acima do limite mantém a própria carga', () => {
    const gs = [g('2026-12-14', 60, { title: 'A' }), g('2026-12-15', 240, { title: 'B' })]
    const out = days(apply(gs, reschedule(gs, [gs[0].id], '2026-12-15', rules)))
    expect(out).toEqual({ '2026-12-15': ['A'], '2026-12-17': ['B'] })
  })

  it('empurrar o cronograma mantém a forma e pula a folga', () => {
    const gs = [g('2026-12-14', 60, { title: 'A' }), g('2026-12-15', 60, { title: 'B' }), g('2026-12-12', 60, { title: 'antes' })]
    const out = days(apply(gs, pushSchedule(gs, '2026-12-14', 1, rules)))
    expect(out).toEqual({ '2026-12-12': ['antes'], '2026-12-15': ['A'], '2026-12-17': ['B'] })
  })

  it('escada: revisão > atrasada remarcada > conteúdo novo', () => {
    const r = { ...rules, today: '2026-12-15' }
    const gs = [
      g('2026-12-14', 90, { title: 'atrasada' }),
      g('2026-12-15', 60, { title: 'novo 1' }), g('2026-12-15', 60, { title: 'novo 2', order: 1 }), g('2026-12-15', 60, { title: 'revisão', order: 2, kind: 'revisao' }),
      g('2026-12-17', 90, { title: 'novo 3' }),
    ]
    const after = apply(gs, reschedule(gs, [gs[0].id], '2026-12-15', r))
    expect(days(after)).toEqual({ '2026-12-15': ['revisão', 'atrasada'], '2026-12-17': ['novo 1', 'novo 2'], '2026-12-18': ['novo 3'] })
    expect(after[0].lateFrom).toBe('2026-12-14')
    expect(after.slice(1).every((x) => !x.lateFrom)).toBe(true)
  })

  it('conteúdo apenas adiado não passa na frente da atrasada já remarcada', () => {
    const r = { ...rules, today: '2026-12-15' }
    const gs = [g('2026-12-15', 60, { title: 'adiado' }), g('2026-12-17', 120, { title: 'atrasada', lateFrom: '2026-12-14' }), g('2026-12-17', 60, { title: 'novo', order: 1 })]
    expect(days(apply(gs, reschedule(gs, [gs[0].id], '2026-12-17', r)))).toEqual({ '2026-12-17': ['atrasada', 'adiado'], '2026-12-18': ['novo'] })
  })

  it('a atrasada que atrasa de novo mantém o dia original e entra antes das mais recentes', () => {
    const r = { ...rules, today: '2026-12-18' }
    const gs = [g('2026-12-14', 60, { title: 'recente', date: '2026-12-15' }), g('2026-12-17', 60, { title: 'antiga', lateFrom: '2026-12-10' })]
    const after = apply(gs, reschedule(gs, [gs[0].id, gs[1].id], '2026-12-18', r))
    expect(days(after)).toEqual({ '2026-12-18': ['antiga', 'recente'] })
    expect(after[1].lateFrom).toBe('2026-12-10')
  })

  it('respeita o tempo livre de cada dia, e um dia cheio de revisões não recebe metas', () => {
    const free: Record<string, number> = { '2026-12-15': 0, '2026-12-17': 60 }
    const r = { ...rules, today: '2026-12-15', free: (d: string) => free[d] ?? 180 }
    const gs = [g('2026-12-14', 60, { title: 'A' }), g('2026-12-14', 240, { title: 'maior que o dia', order: 1 }), g('2026-12-15', 60, { title: 'novo' })]
    expect(days(apply(gs, reschedule(gs, [gs[0].id, gs[1].id], '2026-12-15', r)))).toEqual({ '2026-12-17': ['A'], '2026-12-18': ['maior que o dia'], '2026-12-19': ['novo'] })
  })

  it('lista as atrasadas', () => {
    const gs = [g('2026-12-10', 60), g('2026-12-11', 60, { done: true }), g('2026-12-19', 60)]
    expect(overdueGoals(gs, '2026-12-19').map((x) => x.id)).toEqual([gs[0].id])
  })
})
