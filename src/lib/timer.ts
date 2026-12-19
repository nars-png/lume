import type { TimerState } from '../store'

/** duração da fase atual, ou 0 no cronômetro (que não tem fim) */
export function phaseMs(t: TimerState): number {
  if (t.mode === 'timer') return t.targetMs
  if (t.mode === 'pomodoro') {
    const min = t.phase === 'estudo' ? t.pomo.focusMin : t.phase === 'curta' ? t.pomo.shortMin : t.pomo.longMin
    return min * 60000
  }
  return 0
}

export function elapsedOf(t: TimerState, at = Date.now()): number {
  return t.accumulatedMs + (t.running && t.startedAt ? at - t.startedAt : 0)
}

/** próxima fase do pomodoro. `studied` é quanto do estudo atual conta para o registro. */
export function nextPhase(t: TimerState, studied: number, runFrom: number | null): Partial<TimerState> {
  const base = { accumulatedMs: 0, running: runFrom !== null, startedAt: runFrom }
  if (t.phase === 'estudo') {
    const long = t.session >= t.pomo.rounds
    return { ...base, phase: long ? 'longa' : 'curta', studiedMs: t.studiedMs + studied }
  }
  return { ...base, phase: 'estudo', session: t.phase === 'longa' ? 1 : t.session + 1 }
}

