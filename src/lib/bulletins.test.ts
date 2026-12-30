import { beforeEach, describe, expect, it } from 'vitest'
import type { Bulletin, BulletinGoal, Data } from '../types'
import { emptyData, live, mergeData, useStore } from '../store'
import { bulletinForecast, bulletinGoalOf, fixedPace, bulletinId, bulletinStreak, bulletinWeek, parseBulletinId, unread } from './bulletins'
import { morningMessage } from './notify'
import { planDay, reviewMinutes, routineOf } from './routine'
import { reviewsInScope, scopedLogs, scopeOf } from './stats'

const WED = '2026-12-23'
const FRI = '2026-12-25'
const read = (id: string, readAt: string | null): Bulletin => ({ id, updatedAt: 0, ...parseBulletinId(id), readAt })
const base = (bs: Bulletin[] = [], g: Partial<BulletinGoal> = {}): Data => ({ ...emptyData(), bulletins: Object.fromEntries(bs.map((b) => [b.id, b])), settings: { ...emptyData().settings, bulletins: g } })
const ids = (l: { court: 'stf' | 'stj'; number: number }[]) => l.map(bulletinId)
const day = (d: Data) => planDay(d, WED, { goals: [], reviews: [], logs: live(d.logs), plan: null, errorCount: 0 })

describe('meta semanal de informativos', () => {
  it('pede 1 de cada tribunal, do mais novo para o mais antigo', () => {
    expect(ids(bulletinWeek(base(), WED).next)).toEqual(['stf-1238', 'stj-911'])
    // sem edição nova (recesso), a semana seguinte desce para a anterior
    expect(ids(bulletinWeek(base([read('stf-1238', WED), read('stj-911', FRI)]), '2026-12-30').next)).toEqual(['stf-1237', 'stj-910'])
    // edição nova passa na frente
    expect(ids(bulletinWeek(base([read('stf-1238', WED)], { latest: { stf: 1239, stj: 911 } }), '2026-12-30').next)[0]).toBe('stf-1239')
  })

  it('são 76 do STF e 74 do STJ desde 2025', () => {
    expect([unread(base(), 'stf').length, unread(base(), 'stj').length]).toEqual([76, 74])
  })

  it('a partir de 01/03/2027 soma os atrasados', () => {
    expect(bulletinWeek(base(), '2027-02-28').target).toBe(2)
    expect(ids(bulletinWeek(base(), '2027-03-01').next)).toEqual(['stf-1238', 'stj-911', 'stf-1237', 'stj-910'])
  })

  it('lido antes da meta sai da fila sem contar na semana', () => {
    const w = bulletinWeek(base([read('stf-1238', null)]), WED)
    expect(w.done).toEqual([])
    expect(ids(w.next)).toEqual(['stf-1237', 'stj-911'])
  })

  it('conta semanas seguidas', () => {
    const d = base([read('stf-1236', '2026-12-09'), read('stj-909', '2026-12-11'), read('stf-1237', '2026-12-16'), read('stj-910', '2026-12-18')])
    expect(bulletinStreak(d, WED)).toBe(2)
    expect(bulletinStreak(base([], { perWeek: { stf: 0, stj: 0 } }), WED)).toBe(0)
  })

  it('mudar a meta vale desta semana em diante e não apaga a sequência', () => {
    const d = base([read('stf-1237', '2026-12-16'), read('stj-910', '2026-12-18')])
    const g = fixedPace(bulletinGoalOf(d.settings), { stf: 3, stj: 3 }, WED)
    const d2 = { ...d, settings: { ...d.settings, bulletins: g } }
    expect(bulletinWeek(d2, WED).target).toBe(6)
    expect(bulletinWeek(d2, '2027-03-03').target).toBe(6)
    expect(bulletinStreak(d2, WED)).toBe(1)
    // trocar de novo na mesma semana não vira uma meta passada
    expect(fixedPace(g, { stf: 2, stj: 2 }, FRI).past).toHaveLength(1)
    expect(fixedPace(g, { stf: 3, stj: 3 }, '2027-01-06')).toEqual(g)
  })

  it('previsão: 2026 antes de 2025; sem os atrasados não termina', () => {
    const y26 = bulletinForecast(base(), WED, 2026)!
    const y25 = bulletinForecast(base(), WED, 2025)!
    expect(y26 < y25).toBe(true)
    expect(bulletinForecast(base([], { perWeek: { stf: 0, stj: 0 }, extraFrom: null }), WED, 2026)).toBeNull()
  })

  it('não entra no bloco Hoje nem no resumo da manhã', () => {
    expect(day(base()).planned).toBe(0)
    expect(morningMessage(base(), WED)).toBeNull()
  })
})

describe('registro da leitura', () => {
  const st = useStore.getState
  const reading = { date: WED, subjectId: 's', topicId: null, minutes: 50, type: 'leitura' as const, qRight: 0, qTotal: 0, pages: 0, note: '', bulletinId: 'stf-1238' }
  const pend = () => live(st().reviews).filter((r) => r.status === 'pendente').map((r) => r.dueDate).sort()
  beforeEach(() => useStore.setState(emptyData()))

  it('marca como lido na data escolhida, conta no dia e agenda só as revisões pedidas', () => {
    st().saveLog({ ...reading, date: '2026-12-21' }, { bulletinReviews: [7, 30] })
    expect(st().bulletins['stf-1238']).toMatchObject({ court: 'stf', number: 1238, readAt: '2026-12-21' })
    expect(planDay(st(), '2026-12-21', { goals: [], reviews: [], logs: live(st().logs), plan: null, errorCount: 0 }).used).toBe(50)
    expect(pend()).toEqual(['2026-12-28', '2027-01-20'])
    useStore.setState(emptyData())
    st().saveLog(reading)
    expect(pend()).toEqual([])
  })

  it('mudar a data do registro leva a leitura e as revisões junto', () => {
    const id = st().saveLog(reading, { bulletinReviews: [7] })
    st().saveLog({ ...st().logs[id], date: '2026-12-20' })
    expect(st().bulletins['stf-1238'].readAt).toBe('2026-12-20')
    expect(pend()).toEqual(['2026-12-27'])
  })

  it('a revisão aparece em qualquer plano, leva 10 min e, feita, não mexe na leitura', () => {
    st().saveLog(reading, { bulletinReviews: [7] })
    const plan = st().savePlan({ name: 'UFC', org: '', role: '', color: '', createdAt: '', subjects: [] })
    const [r] = reviewsInScope(st(), scopeOf(st(), plan))
    expect(reviewMinutes(r, routineOf(st().settings))).toBe(10)
    expect(scopedLogs(st(), scopeOf(st(), plan))).toHaveLength(1)
    expect(morningMessage(st(), '2026-12-30')?.body).toContain('informativo STF 1238')
    st().saveLog({ ...reading, date: '2026-12-30', type: 'revisao', reviewId: r.id })
    expect(st().reviews[r.id].status).toBe('feita')
    expect(st().bulletins['stf-1238'].readAt).toBe(WED)
  })

  it('excluir o registro ou desmarcar devolve à fila, inclusive depois de sincronizar', () => {
    const id = st().saveLog(reading, { bulletinReviews: [7] })
    const old = { ...emptyData(), bulletins: { 'stf-1238': { ...st().bulletins['stf-1238'], updatedAt: 1 } } }
    st().remove('logs', id)
    expect(pend()).toEqual([])
    expect(unread(mergeData(st(), old), 'stf')[0]).toBe(1238)
    st().saveLog(reading)
    st().unreadBulletin('stf-1238')
    expect(live(st().logs)).toHaveLength(0)
  })
})
