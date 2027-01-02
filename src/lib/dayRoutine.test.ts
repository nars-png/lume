import { describe, expect, it } from 'vitest'
import type { Data, DayBlock, StudyLog } from '../types'
import { assignWeekday, dayOf, dayTip, doneByBlock, endOf, freezePast, NORMAL, nowAndNext, place, PRESETS, REST, suggestedStart, switchTemplate, takeOver, kindsOf, templatesOf, totalsByKind } from './dayRoutine'

const data = (x: Partial<Data> = {}, dayStart?: string) => ({ dayTemplates: {}, routineDays: {}, settings: { dayStart }, ...x }) as unknown as Data
const normal = PRESETS[0].blocks
const find = (bs: DayBlock[], title: string) => bs.find((b) => b.title === title)!
const clean = (bs: DayBlock[]) => bs.every((b, i) => !i || bs[i - 1].start + bs[i - 1].min <= b.start)
const log = (minutes: number, h?: number) => ({ id: 'l' + Math.random(), date: '2027-01-04', minutes, createdAt: h == null ? undefined : new Date(2027, 0, 4, Math.floor(h), (h % 1) * 60).getTime() }) as StudyLog

describe('modelos', () => {
  it('cobrem o dia sem buraco nem sobreposição, e a semana inteira uma vez', () => {
    for (const p of PRESETS) p.blocks.forEach((b, i) => i && expect(endOf(p.blocks[i - 1])).toBe(b.start))
    expect(PRESETS.flatMap((p) => p.weekdays).sort()).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('antes do começo é descanso; depois segue o dia da semana', () => {
    const d = data({}, '2027-01-04')
    expect(dayOf(d, '2027-01-02').templateId).toBe(REST)
    expect(dayOf(d, '2027-01-04').templateId).toBe(NORMAL)
    expect(dayOf(d, '2027-01-10').templateId).toBe('modelo-domingo')
    expect([suggestedStart('2027-01-02'), suggestedStart('2027-01-03'), suggestedStart('2027-01-05')]).toEqual(['2027-01-04', '2027-01-04', '2027-01-05'])
  })
  it('dia da semana pertence a um modelo só', () => {
    const ch = assignWeekday(templatesOf(data()), 'modelo-leve', 6)
    expect(ch.find((x) => x.id === 'modelo-leve')!.weekdays).toEqual([6])
    expect(ch.find((x) => x.id === NORMAL)!.weekdays).toEqual([1, 2, 3, 4, 5])
  })
  it('guarda os dias passados antes de mudar o modelo', () => {
    const d = data({ routineDays: { '2027-01-05': { id: '2027-01-05', updatedAt: 1, templateId: REST, blocks: [] } } }, '2027-01-04')
    expect(freezePast(d, '2027-01-07').map((x) => x.id)).toEqual(['2027-01-04', '2027-01-06'])
  })
})

describe('encaixe', () => {
  it('alongar o almoço come o descanso e não mexe na tarde', () => {
    const r = place(normal, { ...find(normal, 'Almoço'), min: 90 })!
    expect(find(r, 'TV e soneca')).toMatchObject({ start: 750, min: 120 })
    expect(find(r, 'Estudo da tarde').start).toBe(870)
    expect(clean(r)).toBe(true)
  })
  it('começar atrasado empurra os seguintes até a folga absorver', () => {
    const r = place(normal, { ...find(normal, 'Estudo da tarde'), start: 16 * 60 })!
    expect(find(r, 'Advocacia')).toMatchObject({ start: 18 * 60 + 15, min: 90 })
    expect(find(r, 'Leitura até o sono').start).toBe(20 * 60)
    expect(clean(r)).toBe(true)
  })
  it('bloco adiantado encurta o anterior', () => {
    const r = place(normal, { ...find(normal, 'Academia e banho'), start: 450, min: 150 })!
    expect(find(r, 'Estudo com café').min).toBe(60)
  })
  it('recusa o que passa da meia-noite', () => {
    expect(place(normal, { id: 'x', kind: 'trabalho', title: '', start: 23 * 60, min: 120 })).toBeNull()
  })
  const dentist = { id: 'd', kind: 'fora', title: 'Dentista', start: 480, min: 210 }
  it('imprevisto toma o horário e a tarde fica onde está', () => {
    const r = takeOver(normal, dentist)!
    expect(r.map((b) => b.title).slice(0, 4)).toEqual(['Estudo com café', 'Dentista', 'Almoço', 'TV e soneca'])
    expect(find(r, 'Almoço')).toMatchObject({ start: 690, min: 30 })
    expect(find(r, 'Estudo da tarde').start).toBe(870)
    expect(clean(r)).toBe(true)
    expect(takeOver(normal, { ...dentist, start: 23 * 60 })).toBeNull()
  })
  it('imprevisto no meio divide o bloco em dois', () => {
    const r = takeOver(normal, { ...dentist, start: 750, min: 60 })!
    const two = r.filter((b) => b.title === 'TV e soneca')
    expect(two.map((b) => [b.start, b.min])).toEqual([[720, 30], [810, 60]])
    expect(new Set(r.map((b) => b.id)).size).toBe(r.length)
  })
  it('trocar de modelo mantém o imprevisto', () => {
    const r = switchTemplate(takeOver(normal, dentist)!, PRESETS[2])
    expect(find(r, 'Dentista').start).toBe(480)
    expect(clean(r)).toBe(true)
  })
  it('atividade dela vale como tipo, mesmo depois de excluída', () => {
    const k = kindsOf({ a: { id: 'a', updatedAt: 1, name: 'Inglês', icon: 'cap', color: '#111', tracked: true, deleted: true } })
    expect(k.of('a').l).toBe('Inglês')
    expect(k.list.some((x) => x.v === 'a')).toBe(false)
    expect(totalsByKind([{ id: '1', kind: 'a', title: '', start: 0, min: 60, done: 30 }], [], k)).toEqual([{ kind: 'a', planned: 60, done: 30 }])
  })
  it('trocar de modelo mantém o que já foi feito', () => {
    const cur = normal.map((b) => (b.kind === 'treino' ? { ...b, done: 120 } : b))
    const r = switchTemplate(cur, PRESETS[2])
    expect(r.filter((b) => b.kind === 'treino')).toHaveLength(1)
    expect(clean(r)).toBe(true)
  })
})

describe('planejado x feito', () => {
  it('põe cada estudo no bloco do horário', () => {
    const m = doneByBlock(normal, [log(80, 8), log(60, 16), log(30)])
    expect(m.get(find(normal, 'Estudo com café').id)).toBe(110)
    expect(m.get(find(normal, 'Estudo antes do almoço').id)).toBeUndefined()
    expect(m.get(find(normal, 'Estudo da tarde').id)).toBe(60)
  })
  it('soma por tipo, e estudo num dia sem bloco de estudo também aparece', () => {
    expect(totalsByKind(normal, [log(60)]).find((x) => x.kind === 'estudo')).toEqual({ kind: 'estudo', planned: 270, done: 60 })
    expect(totalsByKind(PRESETS[4].blocks, [log(60)])[0]).toEqual({ kind: 'estudo', planned: 0, done: 60 })
  })
  it('balão soma o dia do modelo, com o sono', () => {
    expect(dayTip('Dia normal', normal).split('\n')).toEqual(['Dia normal', '4h30 de estudo', '1h30 de trabalho', '2h de treino', '2h30 de descanso', '1h30 de lazer', '1h30 de leitura', '1h de refeições', '30min de casa e pessoal', '9h de sono'])
  })
  it('agora e depois, inclusive de madrugada', () => {
    expect(nowAndNext(normal, 9 * 60).now!.kind).toBe('treino')
    expect(nowAndNext(normal, 9 * 60).next!.title).toBe('Estudo antes do almoço')
    expect(nowAndNext(normal, 60).now!.kind).toBe('sono')
    expect(nowAndNext(normal, 23 * 60).now!.kind).toBe('sono')
  })
})
