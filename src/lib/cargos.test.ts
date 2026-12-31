import { describe, expect, it } from 'vitest'
import { CARGOS, COMPARE, DATES, GROUPS, coverage, examInCalendar, datesOf, fmtPeriod, reminderDraft, reminderFor, subjectWeights, topTopics, valueOf } from './cargos'
import { AGU_PLANS, AGU_UNIFICADO, DPU, ENAP } from './editaisData'
import { editaisFix } from './editais'
import type { Data, Plan } from '../types'

const topics = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { id, updatedAt: 0, subjectId: 's', parentId: null, title: id, order: 0 }]))
const mk = (id: string, topicIds: string[], relevance: Record<string, number>): Plan => ({ id, updatedAt: 0, name: id, org: '', role: '', color: '', createdAt: '2026-12-31', subjects: [{ subjectId: 's', topicIds, weight: 1, knowledge: 1 }], relevance })

describe('comparação dos cargos', () => {
  it('cada cargo aponta para o plano do seu edital', () => {
    expect(CARGOS.map((c) => c.planId)).toEqual([AGU_PLANS[0].id, AGU_PLANS[1].id, AGU_PLANS[2].id, DPU.id])
    expect(new Set(CARGOS.map((c) => c.planId)).size).toBe(4)
  })
  it('o que não vem do edital diz a fonte', () => {
    const rows = COMPARE.flatMap((g) => g.rows)
    for (const l of ['Honorários', 'Advocacia particular', 'Nomeados em 2024']) expect(rows.find((r) => r.label === l)?.source).toMatch(/^Fora do edital/)
  })
  it('cobertura pesa pela relevância e ignora tópico apagado', () => {
    const t = topics(['a', 'b', 'c'])
    const data = { topics: t } as unknown as Data
    const target = mk('t', ['a', 'b', 'c'], { a: 60, b: 30, c: 10 })
    expect(coverage(data, mk('s', ['a', 'c'], {}), target)).toBe(70)
    ;(t.c as { deleted?: boolean }).deleted = true
    expect(coverage(data, mk('s', ['a', 'c'], {}), target)).toBe(67)
  })
  it('grupos só têm nomes de matérias conhecidas em todos os cargos', () => {
    expect(GROUPS.pfn['Direito Tributário']).toBe('I')
    expect(GROUPS.pfn['Direito Constitucional']).toBe('III')
    expect(GROUPS.dpu['Direitos Humanos']).toBe('IV')
  })
})

describe('página de um cargo', () => {
  it('cada cargo tem valor em todas as linhas', () => {
    for (const c of CARGOS) for (const r of COMPARE.flatMap((g) => g.rows)) expect(valueOf(r, c.key)).toBeTruthy()
  })
  it('matérias e tópicos saem do mais cobrado para o menos', () => {
    const data = { topics: topics(['a', 'b', 'c']), subjects: { s: { id: 's', name: 'S', color: '', updatedAt: 0 } } } as unknown as Data
    const p = mk('p', ['a', 'b', 'c'], { a: 10, b: 90, c: 0 })
    expect(subjectWeights(data, p)).toEqual([{ id: 's', name: 'S', v: 100 }])
    expect(topTopics(data, p, 5).map((t) => t.id)).toEqual(['b', 'a'])
  })
  it('mostra só a prova do próprio cargo', () => {
    expect(datesOf('pf').filter((d) => d.examOf).map((d) => d.id)).toEqual(['data-agu-prova-pf'])
    expect(datesOf('dpu').every((d) => d.contest === 'dpu')).toBe(true)
  })
})

describe('datas dos concursos', () => {
  it('ids únicos, datas válidas e em dia/mês/ano', () => {
    expect(new Set(DATES.map((d) => d.id)).size).toBe(DATES.length)
    for (const d of DATES) expect(d.end == null || d.end > d.date).toBe(true)
    expect(fmtPeriod('2027-07-25')).toBe('25/07/2027')
    expect(fmtPeriod('2027-09-13', '2027-09-15')).toBe('13 a 15/09/2027')
    expect(fmtPeriod('2027-01-29', '2027-02-01')).toBe('29/01/2027 a 01/02/2027')
  })
  it('os lembretes que o app já cria usam o mesmo id e a mesma data', () => {
    const plans = Object.fromEntries([ENAP.id, AGU_UNIFICADO].map((id) => [id, mk(id, [], {})]))
    const { events } = editaisFix({ subjects: {}, topics: {}, logs: {}, goals: {}, reviews: {}, events: {}, plans } as unknown as Data)!
    expect(events).toHaveLength(5)
    for (const e of events) expect(DATES.find((d) => d.id === e.id)?.date).toBe(e.date)
  })
  it('reconhece lembrete criado, apagado e prova no calendário', () => {
    const d = DATES.find((x) => x.id === 'data-agu-prova-au')!
    const draft = reminderDraft(d)
    const ev = { ...draft, updatedAt: 1, kind: 'lembrete' as const }
    expect(reminderFor({ events: { [d.id]: ev } }, d)?.id).toBe(d.id)
    expect(reminderFor({ events: { [d.id]: { ...ev, deleted: true } } }, d)).toBeNull()
    const p = { ...mk(d.examOf!, [], {}), examDate: '2027-07-25' }
    expect(examInCalendar({ plans: { [p.id]: p } }, d)).toBe(true)
    expect(examInCalendar({ plans: { [p.id]: { ...p, archived: true } } }, d)).toBe(false)
  })
})
