// Sons de alarme do cronômetro, gerados na hora pelo navegador (Web Audio): sem arquivos de áudio,
// funcionam offline e não pesam no app.

export type SoundId = 'nenhum' | 'sino' | 'marimba' | 'campainha' | 'digital' | 'gota' | 'harpa'
export type SoundEvent = 'fim' | 'pausa' | 'estudo'

export interface SoundSettings {
  /** timer terminou */
  fim: SoundId
  /** pomodoro: começou a pausa */
  pausa: SoundId
  /** pomodoro: fim da pausa, volta ao estudo */
  estudo: SoundId
  /** 0–1 */
  volume: number
  vibrar: boolean
  /** repete o alarme até ela parar (ou por REPEAT_MAX_MS) */
  repetir: boolean
}

export const DEFAULT_SOUNDS: SoundSettings = { fim: 'sino', pausa: 'marimba', estudo: 'campainha', volume: 0.7, vibrar: true, repetir: false }

export const SOUNDS: { id: SoundId; label: string }[] = [
  { id: 'sino', label: 'Sino' },
  { id: 'marimba', label: 'Marimba' },
  { id: 'campainha', label: 'Campainha' },
  { id: 'harpa', label: 'Harpa' },
  { id: 'gota', label: 'Gota' },
  { id: 'digital', label: 'Digital' },
  { id: 'nenhum', label: 'Sem som' },
]

export const SOUND_EVENTS: { id: SoundEvent; label: string }[] = [
  { id: 'fim', label: 'Timer terminado' },
  { id: 'pausa', label: 'Início da pausa' },
  { id: 'estudo', label: 'Volta ao estudo' },
]

/** nota: [atraso em s, frequência em Hz, duração em s, volume relativo] */
type Note = [number, number, number, number?]
interface Voice {
  wave: OscillatorType
  notes: Note[]
  /** harmônicos extras (multiplicador, volume) para timbre de sino */
  partials?: [number, number][]
  attack?: number
}

const VOICES: Record<Exclude<SoundId, 'nenhum'>, Voice> = {
  // três notas subindo, como o aviso antigo
  sino: { wave: 'sine', notes: [[0, 660, 0.9], [0.25, 880, 0.9], [0.5, 990, 1.2]], partials: [[2.76, 0.25], [5.4, 0.08]] },
  // duas notas curtas e quentes
  marimba: { wave: 'sine', notes: [[0, 523, 0.45], [0.18, 784, 0.6], [0.6, 523, 0.45], [0.78, 784, 0.6]], partials: [[4, 0.2], [10, 0.05]], attack: 0.005 },
  // ding-dong
  campainha: { wave: 'triangle', notes: [[0, 988, 1.1], [0.45, 784, 1.5]], partials: [[2, 0.3], [3, 0.1]] },
  // arpejo descendo devagar
  harpa: { wave: 'triangle', notes: [[0, 1047, 1], [0.12, 880, 1], [0.24, 784, 1], [0.36, 659, 1], [0.48, 523, 1.4]], attack: 0.004 },
  // pingo suave e grave
  gota: { wave: 'sine', notes: [[0, 1400, 0.25, 0.8], [0.35, 1100, 0.3, 0.8]], attack: 0.003 },
  // bip-bip-bip de relógio digital, duas vezes
  digital: { wave: 'square', notes: [0, 0.15, 0.3, 0.8, 0.95, 1.1].map((d) => [d, 2000, 0.09, 0.35] as Note), attack: 0.002 },
}

let ctx: AudioContext | null = null

/** Precisa ser chamado num toque/clique (regra dos navegadores) antes do primeiro som automático. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    /* sem som */
  }
}

/** o mesmo AudioContext serve para os alarmes e para a música de foco */
export function audioContext(): AudioContext | null {
  unlockAudio()
  return ctx
}

export function playSound(id: SoundId, volume = 0.7) {
  if (id === 'nenhum' || volume <= 0) return
  try {
    unlockAudio()
    const a = ctx
    if (!a) return
    const v = VOICES[id]
    const t0 = a.currentTime + 0.02
    const master = a.createGain()
    master.gain.value = Math.min(1, volume) * 0.35
    master.connect(a.destination)
    for (const [d, f, dur, rel = 1] of v.notes) {
      for (const [mult, pv] of [[1, 1] as [number, number], ...(v.partials ?? [])]) {
        const o = a.createOscillator()
        const g = a.createGain()
        o.type = mult === 1 ? v.wave : 'sine'
        o.frequency.value = f * mult
        const peak = rel * pv
        const start = t0 + d
        // partials somem mais rápido, como num sino de verdade
        const len = mult === 1 ? dur : dur * 0.5
        g.gain.setValueAtTime(0.0001, start)
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + (v.attack ?? 0.015))
        g.gain.exponentialRampToValueAtTime(0.0001, start + len)
        o.connect(g).connect(master)
        o.start(start)
        o.stop(start + len + 0.05)
      }
    }
  } catch {
    /* sem som */
  }
}

export function vibrate(on: boolean) {
  if (!on) return
  try {
    navigator.vibrate?.([200, 100, 200])
  } catch {
    /* sem vibração */
  }
}

export function alarm(event: SoundEvent, s: SoundSettings) {
  playSound(s[event], s.volume)
  vibrate(s.vibrar)
}

const REPEAT_MS = 3500
export const REPEAT_MAX_MS = 5 * 60000
let ring: ReturnType<typeof setInterval> | null = null

/** Repete o alarme até `stopAlarm()` ou por 5 minutos. Devolve false se não há o que repetir. */
export function repeatAlarm(event: SoundEvent, s: SoundSettings, onEnd: () => void): boolean {
  stopAlarm()
  const silent = s[event] === 'nenhum' || s.volume <= 0
  if (!s.repetir || (silent && !s.vibrar)) return false
  const t0 = Date.now()
  ring = setInterval(() => {
    if (Date.now() - t0 > REPEAT_MAX_MS) {
      stopAlarm()
      onEnd()
      return
    }
    // com o áudio bloqueado (app reaberto sem toque), as repetições se acumulariam e tocariam todas juntas
    if (ctx?.state === 'running') playSound(s[event], s.volume)
    vibrate(s.vibrar)
  }, REPEAT_MS)
  return true
}

export function stopAlarm() {
  if (ring) clearInterval(ring)
  ring = null
}
