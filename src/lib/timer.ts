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

const HOUR = 3600000

/** quanto da barra ou do anel está preenchido (0–1). No cronômetro, que não tem fim, cada volta é 1 hora. */
export function progressOf(t: TimerState, elapsed: number): number {
  if (t.mode === 'cronometro') return (elapsed % HOUR) / HOUR
  return Math.min(1, elapsed / (phaseMs(t) || 1))
}

/** a próxima fase do pomodoro começa sozinha? */
export function autoNext(t: TimerState): boolean {
  return t.phase === 'estudo' ? t.pomo.autoBreak : t.pomo.autoStart
}

/** tempo digitado → ms: "50" = 50 min, "1:30" ou "1h30" = 1 h 30, "0:45:30" = h:min:s. null se não der para entender. */
export function parseDuration(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, '')
  let min: number
  const hm = /^(\d{1,2})h(?:(\d{1,2})(?:m|min)?)?$/.exec(s)
  if (hm) min = Number(hm[1]) * 60 + Number(hm[2] ?? 0)
  else if (/^\d{1,4}(m|min)?$/.test(s)) min = parseInt(s, 10)
  else if (/^\d{1,2}:\d{1,2}(:\d{1,2})?$/.test(s)) {
    const [h, m, sec = 0] = s.split(':').map(Number)
    min = h * 60 + m + sec / 60
  } else return null
  const ms = Math.round(min * 60000)
  return ms > 0 ? Math.min(ms, 24 * HOUR) : null
}
