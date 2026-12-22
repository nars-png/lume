import { beforeEach, describe, expect, it } from 'vitest'
import type { Bulletin, BulletinGoal, Data } from '../types'
import { emptyData, live, mergeData, useStore } from '../store'
import { bulletinForecast, bulletinId, bulletinsForDay, bulletinStreak, bulletinWeek, parseBulletinId, unread } from './bulletins'
import { morningMessage } from './notify'
import { planDay } from './routine'

const WED = '2026-12-23'
const FRI = '2026-12-25'
const read = (id: string, readAt: string | null): Bulletin => ({ id, updatedAt: 0, ...parseBulletinId(id), readAt })
const base = (bs: Bulletin[] = [], g: Partial<BulletinGoal> = {}, limit?: number): Data => ({ ...emptyData(), bulletins: Object.fromEntries(bs.map((b) => [b.id, b])), settings: { ...emptyData().settings, bulletins: g, goalDayMin: limit } })
const ids = (l: { court: 'stf' | 'stj'; number: number }[]) => l.map(bulletinId)
const day = (d: Data, t: string) => planDay(d, t, { goals: [], reviews: [], logs: live(d.logs), plan: null, errorCount: 0 })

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

  it('divide pelos dias de leitura e não puxa outro depois de ler o do dia', () => {
    expect(ids(bulletinsForDay(base(), WED))).toEqual(['stf-1238'])
    expect(bulletinsForDay(base([read('stf-1238', WED)]), WED)).toEqual([])
    expect(ids(bulletinsForDay(base([read('stf-1238', WED)]), FRI))).toEqual(['stj-911'])
    expect(ids(bulletinsForDay(base(), FRI))).toEqual(['stf-1238', 'stj-911'])
    expect(bulletinsForDay(base(), '2026-12-24')).toEqual([])
    expect(bulletinsForDay(base([], { on: false }), WED)).toEqual([])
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

  it('previsão: 2026 antes de 2025; sem os atrasados não termina', () => {
    const y26 = bulletinForecast(base(), WED, 2026)!
    const y25 = bulletinForecast(base(), WED, 2025)!
    expect(y26 < y25).toBe(true)
    expect(bulletinForecast(base([], { perWeek: { stf: 0, stj: 0 }, extraFrom: null }), WED, 2026)).toBeNull()
  })

  it('respeita o limite do dia e desconta o que já foi lido', () => {
    const d = day(base([], {}, 30), WED)
    expect(d.bulletins).toEqual([])
    expect(ids(d.later.bulletins)).toEqual(['stf-1238'])
    expect(day(base(), WED).planned).toBe(45)
    expect(day(base([read('stf-1238', WED)]), WED).used).toBe(45)
  })

  it('aparece no resumo da manhã', () => {
    expect(morningMessage(base(), WED)?.body).toContain('Ler o informativo STF 1238 (45min)')
  })
})

describe('registro do informativo', () => {
  beforeEach(() => useStore.setState(emptyData()))
  it('registrar o tempo marca como lido e o tempo não conta em dobro', () => {
    const st = useStore.getState()
    st.saveLog({ date: WED, subjectId: 's', topicId: null, minutes: 50, type: 'leitura', qRight: 0, qTotal: 0, pages: 0, note: '', bulletinId: 'stf-1238' })
    const d = useStore.getState()
    expect(d.bulletins['stf-1238']).toMatchObject({ court: 'stf', number: 1238, readAt: WED })
    expect(day(d, WED).used).toBe(50)
  })
  it('desmarcar volta para a fila, inclusive depois de sincronizar', () => {
    const st = useStore.getState()
    st.readBulletin('stj-911', WED)
    const old = { ...emptyData(), bulletins: { 'stj-911': { ...useStore.getState().bulletins['stj-911'], updatedAt: 1 } } }
    st.remove('bulletins', 'stj-911')
    expect(unread(mergeData(useStore.getState(), old), 'stj')[0]).toBe(911)
  })
})
