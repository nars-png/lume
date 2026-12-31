import { describe, expect, it } from 'vitest'
import { addMonths, completeTime, maskDate, maskTime, parseBR } from './date'

const type = (s: string) => [...s].reduce((t, c) => maskDate(t + c, t), '')

describe('datas em dia/mês/ano', () => {
  it('lê dia antes do mês e recusa datas que não existem', () => {
    expect(parseBR('05/03/2027')).toBe('2027-03-05')
    expect(parseBR('12/31/2026')).toBe('')
    expect(parseBR('29/02/2027')).toBe('')
    expect(parseBR('29/02/2028')).toBe('2028-02-29')
    expect(parseBR('21/03/27')).toBe('')
    expect(parseBR('21/03/27', true)).toBe('2027-03-21')
  })
  it('põe as barras ao digitar', () => {
    expect(type('21032027')).toBe('21/03/2027')
    expect(type('21/03/2027')).toBe('21/03/2027')
    expect(type('1/2/2027')).toBe('01/02/2027')
    expect(maskDate('21-03-2027')).toBe('21/03/2027')
    expect(maskDate('2027-03-21', '01/01/2027')).toBe('21/03/2027')
  })
  it('deixa apagar e corrigir no meio', () => {
    expect(maskDate('21/03', '21/03/')).toBe('21/03')
    expect(maskDate('2/03/2027', '21/03/2027')).toBe('2/03/2027')
  })
  it('muda de mês sem pular o mês curto', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15')
  })
  it('hora em 24 horas', () => {
    const t = (s: string) => [...s].reduce((a, c) => maskTime(a + c, a), '')
    expect(['1330', '13:30', '930', '9:30', '0905', '2359', '13h30'].map(t)).toEqual(['13:30', '13:30', '09:30', '09:30', '09:05', '23:59', '13:30'])
    expect(t('25')).toBe('2')
    expect(t('1370')).toBe('13:0')
    expect(['9', '13:', '13:3', '', '24:00', '12:75'].map(completeTime)).toEqual(['09:00', '13:00', '13:30', '', '', ''])
  })
  it('nenhuma tela usa o campo de data ou de hora do navegador, que segue o idioma dele', () => {
    const files = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    expect(Object.keys(files).length).toBeGreaterThan(20)
    expect(Object.keys(files).filter((f) => /type=["'{]+(date|datetime-local|month|week|time)["'}]/.test(files[f]))).toEqual([])
  })
})
