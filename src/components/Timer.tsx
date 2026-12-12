import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { useUI } from '../uiStore'
import { useScope, useSubjectsInScope } from '../hooks'
import { Icon } from './Icon'
import { TopicSelect } from './TopicSelect'
import { fmtClock } from '../lib/date'

export function Timer() {
  const timer = useStore((s) => s.timer)
  const setTimer = useStore((s) => s.setTimer)
  const openStudy = useUI((s) => s.openStudy)
  const { data, scope } = useScope()
  const subjects = useSubjectsInScope()
  const [open, setOpen] = useState(false)
  const [, tick] = useState(0)

  useEffect(() => {
    if (!timer.running) return
    const i = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(i)
  }, [timer.running])

  const elapsedMs = timer.accumulatedMs + (timer.running && timer.startedAt ? Date.now() - timer.startedAt : 0)
  const sec = Math.floor(elapsedMs / 1000)
  const active = timer.running || timer.accumulatedMs > 0

  useEffect(() => {
    document.title = timer.running ? `${fmtClock(sec)} · Lume` : 'Lume — estudos'
  })

  const start = () => setTimer({ running: true, startedAt: Date.now() })
  const pause = () => setTimer({ running: false, startedAt: null, accumulatedMs: elapsedMs })
  const reset = () => setTimer({ running: false, startedAt: null, accumulatedMs: 0 })
  const finish = () => {
    const minutes = Math.max(1, Math.round(elapsedMs / 60000))
    openStudy({ minutes, subjectId: timer.subjectId ?? undefined, topicId: timer.topicId })
    reset()
    setOpen(false)
  }

  return (
    <div className="fab">
      {open && (
        <div className="timer-panel">
          <div className="row between">
            <b>Cronômetro</b>
            <button className="btn icon ghost" onClick={() => setOpen(false)} aria-label="Minimizar">
              <Icon name="down" />
            </button>
          </div>
          <div className="clock">{fmtClock(sec)}</div>
          <select className="in" value={timer.subjectId ?? ''} onChange={(e) => setTimer({ subjectId: e.target.value || null, topicId: null })}>
            <option value="">Disciplina (opcional)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {timer.subjectId && <TopicSelect data={data} scope={scope} subjectId={timer.subjectId} value={timer.topicId} onChange={(t) => setTimer({ topicId: t })} />}
          <div className="row">
            {timer.running ? (
              <button className="btn grow" onClick={pause}><Icon name="pause" /> Pausar</button>
            ) : (
              <button className="btn primary grow" onClick={start}><Icon name="play" /> {active ? 'Continuar' : 'Iniciar'}</button>
            )}
            <button className="btn accent" onClick={finish} disabled={!active}><Icon name="stop" /> Concluir</button>
          </div>
          {active && !timer.running && (
            <button className="btn ghost sm" onClick={reset}>Zerar cronômetro</button>
          )}
        </div>
      )}
      <div className="row">
        {active && !open && (
          <button className="fab-pill" onClick={() => setOpen(true)}>
            {timer.running ? '●' : '❚❚'} {fmtClock(sec)}
          </button>
        )}
        <button className={'fab-btn' + (timer.running ? ' run' : '')} onClick={() => setOpen(!open)} aria-label="Cronômetro">
          <Icon name="timer" size={26} />
        </button>
      </div>
    </div>
  )
}
