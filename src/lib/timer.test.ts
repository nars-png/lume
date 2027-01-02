import { describe, expect, it } from 'vitest'
import { DEFAULT_TIMER, mergePomo } from '../store'
import { joinEnds, renderTrack } from './focusMusic'
import { autoNext, elapsedOf, nextPhase, parseDuration, phaseMs, progressOf } from './timer'

const t = (p = {}) => ({ ...DEFAULT_TIMER, mode: 'pomodoro' as const, ...p })

describe('pomodoro', () => {
  it('usa a duração de cada fase', () => {
    expect(phaseMs(t())).toBe(25 * 60000)
    expect(phaseMs(t({ phase: 'curta' }))).toBe(5 * 60000)
    expect(phaseMs(t({ phase: 'longa' }))).toBe(15 * 60000)
    expect(phaseMs({ ...DEFAULT_TIMER, mode: 'timer', targetMs: 60000 })).toBe(60000)
  })
  it('alterna estudo, pausa curta e pausa longa na última sessão', () => {
    expect(nextPhase(t(), 1500000, null)).toMatchObject({ phase: 'curta', studiedMs: 1500000, running: false })
    expect(nextPhase(t({ phase: 'curta', session: 1 }), 0, null)).toMatchObject({ phase: 'estudo', session: 2 })
    expect(nextPhase(t({ session: 4 }), 10, null)).toMatchObject({ phase: 'longa' })
    expect(nextPhase(t({ phase: 'longa', session: 4 }), 0, 5)).toMatchObject({ phase: 'estudo', session: 1, running: true, startedAt: 5 })
  })
  it('soma o tempo corrido', () => {
    expect(elapsedOf(t({ running: true, startedAt: 1000, accumulatedMs: 500 }), 3000)).toBe(2500)
  })
})

describe('tela cheia', () => {
  it('entende o tempo digitado', () => {
    const min = 60000
    expect(parseDuration('50')).toBe(50 * min)
    expect(parseDuration('90 min')).toBe(90 * min)
    expect(parseDuration('1:30')).toBe(90 * min)
    expect(parseDuration('1h30')).toBe(90 * min)
    expect(parseDuration('2h')).toBe(120 * min)
    expect(parseDuration('00:45:30')).toBe(45.5 * min)
    for (const bad of ['', '0', '00:00:00', 'abc', '1:2:3:4']) expect(parseDuration(bad)).toBeNull()
  })
  it('barra e anel: uma volta por hora no cronômetro, até o fim no timer', () => {
    expect(progressOf(DEFAULT_TIMER, 90 * 60000)).toBe(0.5)
    expect(progressOf({ ...DEFAULT_TIMER, mode: 'timer', targetMs: 60000 }, 90000)).toBe(1)
  })
  it('sessões e pausas automáticas são independentes, e a opção antiga vale para as duas', () => {
    const pomo = { ...DEFAULT_TIMER.pomo, autoStart: false, autoBreak: true }
    expect(autoNext(t({ pomo }))).toBe(true)
    expect(autoNext(t({ pomo, phase: 'curta' }))).toBe(false)
    expect(mergePomo({ autoStart: true }).autoBreak).toBe(true)
    expect(mergePomo({ autoStart: true, autoBreak: false }).autoBreak).toBe(false)
  })
  it.each(['chuva', 'mar', 'marrom', 'piano', 'tigelas'] as const)('música %s: audível, sem estouro e sem salto na emenda', (id) => {
    for (const c of renderTrack(id).channels) {
      let peak = 0, sum = 0, step = 0
      for (let i = 0; i < c.length; i++) {
        peak = Math.max(peak, Math.abs(c[i]))
        sum += c[i] * c[i]
        if (i) step = Math.max(step, Math.abs(c[i] - c[i - 1]))
      }
      expect(peak).toBeLessThanOrEqual(0.96)
      expect(Math.sqrt(sum / c.length)).toBeGreaterThan(0.03)
      expect(Math.abs(c[0] - c[c.length - 1])).toBeLessThanOrEqual(step)
    }
  })
  it('emenda o fim da gravação no começo', () => {
    const raw = Float32Array.from({ length: 1000 }, (_, i) => i / 1000)
    const out = joinEnds(raw, 100)
    expect(out.length).toBe(900)
    expect(out[0]).toBeCloseTo(raw[900]) // continua de onde o trecho (até 899) parou
    expect(out[500]).toBe(raw[500])
  })
})
