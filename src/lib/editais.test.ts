import { describe, expect, it } from 'vitest'
import type { Data, Plan, Topic } from '../types'
import { editaisFix, pfnFix } from './editais'
import { AGU_ORIGINAL, AGU_PLANS, AGU_UNIFICADO, DPU, DPU_REMOVE, ENAP, ENAP_REMOVE, NEW_TOPICS, PFN_ESTIMATIVA, PFN_PESOS_ESTIMADOS, POLITICAS_ANTIGO } from './editaisData'
import { TEC_RELEVANCE } from './relevanceData'

const isNew = new Set(NEW_TOPICS.map((t) => t.id))
function base(): Data {
  const topics: Record<string, Topic> = {}
  const add = (id: string, subjectId: string) => (topics[id] ??= { id, updatedAt: 1, subjectId, parentId: null, title: id, order: 0 })
  ;[ENAP, DPU, ...AGU_PLANS].forEach((p) => p.subjects.forEach((ps) => ps.topicIds.filter((id) => !isNew.has(id)).forEach((id) => add(id, ps.subjectId))))
  ;[...ENAP_REMOVE, ...DPU_REMOVE].forEach((id) => add(id, 'x'))
  const mk = (id: string, topicIds: string[]): Plan => ({ id, updatedAt: 1, name: id, org: '', role: '', color: '', createdAt: '', subjects: [{ subjectId: 'x', topicIds, weight: 4, knowledge: 5 }], relevance: { ...TEC_RELEVANCE[id].values } })
  return {
    subjects: {}, topics, logs: {}, reviews: {}, cycles: {}, events: {}, goals: {}, bulletins: {}, devices: {}, challenges: {}, dayTemplates: {}, routineDays: {}, activities: {},
    plans: { [ENAP.id]: mk(ENAP.id, [...ENAP_REMOVE]), [DPU.id]: mk(DPU.id, [...DPU_REMOVE]), [AGU_UNIFICADO]: mk(AGU_UNIFICADO, [...AGU_ORIGINAL, 'meu']) },
    settings: { updatedAt: 0, reviewIntervals: [], weeklyGoalMin: 0, weeklyQuestionsGoal: 0 },
  } as Data
}
const ids = (p: Plan) => p.subjects.flatMap((s) => s.topicIds)

describe('planos conforme os editais de 29/12/2026', () => {
  it('dados: relevância cobre exatamente os tópicos de cada plano e soma 100%', () => {
    for (const p of [ENAP, DPU, ...AGU_PLANS]) {
      const list = p.subjects.flatMap((s) => s.topicIds)
      expect(new Set(list).size).toBe(list.length)
      expect(Object.keys(p.relevance).sort()).toEqual([...list].sort())
      expect(Math.abs(Object.values(p.relevance).reduce((a, b) => a + b, 0) - 100)).toBeLessThan(1)
    }
    const agu = new Set(AGU_PLANS.flatMap((p) => p.subjects.flatMap((s) => s.topicIds)))
    expect(AGU_ORIGINAL.filter((id) => !agu.has(id))).toEqual([])
  })
  it('ENAP perde o que o edital não cita, menos o que ela já estudou ou editou', () => {
    const d = base()
    const [kept, gone, edited] = ENAP_REMOVE
    d.topics[kept].done = true
    d.plans[ENAP.id].relevance![edited] = 9
    const p = editaisFix(d)!.plans.find((x) => x.id === ENAP.id)!
    expect(ids(p)).toContain(kept)
    expect(ids(p)).not.toContain(gone)
    expect(p.relevance![gone]).toBeUndefined()
    expect(p.relevance![edited]).toBe(9)
    expect(p.examDate).toBe('2027-03-21')
  })
  it('DPU: entra o conteúdo do edital, com a data da prova, e o TEC manda na ordem dentro do grupo', () => {
    const p = editaisFix(base())!.plans.find((x) => x.id === DPU.id)!
    expect(ids(p).sort()).toEqual(Object.keys(DPU.relevance).sort())
    expect(p.examDate).toBe('2027-03-14')
    expect(p.archived).toBe(true)
    // tópico que não caiu em nenhuma das 1.250 questões e não é novo continua em zero
    const tec = TEC_RELEVANCE[DPU.id].values
    for (const [id, v] of Object.entries(DPU.relevance)) if (tec[id] === 0) expect(v).toBe(0)
  })
  it('AGU vira três planos, leva o que ela acrescentou e encerra o antigo', () => {
    const d = base()
    d.topics.meu = { id: 'meu', updatedAt: 1, subjectId: 'x', parentId: null, title: 'Meu', order: 0 }
    const ch = editaisFix(d)!
    for (const a of AGU_PLANS) expect(ids(ch.plans.find((p) => p.id === a.id)!)).toContain('meu')
    expect(ch.plans.find((p) => p.id === AGU_UNIFICADO)!.archived).toBe(true)
  })
  it('não encerra o plano antigo se há metas pendentes nele, e não repete o que já existe', () => {
    const d = base()
    d.goals.g = { id: 'g', updatedAt: 1, date: '2027-05-01', order: 0, kind: 'estudo', title: '', subjectId: null, topicId: null, minutes: 60, note: '', planId: AGU_UNIFICADO }
    const ch = editaisFix(d)!
    expect(ch.plans.some((p) => p.id === AGU_UNIFICADO)).toBe(false)
    ch.topics.forEach((t) => (d.topics[t.id] = t))
    ch.plans.forEach((p) => (d.plans[p.id] = p))
    ch.events.forEach((e) => (d.events[e.id] = e))
    const again = editaisFix(d)!
    expect(again.topics).toEqual([])
    expect(again.events).toEqual([])
    expect(again.plans.map((p) => p.id)).toEqual([DPU.id, ENAP.id])
  })
  it('catálogo alinhado: nenhum tópico novo fica fora dos planos, e o antigo de políticas públicas só sai se não é usado', () => {
    const all = new Set([ENAP, DPU, ...AGU_PLANS].flatMap((p) => p.subjects.flatMap((s) => s.topicIds)))
    expect(NEW_TOPICS.filter((t) => !all.has(t.id))).toEqual([])
    const d = base()
    expect(editaisFix(d)!.topics.find((t) => t.id === POLITICAS_ANTIGO)?.deleted).toBe(true)
    d.topics[POLITICAS_ANTIGO].done = true
    expect(editaisFix(d)!.topics.some((t) => t.id === POLITICAS_ANTIGO)).toBe(false)
  })
  it('sem os planos jurídicos, não faz nada', () => {
    expect(editaisFix({ ...base(), plans: {} })).toBeNull()
  })
})

describe('caderno TEC da Fazenda Nacional no lugar da estimativa', () => {
  const novo = AGU_PLANS.find((p) => p.role === 'Procurador da Fazenda Nacional')!
  const antes = (): Data => {
    const d = base()
    const subjects = novo.subjects.map((ps) => ({ ...ps, weight: PFN_PESOS_ESTIMADOS[ps.subjectId] }))
    d.plans[novo.id] = { id: novo.id, updatedAt: 1, name: 'PFN', org: '', role: '', color: '', createdAt: '', subjects, relevance: { ...PFN_ESTIMATIVA }, relevanceSource: 'Estimativa' }
    return d
  }
  it('troca todos os números, os pesos e a fonte', () => {
    const p = pfnFix(antes())!
    expect(p.relevance).toEqual(novo.relevance)
    expect(p.subjects).toEqual(novo.subjects)
    expect(p.relevanceSource).toMatch(/^TEC · Procurador da Fazenda Nacional \(1\.330 questões\)/)
  })
  it('mantém o que ela mudou à mão e repetir não altera nada', () => {
    const d = antes()
    const [a] = Object.keys(novo.relevance)
    d.plans[novo.id].relevance![a] = 9
    d.plans[novo.id].relevance!.meu = 1
    const p = pfnFix(d)!
    expect(p.relevance).toEqual({ ...novo.relevance, [a]: 9, meu: 1 })
  })
  it('sem o plano neste aparelho, espera', () => expect(pfnFix(base())).toBeNull())
})
