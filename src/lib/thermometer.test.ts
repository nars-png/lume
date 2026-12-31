import { describe, expect, it } from 'vitest'
import type { Data, StudyLog, Topic } from '../types'
import { emptyData } from '../store'
import { ENAP } from './editaisData'
import { AREAS, mockRecipe, readThermometer, split } from './thermometer'

const T = '2027-02-01'
let n = 0
const log = (subjectId: string, qRight: number, qTotal: number, p: Partial<StudyLog> = {}): StudyLog => ({ id: 'l' + n++, updatedAt: 0, date: T, subjectId, topicId: null, minutes: 0, type: 'questoes', qRight, qTotal, pages: 0, note: '', ...p })
function base(logs: StudyLog[] = []): Data {
  const topics: Record<string, Topic> = {}
  ENAP.subjects.forEach((ps) => ps.topicIds.forEach((id, i) => (topics[id] = { id, updatedAt: 0, subjectId: ps.subjectId, parentId: null, title: id, order: i })))
  return {
    ...emptyData(), topics, logs: Object.fromEntries(logs.map((l) => [l.id, l])),
    plans: { [ENAP.id]: { id: ENAP.id, updatedAt: 0, name: 'ENAP', org: '', role: '', color: '', createdAt: '', subjects: ENAP.subjects, relevance: ENAP.relevance } },
  }
}
const read = (logs: StudyLog[] = []) => readThermometer(base(logs), T)!
const all = (right: number, total: number, p: Partial<StudyLog> = {}) => AREAS.map((a) => log(a.subjectId, right, total, p))
const area = (r: ReturnType<typeof read>, k: string) => r.areas.find((a) => a.key === k)!
const sim = { routine: 'simulado' as const, mockPlan: ENAP.id }

describe('termômetro do ENAP', () => {
  it('sem plano não aparece; sem questões não arrisca', () => {
    expect(readThermometer(emptyData(), T)).toBeNull()
    const r = read()
    expect(r.status).toBe('vazio')
    expect(r.areas.every((a) => a.score === null)).toBe(true)
    expect(r.areas.reduce((s, a) => s + a.questions, 0)).toBeCloseTo(80)
  })
  it('todo tópico do plano cai em uma matéria do edital', () => {
    const topics = ENAP.subjects.flatMap((s) => s.topicIds.map((id) => ({ s: s.subjectId, id })))
    for (const { s, id } of topics) expect(read([log(s, 1, 1, { topicId: id })]).answered).toBe(1)
  })
  it('com muitas questões a faixa fecha em torno do acerto e o status segue os 48', () => {
    const ok = read(all(160, 200))
    expect(ok.mid).toBe(64)
    expect(ok.status).toBe('acima')
    expect(ok.high - ok.low).toBeLessThan(14)
    expect(read(all(120, 200)).status).toBe('linha')
    expect(read(all(60, 200)).status).toBe('abaixo')
  })
  it('poucas questões não dão falsa segurança', () => {
    const r = read(all(2, 2))
    expect(r.status).toBe('cedo')
    expect(r.low).toBeLessThan(48)
    // uma matéria ótima não mede as outras
    expect(read([log(AREAS[0].subjectId, 100, 100)]).status).toBe('cedo')
  })
  it('mais questões com o mesmo acerto estreitam a faixa', () => {
    const w = [1, 2, 10, 50].map((k) => { const r = read(all(3 * k, 4 * k)); return r.high - r.low })
    expect([...w].sort((a, b) => b - a)).toEqual(w)
    expect(new Set(w).size).toBe(4)
  })
  it('simulado do ENAP vale o dobro; o de outro concurso vale como questão comum', () => {
    const id = AREAS[0].subjectId
    expect(area(read([log(id, 10, 10, sim), log(id, 0, 10)]), 'const').score).toBeCloseTo(2 / 3)
    expect(area(read([log(id, 10, 10, { ...sim, mockPlan: 'ufc' }), log(id, 0, 10)]), 'const').score).toBeCloseTo(0.5)
    expect(area(read([log(id, 7, 10, sim)]), 'const').score).toBeCloseTo(0.7)
    expect(area(read([log(id, 7, 10)]), 'const').score).toBeNull()
  })
  it('não conta erro refeito, questão antiga nem futura', () => {
    const id = AREAS[0].subjectId
    const r = read([log(id, 15, 30, { redo: { right: 5, total: 10 } }), log(id, 50, 50, { date: '2026-10-01' }), log(id, 50, 50, { date: '2027-02-02' })])
    expect(area(r, 'const').daily).toEqual({ right: 10, total: 20 })
  })
  it('assuntos de outras disciplinas vão para a matéria do edital', () => {
    const r = read([
      log('058e759e-5bfc-5d93-b4b1-2dafaf3a9920', 1, 1, { topicId: '4719c76b-d6a5-52e5-83f7-9e964b5d00c1' }),
      log('058e759e-5bfc-5d93-b4b1-2dafaf3a9920', 9, 9),
      log('20a61739-b0a3-5d32-8d39-176d7f5d7d48', 1, 1, { topicId: 'd14b61ff-8769-5f55-8f8a-c799e8e28a1e' }),
    ])
    expect(area(r, 'pc').daily.total).toBe(1)
    expect(area(r, 'tgd').daily.total).toBe(1)
    expect(r.answered).toBe(2)
  })
  it('o ganho aponta a matéria com mais acertos a recuperar', () => {
    const logs = all(80, 100)
    logs[3] = log(AREAS[3].subjectId, 40, 100)
    const top = [...read(logs).areas].sort((a, b) => b.gain! - a.gain!)[0]
    expect(top.key).toBe('pc')
    expect(top.next).toHaveLength(2)
  })
  it('a receita do caderno soma o total e cobre todas as matérias', () => {
    for (const q of [40, 80]) {
      const x = mockRecipe(read(), q)
      expect(x.reduce((s, a) => s + a.q, 0)).toBe(q)
      expect(Math.min(...x.map((a) => a.q))).toBeGreaterThan(q / 20)
    }
    expect(split(10, [1 / 3, 1 / 3, 1 / 3])).toEqual([4, 3, 3])
  })
  it('a faixa acerta a nota simulada em pelo menos 8 de cada 10 provas', () => {
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const bin = (k: number, p: number) => { let c = 0; for (let i = 0; i < k; i++) if (rnd() < p) c++; return c }
    let hit = 0
    const runs = 150
    for (let i = 0; i < runs; i++) {
      const p = AREAS.map(() => 0.35 + 0.55 * rnd())
      const r = read(AREAS.map((a, j) => log(a.subjectId, bin(6, p[j]), 6, sim)))
      // divisão real das questões sorteada entre a estimativa e a divisão igual
      const mix = rnd()
      const real = split(80, r.areas.map((a) => (mix * (2 * a.questions - 10) + (1 - mix) * 10) / 80))
      const grade = real.reduce((s, q, j) => s + bin(q, p[j]), 0)
      if (grade >= r.low && grade <= r.high) hit++
    }
    expect(hit / runs).toBeGreaterThanOrEqual(0.8)
  })
})
