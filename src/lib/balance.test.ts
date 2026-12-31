import { describe, expect, it } from 'vitest'
import type { Data, Goal, Review, StudyLog } from '../types'
import { emptyData, mergeData } from '../store'
import { backupDue } from './backup'
import { balanceWeek, goalOutcome, lookAhead, weekBalance, weekTips, type BalanceInput } from './balance'

const MON = '2027-01-04'
const SUN = '2027-01-10'
const goal = (id: string, p: Partial<Goal> = {}): Goal => ({ id, updatedAt: 0, date: MON, order: 0, kind: 'estudo', title: id, subjectId: 's', topicId: null, minutes: 60, note: '', ...p })
const rev = (id: string, p: Partial<Review> = {}): Review => ({ id, updatedAt: 0, topicId: id, subjectId: 's', dueDate: MON, intervalDays: 7, sourceDate: '2026-12-28', status: 'pendente', ...p })
const log = (id: string, p: Partial<StudyLog> = {}): StudyLog => ({ id, updatedAt: 0, date: MON, subjectId: 's', topicId: null, minutes: 60, type: 'questoes', qRight: 0, qTotal: 0, pages: 0, note: '', ...p })
const input = (p: Partial<BalanceInput> = {}): BalanceInput => ({ goals: [], reviews: [], logs: [], plan: null, ...p })
const base = (p: Partial<Data['settings']> = {}): Data => ({ ...emptyData(), settings: { ...emptyData().settings, restDays: [0], goalDayMin: 120, ...p } })

describe('balanço da semana', () => {
  it('no domingo abre a semana atual; nos outros dias, a última que fechou', () => {
    expect(balanceWeek(SUN)).toBe(MON)
    expect(balanceWeek('2027-01-11')).toBe(MON)
    expect(balanceWeek('2027-01-16')).toBe(MON)
  })

  it('separa o que foi cumprido do que ficou para trás, mesmo depois de remarcar', () => {
    const goals = [
      goal('feita', { done: true, doneAt: '2027-01-05' }),
      goal('depois', { done: true, doneAt: '2027-01-12' }),
      goal('remarcada', { date: '2027-01-13', lateFrom: '2027-01-06' }),
      goal('atrasada'),
      goal('hoje', { date: SUN }),
      goal('outra-semana', { date: '2027-01-12' }),
    ]
    const b = weekBalance(base(), input({ goals }), MON, SUN)
    expect(Object.fromEntries(b.goals.map((x) => [x.goal.id, x.outcome]))).toEqual({ feita: 'feita', depois: 'depois', remarcada: 'remarcada', atrasada: 'atrasada', hoje: 'aberta' })
    expect([b.goalsDone, b.doneMin, b.plannedMin, b.closed]).toEqual([1, 60, 300, true])
    expect(goalOutcome(goals[4], SUN, '2027-01-11')).toBe('atrasada')
  })

  it('conta uma revisão por assunto, sem as mais antigas que ela deu baixa junto', () => {
    const reviews = [
      rev('a1', { topicId: 'a', status: 'feita', doneAt: '2027-01-05' }),
      rev('a2', { topicId: 'a', status: 'feita', doneAt: '2027-01-05', dueDate: '2027-01-05' }),
      rev('b1', { topicId: 'b' }),
      rev('b2', { topicId: 'b', dueDate: '2027-01-06' }),
      rev('c', { status: 'feita', doneAt: '2027-01-12' }),
      rev('futura', { dueDate: '2027-01-12' }),
      rev('ignorada', { status: 'ignorada' }),
    ]
    const b = weekBalance(base(), input({ reviews }), MON, '2027-01-13')
    expect([b.reviewsDone, b.reviewsLeft]).toEqual([1, 2])
  })

  it('traz tempo, questões, simulado e informativos da semana', () => {
    const d = base()
    d.bulletins = { 'stf-1238': { id: 'stf-1238', updatedAt: 0, court: 'stf', number: 1238, readAt: '2027-01-07' } }
    const logs = [log('a', { qRight: 8, qTotal: 10 }), log('m', { date: SUN, routine: 'simulado', qRight: 30, qTotal: 40 }), log('fora', { date: '2027-01-11' })]
    const b = weekBalance(d, input({ logs }), MON, SUN)
    expect([b.minutes, b.days, b.qRight, b.qTotal]).toEqual([120, 2, 38, 50])
    expect(b.mock).toEqual({ done: true, right: 30, total: 40 })
    expect(b.bulletins).toEqual({ done: 1, target: 2 })
    expect(weekBalance(base({ routine: { mockDay: null } }), input(), MON, SUN).mock).toBeNull()
  })
})

describe('ajustes sugeridos', () => {
  const tips = (d: Data, i: BalanceInput, t = SUN) => weekTips(d, i, weekBalance(d, i, MON, t), t)

  it('semana em dia não pede ajuste', () => {
    expect(tips(base(), input({ goals: [goal('a', { done: true, doneAt: MON })] }))).toEqual([])
  })

  it('no domingo olha a semana seguinte; no meio da semana, o resto dela', () => {
    expect(lookAhead(base(), input(), SUN)).toMatchObject({ from: '2027-01-11', to: '2027-01-17', next: true, freeMin: 720 })
    expect(lookAhead(base(), input(), '2027-01-14')).toMatchObject({ from: '2027-01-14', to: '2027-01-17', next: false, freeMin: 360 })
  })

  it('avisa das atrasadas e, se a semana que vem não cabe, aponta as menos cobradas', () => {
    const d = base()
    d.topics = Object.fromEntries(['muito', 'pouco'].map((id) => [id, { id, updatedAt: 0, subjectId: 's', parentId: null, title: id, order: 0 }]))
    d.plans = { p: { id: 'p', updatedAt: 0, name: 'P', org: '', role: '', color: '', createdAt: '', subjects: [{ subjectId: 's', topicIds: ['muito', 'pouco'], weight: 0, knowledge: 3 }], relevance: { muito: 90, pouco: 1 } } }
    const goals = [goal('late'), goal('m', { date: '2027-01-11', topicId: 'muito', minutes: 360 }), goal('p', { date: '2027-01-12', topicId: 'pouco', minutes: 330 })]
    const [a, c, ...rest] = tips(d, input({ goals }))
    expect(a).toMatchObject({ kind: 'atrasadas', minutes: 60 })
    expect(c).toMatchObject({ kind: 'cheia', over: 30, cut: [{ id: 'p' }] })
    expect(rest).toEqual([])
  })

  it('só fala em reduzir o ritmo depois de duas semanas abaixo de 70%', () => {
    const done = (id: string, date: string) => goal(id, { date, done: true, doneAt: date })
    const moved = (id: string, from: string) => goal(id, { date: '2027-01-20', lateFrom: from, minutes: 90 })
    const one = [done('a', MON), moved('b', MON)]
    expect(tips(base(), input({ goals: one })).map((x) => x.kind)).toEqual([])
    const two = [...one, done('c', '2026-12-28'), moved('d', '2026-12-28')]
    expect(tips(base(), input({ goals: two, logs: [log('x', { minutes: 720 })] }))).toEqual([{ kind: 'ritmo', pct: [40, 40], perDay: 60, limit: 120 }])
  })

  it('aponta a matéria com pior acerto, se houver questões suficientes', () => {
    const logs = [log('a', { qRight: 6, qTotal: 12 }), log('b', { subjectId: 'z', qRight: 0, qTotal: 5 })]
    expect(tips(base(), input({ logs }))).toEqual([{ kind: 'materia', subjectId: 's', pct: 50, total: 12 }])
  })
})

describe('lembrete de backup', () => {
  const withLog = (date: string, lastBackup?: string): Data => ({ ...base({ lastBackup }), logs: { a: log('a', { date }) } })
  it('avisa depois de 7 dias, e não para quem começou agora', () => {
    expect(backupDue(withLog(MON, '2027-01-03'), '2027-01-09')).toBe(false)
    expect(backupDue(withLog(MON, '2027-01-03'), '2027-01-10')).toBe(true)
    expect(backupDue(withLog(MON), '2027-01-05')).toBe(false)
    expect(backupDue(withLog(MON), '2027-01-11')).toBe(true)
  })

  it('ao sincronizar vale o backup mais recente, sem trocar os ajustes mais novos', () => {
    const pc = base({ updatedAt: 1, goalDayMin: 180, lastBackup: '2027-01-10' })
    const cel = base({ updatedAt: 2, goalDayMin: 240, lastBackup: '2027-01-03' })
    for (const m of [mergeData(pc, cel), mergeData(cel, pc)]) expect(m.settings).toMatchObject({ goalDayMin: 240, lastBackup: '2027-01-10' })
  })
})
