// Sons de foco do cronômetro em tela cheia. Como os alarmes, são gerados no aparelho e funcionam
// offline. A exceção é a lareira, uma gravação de verdade (licença em src/assets/LICENCAS.md).
// Cada faixa é um trecho que emenda em si mesmo.
import { audioContext } from './sounds'
import lareiraUrl from '../assets/lareira.mp3'

export type TrackId = 'chuva' | 'mar' | 'lareira' | 'marrom' | 'piano' | 'tigelas'

export interface MusicSettings {
  track: TrackId
  /** 0–1 */
  volume: number
}

export const DEFAULT_MUSIC: MusicSettings = { track: 'chuva', volume: 0.5 }

export const TRACKS: { id: TrackId; label: string }[] = [
  { id: 'chuva', label: 'Chuva' },
  { id: 'mar', label: 'Ondas do mar' },
  { id: 'lareira', label: 'Lareira' },
  { id: 'marrom', label: 'Ruído marrom' },
  { id: 'piano', label: 'Piano calmo' },
  { id: 'tigelas', label: 'Tigelas' },
]

const NOISE_RATE = 32000
const TONE_RATE = 22050
const TAU = Math.PI * 2
const rnd = () => Math.random() * 2 - 1

/** filtro passa-baixa simples; `fc` em Hz */
const lp = (rate: number, fc: number) => {
  const k = 1 - Math.exp((-TAU * fc) / rate)
  let y = 0
  return (x: number) => (y += k * (x - y))
}

/** Gera `sec` segundos de ruído e funde o começo com a sobra do fim, para a emenda não aparecer. */
function seamless(rate: number, sec: number, make: () => (i: number) => number): Float32Array {
  const n = Math.round(rate * sec)
  const x = Math.round(rate * 1.5)
  const f = make()
  const raw = new Float32Array(n + x)
  for (let i = 0; i < raw.length; i++) raw[i] = f(i)
  return joinEnds(raw, x)
}

/** tira os últimos `x` pontos e os funde com os primeiros: o trecho passa a emendar em si mesmo */
export function joinEnds(raw: Float32Array, x: number): Float32Array {
  const n = raw.length - x
  const out = raw.slice(0, n)
  for (let i = 0; i < x; i++) {
    const a = (i / x) * (Math.PI / 2)
    out[i] = raw[i] * Math.sin(a) + raw[n + i] * Math.cos(a)
  }
  return out
}

/** soma um som curto que pode passar do fim e continuar no começo */
function addWrapped(out: Float32Array, at: number, len: number, f: (i: number) => number) {
  for (let i = 0; i < len; i++) out[(at + i) % out.length] += f(i)
}

interface Tone { at: number; freq: number; dur: number; vol: number; pan: number }

function tones(rate: number, sec: number, notes: Tone[], partials: [number, number][], attack: number): [Float32Array, Float32Array] {
  const n = Math.round(rate * sec)
  const ch: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)]
  for (const t of notes) {
    const len = Math.round(t.dur * rate)
    const at = Math.round(t.at * rate)
    for (const [mult, pv] of partials) {
      const w = (TAU * t.freq * mult) / rate
      const decay = (5 * (1 + (mult - 1) * 0.5)) / len
      for (let i = 0; i < len; i++) {
        const end = Math.min(1, (len - i) / (rate * 0.05))
        const v = Math.sin(w * i) * Math.exp(-decay * i) * Math.min(1, i / (attack * rate)) * end * pv * t.vol
        const k = (at + i) % n
        ch[0][k] += v * (1 - t.pan)
        ch[1][k] += v * t.pan
      }
    }
  }
  return ch
}

function noise(id: 'chuva' | 'mar' | 'marrom'): Float32Array {
  const r = NOISE_RATE
  const sec = 24
  if (id === 'marrom') {
    return seamless(r, sec, () => {
      const a = lp(r, 90)
      const b = lp(r, 700)
      return () => { const w = rnd(); return a(w) * 6 + b(w) * 0.6 }
    })
  }
  if (id === 'mar') {
    // três ondas por trecho, cada uma com o som abrindo quando ela quebra
    return seamless(r, sec, () => {
      const low = lp(r, 260)
      const mid = lp(r, 1100)
      const hi = lp(r, 4200)
      return (i) => {
        const ph = ((i / r) * 3) / sec
        const s = Math.pow(0.5 + 0.5 * Math.sin(TAU * ph + 0.6 * Math.sin(TAU * ph)), 2)
        const w = rnd()
        return low(w) * (0.7 + 1.1 * s) + mid(w) * (0.1 + 0.9 * s) + hi(w) * 0.3 * s * s
      }
    })
  }
  const out = seamless(r, sec, () => {
    const hi = lp(r, 6500)
    const cut = lp(r, 900)
    const low = lp(r, 350)
    return () => { const w = rnd(); const h = hi(w); return (h - cut(h)) * 0.55 + low(w) * 0.9 }
  })
  // pingos
  for (let k = 0; k < sec * 14; k++) {
    const f = 900 + Math.random() * 2600
    const v = 0.03 + Math.random() * 0.09
    addWrapped(out, Math.floor(Math.random() * out.length), Math.round(r * 0.03), (i) => Math.sin((TAU * f * i) / r) * Math.exp(-i / (r * 0.005)) * v)
  }
  return out
}

/** iguala o volume das faixas e evita estouro */
function level(ch: Float32Array[], rms: number) {
  let sum = 0
  let peak = 0
  let n = 0
  for (const c of ch) {
    n += c.length
    for (const v of c) { sum += v * v; peak = Math.max(peak, Math.abs(v)) }
  }
  const k = Math.min(rms / (Math.sqrt(sum / n) || 1), 0.95 / (peak || 1))
  for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= k
}

export function renderTrack(id: Exclude<TrackId, 'lareira'>): { rate: number; channels: Float32Array[] } {
  let rate = NOISE_RATE
  let channels: Float32Array[]
  if (id === 'piano') {
    rate = TONE_RATE
    // escala pentatônica sobre quatro acordes, 8 s cada
    const chords = [[130.81, 196, 329.63], [110, 164.81, 261.63], [87.31, 174.61, 220], [98, 146.83, 293.66]]
    const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33]
    const notes: Tone[] = []
    chords.forEach((c, k) => {
      c.forEach((f, j) => notes.push({ at: k * 8 + j * 0.35, freq: f, dur: 7.5, vol: 0.5, pan: 0.4 + j * 0.1 }))
      ;[2, 3.5, 5, 6.5].forEach((d) => {
        if (Math.random() < 0.8) notes.push({ at: k * 8 + d, freq: scale[Math.floor(Math.random() * scale.length)], dur: 5, vol: 0.28 + Math.random() * 0.15, pan: 0.3 + Math.random() * 0.4 })
      })
    })
    channels = tones(rate, 32, notes, [[1, 1], [2, 0.28], [3, 0.08]], 0.012)
    level(channels, 0.08)
  } else if (id === 'tigelas') {
    rate = TONE_RATE
    const notes: Tone[] = [0, 7, 15, 22].map((at, k) => ({ at, freq: [174.6, 220, 146.8, 196][k], dur: 15, vol: 0.6, pan: [0.4, 0.62, 0.5, 0.35][k] }))
    // parciais quase iguais criam a ondulação típica das tigelas
    channels = tones(rate, 30, notes, [[1, 1], [1.006, 0.7], [2.71, 0.25], [2.72, 0.2]], 0.06)
    level(channels, 0.08)
  } else {
    channels = [noise(id), noise(id)]
    level(channels, 0.1)
  }
  return { rate, channels }
}

let cur: { id: TrackId; src: AudioBufferSourceNode; gain: GainNode } | null = null
let cache: { id: TrackId; buf: AudioBuffer } | null = null
/** faixa pedida: a lareira carrega de um arquivo, e a pessoa pode pausar ou trocar antes de ficar pronta */
let want: TrackId | null = null
let vol = 0

async function loadTrack(a: AudioContext, id: TrackId): Promise<AudioBuffer> {
  let rate: number
  let channels: Float32Array[]
  if (id === 'lareira') {
    const rec = await a.decodeAudioData(await (await fetch(lareiraUrl)).arrayBuffer())
    rate = rec.sampleRate
    channels = Array.from({ length: rec.numberOfChannels }, (_, i) => joinEnds(rec.getChannelData(i), Math.round(rate * 1.5)))
  } else ({ rate, channels } = renderTrack(id))
  const buf = a.createBuffer(channels.length, channels[0].length, rate)
  channels.forEach((c, i) => buf.getChannelData(i).set(c))
  return buf
}

const fade = (g: GainNode, to: number, sec: number) => {
  const t = g.context.currentTime
  g.gain.cancelScheduledValues(t)
  g.gain.setValueAtTime(g.gain.value, t)
  g.gain.linearRampToValueAtTime(to, t + sec)
}

/** Toca a faixa em loop. Precisa vir de um clique na primeira vez, como os alarmes. */
export async function playMusic(id: TrackId, volume: number) {
  vol = volume
  if (cur?.id === id) return setMusicVolume(volume)
  stopMusic()
  want = id
  try {
    const a = audioContext()
    if (!a) return
    if (cache?.id !== id) {
      const buf = await loadTrack(a, id)
      if (want !== id || cur) return
      cache = { id, buf }
    }
    const src = a.createBufferSource()
    src.buffer = cache.buf
    src.loop = true
    const gain = a.createGain()
    gain.gain.value = 0
    src.connect(gain).connect(a.destination)
    src.start()
    fade(gain, vol, 1.2)
    cur = { id, src, gain }
  } catch {
    /* sem som */
  }
}

export function setMusicVolume(volume: number) {
  vol = volume
  if (cur) fade(cur.gain, volume, 0.15)
}

export function stopMusic() {
  want = null
  if (!cur) return
  const { src, gain } = cur
  cur = null
  try {
    fade(gain, 0, 0.5)
    src.stop(gain.context.currentTime + 0.6)
  } catch {
    /* já parou */
  }
}
