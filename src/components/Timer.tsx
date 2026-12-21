import { useEffect, useState } from 'react'
import { useStore } from '../store'
import type { PomoPhase, PomoSettings, TimerMode } from '../store'
import { useUI } from '../uiStore'
import { useScope, useSubjectsInScope } from '../hooks'
import { Icon } from './Icon'
import { TopicSelect } from './TopicSelect'
import { Picker } from './Picker'
import { fmtClock } from '../lib/date'
import { elapsedOf, nextPhase, phaseMs } from '../lib/timer'
import { showNow } from '../lib/push'
import { alarm, playSound, unlockAudio, SOUNDS, SOUND_EVENTS, type SoundEvent, type SoundId, type SoundSettings } from '../lib/sounds'

const MODES: { id: TimerMode; label: string }[] = [
  { id: 'cronometro', label: 'Cronômetro' },
  { id: 'timer', label: 'Timer' },
  { id: 'pomodoro', label: 'Pomodoro' },
]
const PHASES: { id: PomoPhase; label: string }[] = [
  { id: 'estudo', label: 'Estudo' },
  { id: 'curta', label: 'Pausa curta' },
  { id: 'longa', label: 'Pausa longa' },
]
const PRESETS = [15, 25, 45, 60]

function systemNotify(msg: string) {
  // pelo service worker: no Android o `new Notification()` não funciona
  if (document.hidden) showNow({ title: 'Lume', body: msg, tag: 'lume-timer' }).catch(() => {})
}
function askNotifyPermission() {
  try {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
  } catch {
    /* ignore */
  }
}

export function Timer() {
  const timer = useStore((s) => s.timer)
  const setTimer = useStore((s) => s.setTimer)
  const openStudy = useUI((s) => s.openStudy)
  const notify = useUI((s) => s.notify)
  const { data, scope } = useScope()
  const subjects = useSubjectsInScope()
  const [open, setOpen] = useState(false)
  const [showCfg, setShowCfg] = useState(false)
  const [showSound, setShowSound] = useState(false)
  const [, tick] = useState(0)

  useEffect(() => {
    if (!timer.running) return
    const i = setInterval(() => tick((x) => x + 1), 500)
    return () => clearInterval(i)
  }, [timer.running])

  const total = phaseMs(timer)
  const countdown = timer.mode !== 'cronometro'
  const elapsedMs = elapsedOf(timer)
  const remainingMs = Math.max(0, total - elapsedMs)
  const shownSec = countdown ? Math.ceil(remainingMs / 1000) : Math.floor(elapsedMs / 1000)
  const studyMs = timer.mode === 'pomodoro' ? timer.studiedMs + (timer.phase === 'estudo' ? elapsedMs : 0) : elapsedMs
  const active = timer.running || timer.accumulatedMs > 0 || timer.studiedMs > 0 || timer.finished
  const onBreak = timer.mode === 'pomodoro' && timer.phase !== 'estudo'

  // fim da contagem: roda também com o painel fechado e ao reabrir o app depois do fim
  useEffect(() => {
    if (!countdown || !timer.running || !timer.startedAt || elapsedMs < total) return
    const endAt = timer.startedAt + (total - timer.accumulatedMs)
    if (timer.mode === 'timer') {
      alarm('fim', timer.sounds)
      setTimer({ running: false, startedAt: null, accumulatedMs: total, finished: true })
      notify('Tempo esgotado! Salve o estudo quando quiser.')
      systemNotify('Tempo esgotado!')
      setOpen(true)
      return
    }
    const next = nextPhase(timer, total, timer.pomo.autoStart ? endAt : null)
    alarm(next.phase === 'estudo' ? 'estudo' : 'pausa', timer.sounds)
    setTimer(next)
    const msg = timer.phase === 'estudo' ? (next.phase === 'longa' ? 'Sessão concluída! Hora da pausa longa.' : 'Sessão concluída! Hora de uma pausa curta.') : 'Fim da pausa. Bora estudar!'
    notify(msg)
    systemNotify(msg)
  })

  useEffect(() => {
    const label = onBreak ? 'Pausa' : 'Lume'
    document.title = timer.running ? `${fmtClock(shownSec)} · ${label}` : 'Lume — estudos'
  })

  const start = () => {
    unlockAudio()
    if (countdown) askNotifyPermission()
    if (timer.finished) return
    setTimer({ running: true, startedAt: Date.now() })
  }
  const pause = () => setTimer({ running: false, startedAt: null, accumulatedMs: elapsedMs })
  const reset = () => setTimer({ running: false, startedAt: null, accumulatedMs: 0, finished: false, phase: 'estudo', session: 1, studiedMs: 0 })
  const finish = () => {
    const minutes = Math.max(1, Math.round(studyMs / 60000))
    openStudy({ minutes, subjectId: timer.subjectId ?? undefined, topicId: timer.topicId })
    reset()
    setOpen(false)
  }
  const skip = () => {
    unlockAudio()
    setTimer(nextPhase(timer, timer.phase === 'estudo' ? Math.min(elapsedMs, total) : 0, timer.running ? Date.now() : null))
  }
  const setMode = (m: TimerMode) => {
    if (m === timer.mode) return
    setTimer({ mode: m, running: false, startedAt: null, accumulatedMs: 0, finished: false, phase: 'estudo', session: 1, studiedMs: 0 })
  }
  const setTarget = (min: number) => {
    if (!Number.isFinite(min)) return
    const ms = Math.round(Math.min(Math.max(min, 1), 24 * 60) * 60000)
    setTimer({ targetMs: ms, accumulatedMs: 0, finished: false, running: false, startedAt: null })
  }
  const setPomo = (p: Partial<PomoSettings>) => setTimer({ pomo: { ...timer.pomo, ...p } })
  const pickPhase = (ph: PomoPhase) => setTimer({ phase: ph, accumulatedMs: 0, running: false, startedAt: null })

  const status = timer.finished
    ? 'Tempo esgotado'
    : timer.running
      ? onBreak
        ? timer.phase === 'longa' ? 'Pausa longa' : 'Pausa curta'
        : 'Estudando'
      : timer.accumulatedMs > 0
        ? 'Pausado'
        : 'Pronto para começar'
  const progress = countdown ? Math.min(1, elapsedMs / (total || 1)) : 0
  const editingTime = !timer.running && timer.accumulatedMs === 0 && !timer.finished
  const modeLocked = active

  return (
    <div className="fab">
      {open && (
        <div className="timer-panel">
          <div className="row between">
            <div className="tabs timer-modes" title={modeLocked ? 'Salve ou zere o tempo atual para trocar de modo' : undefined}>
              {MODES.map((m) => (
                <button key={m.id} className={m.id === timer.mode ? 'on' : ''} disabled={modeLocked && m.id !== timer.mode} onClick={() => setMode(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
            <button className="btn icon ghost" onClick={() => setOpen(false)} aria-label="Minimizar">
              <Icon name="down" />
            </button>
          </div>

          <div className={'timer-status' + (onBreak ? ' break' : '') + (timer.finished ? ' done' : '')}>● {status}</div>
          {countdown && (
            <div className="timer-bar">
              <div style={{ width: `${progress * 100}%` }} />
            </div>
          )}
          <div className="clock">{fmtClock(shownSec)}</div>

          {timer.mode === 'timer' && editingTime && (
            <div className="timer-pick">
              <label className="row small muted">
                Minutos:
                <input className="in sm" type="number" min={1} max={1440} value={Math.round(timer.targetMs / 60000)} onChange={(e) => setTarget(Number(e.target.value))} />
              </label>
              <div className="row wrap">
                {PRESETS.map((m) => (
                  <button key={m} className={'btn sm' + (timer.targetMs === m * 60000 ? ' primary' : '')} onClick={() => setTarget(m)}>
                    {m === 60 ? '1h' : `${m}min`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {timer.mode === 'pomodoro' && (
            <>
              <div className="small muted center">
                {onBreak ? 'Intervalo' : `Sessão ${timer.session} de ${timer.pomo.rounds}`}
                {timer.studiedMs > 0 && ` · ${Math.round(timer.studiedMs / 60000)} min estudados`}
              </div>
              <div className="tabs timer-phases">
                {PHASES.map((p) => (
                  <button key={p.id} className={p.id === timer.phase ? 'on' : ''} disabled={timer.running} onClick={() => pickPhase(p.id)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {!onBreak && (
            <>
              <Picker
                value={timer.subjectId}
                options={subjects.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(v) => setTimer({ subjectId: v, topicId: null })}
                placeholder="Disciplina (opcional)"
                emptyLabel="Sem disciplina"
                searchPlaceholder="Buscar disciplina"
              />
              {timer.subjectId && <TopicSelect data={data} scope={scope} subjectId={timer.subjectId} value={timer.topicId} onChange={(t) => setTimer({ topicId: t })} allowCreate />}
            </>
          )}

          <div className="row">
            {timer.running ? (
              <button className="btn grow" onClick={pause}><Icon name="pause" /> Pausar</button>
            ) : (
              <button className="btn primary grow" onClick={start} disabled={timer.finished}>
                <Icon name="play" /> {timer.accumulatedMs > 0 ? 'Continuar' : 'Iniciar'}
              </button>
            )}
            <button className="btn accent" onClick={finish} disabled={studyMs < 1000} title="Registrar o tempo estudado">
              <Icon name="check" /> Salvar
            </button>
          </div>
          <div className="row between">
            {active ? (
              <button className="btn ghost sm" onClick={reset}>Zerar</button>
            ) : (
              <span />
            )}
            <div className="row">
              {timer.mode === 'pomodoro' && <button className="btn ghost sm" onClick={skip}><Icon name="right" size={14} /> Pular sessão</button>}
              {countdown && (
                <button className={'btn ghost sm icon' + (showSound ? ' on' : '')} onClick={() => { unlockAudio(); setShowSound(!showSound); setShowCfg(false) }} aria-label="Sons do alarme" title="Sons do alarme">
                  <Icon name={timer.sounds.volume > 0 ? 'volume' : 'mute'} size={15} />
                </button>
              )}
              {timer.mode === 'pomodoro' && <button className="btn ghost sm icon" onClick={() => { setShowCfg(!showCfg); setShowSound(false) }} aria-label="Ajustes do pomodoro"><Icon name="settings" size={15} /></button>}
            </div>
          </div>

          {countdown && showSound && <SoundCfg s={timer.sounds} events={timer.mode === 'timer' ? ['fim'] : ['pausa', 'estudo']} onChange={(p) => setTimer({ sounds: { ...timer.sounds, ...p } })} />}

          {timer.mode === 'pomodoro' && showCfg && (
            <div className="pomo-cfg">
              <label>Estudo (min)<input className="in sm" type="number" min={1} max={240} value={timer.pomo.focusMin} onChange={(e) => setPomo({ focusMin: clamp(e.target.value, 1, 240) })} /></label>
              <label>Pausa curta (min)<input className="in sm" type="number" min={1} max={60} value={timer.pomo.shortMin} onChange={(e) => setPomo({ shortMin: clamp(e.target.value, 1, 60) })} /></label>
              <label>Pausa longa (min)<input className="in sm" type="number" min={1} max={120} value={timer.pomo.longMin} onChange={(e) => setPomo({ longMin: clamp(e.target.value, 1, 120) })} /></label>
              <label>Sessões até a pausa longa<input className="in sm" type="number" min={1} max={12} value={timer.pomo.rounds} onChange={(e) => setPomo({ rounds: clamp(e.target.value, 1, 12) })} /></label>
              <label className="check">
                <input type="checkbox" checked={timer.pomo.autoStart} onChange={(e) => setPomo({ autoStart: e.target.checked })} />
                Começar a próxima fase sozinho
              </label>
            </div>
          )}
        </div>
      )}
      <div className="row">
        {active && !open && (
          <button className={'fab-pill' + (onBreak ? ' break' : '')} onClick={() => setOpen(true)}>
            {timer.finished ? '✓' : timer.running ? (onBreak ? '☕' : '●') : '❚❚'} {fmtClock(shownSec)}
          </button>
        )}
        <button className={'fab-btn' + (timer.running ? ' run' : '')} onClick={() => setOpen(!open)} aria-label="Cronômetro">
          <Icon name="timer" size={26} />
        </button>
      </div>
    </div>
  )
}

function SoundCfg({ s, events, onChange }: { s: SoundSettings; events: SoundEvent[]; onChange: (p: Partial<SoundSettings>) => void }) {
  return (
    <div className="pomo-cfg">
      {SOUND_EVENTS.filter((e) => events.includes(e.id)).map((e) => (
        <label key={e.id}>
          {e.label}
          <span className="row" style={{ gap: 4 }}>
            <Picker
              className="sm"
              value={s[e.id]}
              options={SOUNDS.map((o) => ({ value: o.id, label: o.label }))}
              onChange={(v) => { if (!v) return; const id = v as SoundId; onChange({ [e.id]: id }); playSound(id, s.volume) }}
              placeholder="Som"
              search={false}
            />
            <button type="button" className="btn ghost sm icon" disabled={s[e.id] === 'nenhum'} onClick={() => playSound(s[e.id], s.volume)} aria-label="Ouvir"><Icon name="play" size={13} /></button>
          </span>
        </label>
      ))}
      <label>
        Volume
        <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => onChange({ volume: Number(e.target.value) })} onPointerUp={() => playSound(s[events[0]] === 'nenhum' ? 'sino' : s[events[0]], s.volume)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={s.vibrar} onChange={(e) => onChange({ vibrar: e.target.checked })} />
        Vibrar no celular
      </label>
      <div className="xs muted">No celular, o alarme toca se o Lume estiver aberto na tela. Com a tela apagada, o aviso aparece quando você voltar ao app.</div>
    </div>
  )
}

function clamp(v: string, min: number, max: number): number {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : min
}
