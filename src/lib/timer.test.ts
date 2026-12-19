import { describe, expect, it } from 'vitest'
import { DEFAULT_TIMER } from '../store'
import { elapsedOf, nextPhase, phaseMs } from './timer'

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
