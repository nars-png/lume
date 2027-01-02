// Cronômetro em tela cheia. A lógica (contagem, alarmes, salvar) fica em Timer.tsx; aqui é só a tela.
import { useEffect, useState, type ReactNode } from 'react'
import type { PomoPhase, TimerMode, TimerState } from '../store'
import { fmtClock, today } from '../lib/date'
import { parseDuration } from '../lib/timer'
import { quoteOfDay } from '../lib/quotes'
import { Icon } from './Icon'
import '../timer.css'

export const MODES: { id: TimerMode; label: string }[] = [
  { id: 'cronometro', label: 'Cronômetro' },
  { id: 'timer', label: 'Timer' },
  { id: 'pomodoro', label: 'Pomodoro' },
]
export const PHASES: { id: PomoPhase; label: string }[] = [
  { id: 'estudo', label: 'Estudo' },
  { id: 'curta', label: 'Pausa curta' },
  { id: 'longa', label: 'Pausa longa' },
]
export const presetLabel = (m: number) => (m % 60 === 0 ? `${m / 60}h` : m > 60 ? `${Math.floor(m / 60)}h${m % 60}` : `${m}min`)

export interface TimerView {
  timer: TimerState
  shownSec: number
  progress: number
  status: string
  onBreak: boolean
  /** há tempo contado: trava a troca de modo e libera "Zerar" */
  active: boolean
  editingTime: boolean
  canSave: boolean
  ringing: boolean
  musicOn: boolean
  start(): void
  pause(): void
  reset(): void
  finish(): void
  skip(): void
  setMode(m: TimerMode): void
  setTarget(ms: number): void
  pickPhase(p: PomoPhase): void
  stopRing(): void
  toggleMusic(): void
}

const FLAME = 'M0 -9c3 3.5 4.6 6 4.6 8.6a4.6 4.6 0 0 1-9.2 0C-4.6-3-3-5.5 0-9z'

export function TimerFull({ v, subject, onShrink, onClose, onSettings }: { v: TimerView; subject: ReactNode; onShrink: () => void; onClose: () => void; onSettings: () => void }) {
  const { timer } = v
  const ring = timer.model === 'anel'
  const quote = quoteOfDay(today())

  // a página de trás não rola
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  useKeepAwake(timer.running)

  const time = fmtClock(v.shownSec)
  const clock =
    timer.mode === 'timer' && v.editingTime ? (
      <ClockInput ms={timer.targetMs} onChange={v.setTarget} />
    ) : (
      <div className="tf-clock" role="timer">{ring ? <>{time.slice(0, 5)}<small>{time.slice(5)}</small></> : time}</div>
    )
  const status = (
    <div className={'tf-status' + (v.onBreak ? ' break' : '')}>
      <i /> {v.status}
    </div>
  )
  const session = timer.mode === 'pomodoro' && (
    <div className="tf-sub">
      {v.onBreak ? 'Respire, beba água, estique as pernas' : `Sessão ${timer.session} de ${timer.pomo.rounds}`}
      {timer.studiedMs > 0 && ` · ${Math.round(timer.studiedMs / 60000)} min estudados`}
    </div>
  )
  const lap = timer.mode === 'cronometro' && <div className="tf-sub">{ring ? 'Uma volta = 1 hora' : 'A barra completa = 1 hora'}</div>

  return (
    <div className={'tf' + (ring ? ' ring-model' : '') + (timer.running ? ' run' : '') + (v.onBreak ? ' break' : '')} role="dialog" aria-modal="true" aria-label="Cronômetro em tela cheia">
      <header className="tf-top">
        <div className="tf-side">
          <button className="tf-ic" onClick={onShrink} aria-label="Voltar para a janela pequena" title="Voltar para a janela pequena"><Icon name="shrink" /></button>
          <button className={'tf-ic' + (v.musicOn ? ' on' : '')} onClick={v.toggleMusic} aria-pressed={v.musicOn} aria-label="Música de foco" title="Música de foco"><Icon name={v.musicOn ? 'music' : 'musicOff'} /></button>
        </div>
        <div className="tf-tabs" title={v.active ? 'Salve ou zere o tempo atual para trocar de modo' : undefined}>
          {MODES.map((m) => (
            <button key={m.id} className={m.id === timer.mode ? 'on' : ''} disabled={v.active && m.id !== timer.mode} onClick={() => v.setMode(m.id)}>{m.label}</button>
          ))}
        </div>
        <div className="tf-side end">
          <button className="tf-ic" onClick={onSettings} aria-label="Ajustes do cronômetro" title="Ajustes do cronômetro"><Icon name="settings" /></button>
          <button className="tf-ic" onClick={onClose} aria-label="Fechar" title={timer.running ? 'Fechar (o tempo continua contando)' : 'Fechar'}><Icon name="x" /></button>
        </div>
      </header>

      <div className="tf-body">
        <div className="tf-brand">
          <b className="lume-word">Lume</b>
          <p>{quote.text}</p>
        </div>
        <div className="tf-subject">{!v.onBreak && subject}</div>

        {ring ? (
          <div className="tf-ring">
            <svg viewBox="0 0 200 200" aria-hidden>
              <circle className="track" cx="100" cy="100" r="92" />
              {Array.from({ length: 12 }, (_, i) => <line key={i} className="tick" x1="100" y1="13" x2="100" y2={i % 3 ? 17 : 20} transform={`rotate(${i * 30} 100 100)`} />)}
              <circle className="fill" cx="100" cy="100" r="92" pathLength={1} strokeDasharray={`${v.progress} 1`} transform="rotate(-90 100 100)" style={{ opacity: v.progress > 0 ? 1 : 0 }} />
              <g transform={`rotate(${v.progress * 360} 100 100) translate(100 8) rotate(${-v.progress * 360})`}><path className="flame" d={FLAME} /></g>
            </svg>
            <div className="tf-ring-in">
              {status}
              {clock}
              {session || lap}
            </div>
          </div>
        ) : (
          <>
            <div className="tf-bar">
              <div className="fill" style={{ width: `${v.progress * 100}%` }} />
              <svg viewBox="-8 -12 16 20" style={{ left: `${v.progress * 100}%` }} aria-hidden><path className="flame" d={FLAME} /></svg>
            </div>
            {status}
            {clock}
            {session || lap}
          </>
        )}

        {timer.mode === 'timer' && v.editingTime && (
          <div className="tf-presets">
            <span><Icon name="edit" size={14} /> Toque no tempo para digitar, ou escolha:</span>
            <div>
              {timer.presets.map((m, i) => (
                <button key={i} className={'tf-chip' + (timer.targetMs === m * 60000 ? ' on' : '')} onClick={() => v.setTarget(m * 60000)}>{presetLabel(m)}</button>
              ))}
            </div>
          </div>
        )}

        {v.ringing && <button className="tf-chip tf-stop" onClick={v.stopRing}><Icon name="bell" size={16} /> Parar o alarme</button>}

        <div className="tf-ctl">
          <label><button onClick={v.reset} disabled={!v.active}><Icon name="reset" size={24} /></button>Zerar</label>
          <label className="main">
            {timer.running ? (
              <button onClick={v.pause}><Icon name="pause" size={38} /></button>
            ) : (
              <button onClick={v.start} disabled={timer.finished}><Icon name="play" size={38} /></button>
            )}
            {timer.running ? 'Pausar' : timer.finished ? 'Fim' : timer.accumulatedMs > 0 ? 'Continuar' : 'Iniciar'}
          </label>
          <label><button onClick={v.finish} disabled={!v.canSave}><Icon name="check" size={24} /></button>Salvar</label>
        </div>

        {timer.mode === 'pomodoro' && (
          <div className="tf-pomo">
            <div className="tf-tabs sm">
              {PHASES.map((p) => (
                <button key={p.id} className={p.id === timer.phase ? 'on' : ''} disabled={timer.running} onClick={() => v.pickPhase(p.id)}>{p.label}</button>
              ))}
            </div>
            <button className="tf-chip" onClick={v.skip}><Icon name="skip" size={15} /> {v.onBreak ? 'Pular pausa' : 'Pular sessão'}</button>
          </div>
        )}
      </div>
    </div>
  )
}

/** o próprio relógio vira campo de digitação no modo timer */
function ClockInput({ ms, onChange }: { ms: number; onChange: (ms: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const shown = fmtClock(Math.round(ms / 1000))
  const commit = () => {
    const n = text === null ? null : parseDuration(text)
    if (n !== null) onChange(n)
    setText(null)
  }
  return (
    <input
      className="tf-clock edit"
      aria-label="Duração do timer"
      title="50 = 50 minutos · 1:30 = 1 hora e meia"
      inputMode="numeric"
      value={text ?? shown}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { e.stopPropagation(); setText(null) }
      }}
    />
  )
}

/** com a tela cheia contando, o celular não apaga a tela: apagada, o alarme não tocaria */
function useKeepAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const ask = () => {
      if (document.hidden) return
      navigator.wakeLock.request('screen').then((l) => (gone ? void l.release() : (lock = l))).catch(() => {})
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', ask)
      lock?.release().catch(() => {})
    }
  }, [on])
}
