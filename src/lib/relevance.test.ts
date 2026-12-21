import { describe, expect, it } from 'vitest'
import type { Data, Plan, Topic } from '../types'
import { buildTree } from './tree'
import { fmtRel, relUnit, paretoSummary, paretoTiers, rowRelevance, rowTier, sortRowsByRelevance, subjectRelevance } from './relevance'
import { relevanceFix } from './fixes'
import { TEC_RELEVANCE, UFC_RELEVANCE } from './relevanceData'

const t = (id: string, parentId: string | null, order: number, extra: Partial<Topic> = {}): Topic => ({ id, updatedAt: 0, subjectId: 's', parentId, title: id, order, ...extra })

function setup(list: Topic[], relevance?: Record<string, number>) {
  const topics = Object.fromEntries(list.map((x) => [x.id, x]))
  const plan = { id: 'p', updatedAt: 0, name: 'P', subjects: [{ subjectId: 's', topicIds: list.map((x) => x.id), weight: 0, knowledge: 3 }], relevance } as unknown as Plan
  const data = { topics, plans: { p: plan } } as unknown as Data
  return { data, plan, rows: buildTree(data, list.map((x) => x.id)) }
}

describe('relevância (Pareto)', () => {
  it('separa os tópicos em faixas de 50% e 80% das questões', () => {
    const { data, plan } = setup([t('a', null, 0), t('b', null, 1), t('c', null, 2), t('d', null, 3), t('e', null, 4)], { a: 50, b: 20, c: 15, d: 15, e: 0 })
    const tiers = paretoTiers(data, plan)
    expect(['a', 'b', 'c', 'd', 'e'].map((id) => tiers.get(id))).toEqual([3, 2, 2, 1, 0])
    expect(paretoSummary(data, plan)).toMatchObject({ top: 3, total: 5 })
  })
  it('plano sem dados não tem faixas', () => {
    const { data, plan } = setup([t('a', null, 0)])
    expect(paretoTiers(data, plan).size).toBe(0)
    expect(subjectRelevance(data, plan, 's')).toBeNull()
  })
  it('tópico com subtópicos soma a relevância e herda a melhor faixa', () => {
    const { data, plan, rows } = setup([t('a', null, 0), t('a1', 'a', 0), t('a2', 'a', 1), t('b', null, 1)], { a1: 2, a2: 30, b: 10 })
    const a = rows.find((r) => r.topic.id === 'a')!
    expect(rowRelevance(plan, rows, a)).toBe(32)
    expect(rowTier(paretoTiers(data, plan), rows, a)).toBe(3)
    expect(subjectRelevance(data, plan, 's')).toBe(42)
  })
  it('ordena pelos mais cobrados mantendo subtópicos embaixo do pai e a numeração do edital', () => {
    const { plan, rows } = setup([t('a', null, 0), t('a1', 'a', 0), t('a2', 'a', 1), t('b', null, 1)], { a1: 1, a2: 3, b: 10 })
    expect(sortRowsByRelevance(plan, rows).map((r) => `${r.num} ${r.topic.id}`)).toEqual(['2 b', '1 a', '1.2 a2', '1.1 a1'])
  })
  it('formata a porcentagem', () => {
    expect([fmtRel(0), fmtRel(0.05), fmtRel(1.26), fmtRel(2), fmtRel(17.37)]).toEqual(['0%', '<0,1%', '1,3%', '2%', '17%'])
  })
})

describe('carga da relevância do TEC', () => {
  it('preenche só tópicos do plano sem valor e não repete', () => {
    const table = { p: { source: 'TEC', values: { a: 5, b: 3, fora: 9 } } }
    const { data } = setup([t('a', null, 0), t('b', null, 1)], { a: 1 })
    const [plan] = relevanceFix(data, table)
    expect(plan.relevance).toEqual({ a: 1, b: 3 })
    expect(plan.relevanceSource).toBe('TEC')
    data.plans.p = plan
    expect(relevanceFix(data, table)).toEqual([])
  })
  it('a tabela gerada cobre os planos jurídicos com valores válidos', () => {
    expect(Object.values(TEC_RELEVANCE).map((p) => p.name).sort()).toEqual(['AGU Unificado (AU, PF, PFN, BACEN)', 'DPU — Defensor Público Federal', 'ENAM 2027', 'ENAP 2027', 'Núcleo Jurídico'])
    for (const p of Object.values(TEC_RELEVANCE)) {
      const vals = Object.values(p.values)
      expect(vals.every((v) => v >= 0 && v <= 100)).toBe(true)
      expect(vals.reduce((a, v) => a + v, 0)).toBeLessThanOrEqual(100.5)
    }
  })
  it('UFC: % da nota, soma 100 e marca a unidade no plano', () => {
    const ufc = UFC_RELEVANCE['9f901176-3adc-5eb2-9aca-55146b4d3bb2']
    const sum = Object.values(ufc.values).reduce((a, v) => a + v, 0)
    expect(sum).toBeGreaterThan(99.9)
    expect(sum).toBeLessThan(100.1)
    const { data } = setup([t('a', null, 0)], {})
    const [plan] = relevanceFix(data, { p: { source: 'UFC', unit: 'pontos', values: { a: 2 } } })
    expect(plan.relevanceUnit).toBe('pontos')
    expect(relUnit(plan)).toBe('da nota')
    expect(relUnit(data.plans.p)).toBe('das questões')
  })
})
