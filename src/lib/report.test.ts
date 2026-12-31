import { describe, expect, it } from 'vitest'
import type { Review, StudyLog } from '../types'
import { addDays } from './date'
import { buildReport, compareRates, measure, openingPeriod, periodLabel, periodOf, type MetricId, type Report, type ReportInput } from './report'

let n = 0
const log = (date: string, p: Partial<StudyLog> = {}): StudyLog => ({ id: String(n++), updatedAt: 0, date, subjectId: 's', topicId: null, minutes: 60, type: 'questoes', qRight: 0, qTotal: 0, pages: 0, note: '', ...p })
const rev = (dueDate: string, p: Partial<Review> = {}): Review => ({ id: String(n++), updatedAt: 0, topicId: 't', subjectId: 's', dueDate, intervalDays: 7, sourceDate: dueDate, status: 'pendente', ...p })
const input = (p: Partial<ReportInput> = {}): ReportInput => ({ logs: [], reviews: [], restDays: [0], ...p })
const days = (from: string, count: number, p: Partial<StudyLog> = {}) => Array.from({ length: count }, (_, i) => log(addDays(from, i), p))
const get = (r: Report, id: MetricId) => r.metrics.find((m) => m.id === id)!

describe('períodos', () => {
  it('mês, trimestre e semestre, inclusive na virada do ano', () => {
    expect(periodOf('mes', '2027-01-15', -1)).toMatchObject({ start: '2026-12-01', end: '2026-12-31' })
    expect(periodOf('trimestre', '2027-02-15')).toMatchObject({ start: '2027-01-01', end: '2027-03-31' })
    expect(periodOf('semestre', '2027-02-15', -1)).toMatchObject({ start: '2026-07-01', end: '2026-12-31' })
    expect(['mes', 'trimestre', 'semestre'].map((k) => periodLabel(periodOf(k as 'mes', '2027-08-10')))).toEqual(['agosto de 2027', '3º trimestre de 2027', '2º semestre de 2027'])
  })
  it('na primeira semana do mês abre o anterior, que tem o que mostrar', () => {
    const logs = [log('2026-12-10')]
    expect(openingPeriod('mes', logs, '2027-01-05').start).toBe('2026-12-01')
    expect(openingPeriod('mes', logs, '2027-01-08').start).toBe('2027-01-01')
    expect(openingPeriod('mes', [log('2027-01-02')], '2027-01-05').start).toBe('2027-01-01')
  })
})

describe('medidas', () => {
  it('não conta contra ela a folga nem os dias antes do primeiro registro', () => {
    // 03/12/2026 é quinta; 06/12 é domingo, folga sem estudo
    const m = measure(input({ logs: [log('2026-12-03'), log('2026-12-07')] }), '2026-12-01', '2026-12-08', '2027-01-01')
    expect(m).toMatchObject({ from: '2026-12-03', days: 5, constancy: { hit: 2, of: 5 }, minutes: 120 })
  })
  it('revisão em dia tem dois dias de tolerância; a que ainda está no prazo fica fora da conta', () => {
    const reviews = [
      rev('2027-01-05', { status: 'feita', doneAt: '2027-01-07' }),
      rev('2027-01-05', { status: 'feita', doneAt: '2027-01-08' }),
      rev('2027-01-05'),
      rev('2027-01-09'),
      rev('2027-01-05', { status: 'ignorada' }),
    ]
    expect(measure(input({ logs: [log('2027-01-01')], reviews }), '2027-01-01', '2027-01-10', '2027-01-10').onTime).toEqual({ hit: 1, of: 3 })
  })
})

describe('comparação justa', () => {
  it('poucas questões ou diferença pequena não viram melhora nem piora', () => {
    expect(compareRates({ hit: 9, of: 10 }, { hit: 50, of: 100 }, 30)).toBe('pouco')
    expect(compareRates({ hit: 80, of: 100 }, { hit: 76, of: 100 }, 30)).toBe('igual')
    expect(compareRates({ hit: 85, of: 100 }, { hit: 70, of: 100 }, 30)).toBe('subiu')
    expect(compareRates({ hit: 70, of: 100 }, { hit: 85, of: 100 }, 30)).toBe('caiu')
    expect(compareRates({ hit: 40, of: 40 }, { hit: 40, of: 40 }, 30)).toBe('igual')
  })

  it('mês em curso é comparado com os mesmos dias do anterior', () => {
    // dezembro: uma hora por dia até o dia 10 e três horas depois
    const logs = [...days('2026-12-01', 10), ...days('2026-12-11', 21, { minutes: 180 }), ...days('2027-01-01', 10, { minutes: 90 })]
    const r = buildReport(input({ logs }), periodOf('mes', '2027-01-10'), '2027-01-10')
    expect(r.closed).toBe(false)
    expect(r.before).toMatchObject({ from: '2026-12-01', to: '2026-12-10', minutes: 600 })
    expect(get(r, 'tempo')).toMatchObject({ now: 90, before: 60, verdict: 'subiu', best: null, record: true })
    // com o mês fechado, vale o mês inteiro
    const closed = buildReport(input({ logs }), periodOf('mes', '2027-01-10'), '2027-02-01')
    expect(closed.before).toMatchObject({ to: '2026-12-31' })
    expect(get(closed, 'tempo').verdict).toBe('caiu')
  })

  it('hoje só entra na conta depois do primeiro registro do dia', () => {
    const logs = [...days('2026-12-01', 31), ...days('2027-01-01', 9)]
    expect(buildReport(input({ logs }), periodOf('mes', '2027-01-10'), '2027-01-10').now.to).toBe('2027-01-09')
  })

  it('se ela começou no meio do período anterior, conta a partir do primeiro registro', () => {
    const logs = [...days('2026-12-03', 29), ...days('2027-01-01', 40)]
    const r = buildReport(input({ logs }), periodOf('trimestre', '2027-01-20'), '2027-01-20')
    expect(r.before).toMatchObject({ from: '2026-12-03', to: '2026-12-22' })
  })

  it('sem período anterior com uma semana de dados não há comparação', () => {
    const r = buildReport(input({ logs: [...days('2026-12-28', 4), ...days('2027-01-01', 20)] }), periodOf('mes', '2027-01-20'), '2027-01-20')
    expect(r.before).toBeNull()
    expect(r.metrics.every((m) => m.verdict === 'pouco' && !m.record && m.before == null)).toBe(true)
  })

  it('mostra o melhor entre os anteriores, sem confundir com o último', () => {
    const logs = [...days('2026-11-01', 30, { minutes: 200 }), ...days('2026-12-01', 31, { minutes: 60 }), ...days('2027-01-01', 31, { minutes: 120 })]
    const m = get(buildReport(input({ logs }), periodOf('mes', '2027-01-10'), '2027-02-01'), 'tempo')
    expect(m).toMatchObject({ verdict: 'subiu', record: false, best: { value: 200, period: { start: '2026-11-01' } } })
  })

  it('compara o acerto por disciplina', () => {
    const logs = [...days('2026-12-01', 31, { qRight: 5, qTotal: 10 }), ...days('2027-01-01', 31, { qRight: 8, qTotal: 10 }), log('2027-01-05', { subjectId: 'z', qRight: 5, qTotal: 5 })]
    const r = buildReport(input({ logs }), periodOf('mes', '2027-01-10'), '2027-02-01')
    expect(r.subjects.map((s) => [s.subjectId, s.verdict])).toEqual([['s', 'subiu'], ['z', 'pouco']])
  })
})
