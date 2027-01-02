import type { ReactNode } from 'react'
import type { PomoSettings, TimerModel, TimerState } from '../store'
import { TRACKS, type TrackId } from '../lib/focusMusic'
import { SOUNDS, SOUND_EVENTS, playSound, type SoundId, type SoundSettings } from '../lib/sounds'
import { Icon } from './Icon'
import { Picker } from './Picker'
import { Modal } from './ui'

export function TimerSettings({ timer, setTimer, preview, setPreview, onClose }: { timer: TimerState; setTimer: (p: Partial<TimerState>) => void; preview: boolean; setPreview: (on: boolean) => void; onClose: () => void }) {
  const { pomo, sounds, music } = timer
  const setPomo = (p: Partial<PomoSettings>) => setTimer({ pomo: { ...pomo, ...p } })
  const setSounds = (p: Partial<SoundSettings>) => setTimer({ sounds: { ...sounds, ...p } })
  const models: { id: TimerModel; label: string; sub: string }[] = [
    { id: 'classico', label: 'Clássico', sub: 'Números grandes e barra de progresso' },
    { id: 'anel', label: 'Anel', sub: 'Anel de progresso em volta do tempo' },
  ]
  return (
    <Modal title="Ajustes do cronômetro" onClose={onClose} footer={<button className="btn primary" onClick={onClose}><Icon name="check" /> Pronto</button>}>
      <div className="small muted">As mudanças valem na hora e ficam salvas neste aparelho.</div>

      <section className="ts-sec">
        <span className="label">Modelo da tela cheia</span>
        <div className="ts-models">
          {models.map((m) => (
            <button key={m.id} type="button" className={timer.model === m.id ? 'on' : ''} aria-pressed={timer.model === m.id} onClick={() => setTimer({ model: m.id })}>
              <span className="ts-thumb">
                {m.id === 'classico' ? (
                  <svg viewBox="0 0 120 48" aria-hidden><rect x="36" y="10" width="48" height="13" rx="4" fill="#f4efe6" /><rect x="26" y="32" width="68" height="4" rx="2" fill="#f4efe6" opacity=".25" /><rect x="26" y="32" width="40" height="4" rx="2" fill="#e0893d" /></svg>
                ) : (
                  <svg viewBox="0 0 120 48" aria-hidden><circle cx="60" cy="24" r="17" fill="none" stroke="#f4efe6" strokeOpacity=".25" strokeWidth="4" /><circle cx="60" cy="24" r="17" fill="none" stroke="#e0893d" strokeWidth="4" strokeLinecap="round" pathLength={1} strokeDasharray=".6 1" transform="rotate(-90 60 24)" /></svg>
                )}
              </span>
              <b>{m.label}</b>
              <small>{m.sub}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="ts-sec">
        <span className="label">Som do alarme</span>
        <div className="ts-grid">
          {SOUND_EVENTS.map((e) => (
            <Field key={e.id} label={e.label}>
              <Picker
                value={sounds[e.id]}
                options={SOUNDS.map((o) => ({ value: o.id, label: o.label }))}
                onChange={(v) => { if (!v) return; setSounds({ [e.id]: v as SoundId }); playSound(v as SoundId, sounds.volume) }}
                placeholder="Som"
                search={false}
                ariaLabel={`Som: ${e.label}`}
              />
            </Field>
          ))}
          <Field label={`Volume · ${Math.round(sounds.volume * 100)}%`}>
            <input type="range" min={0} max={1} step={0.05} value={sounds.volume} aria-label="Volume do alarme" onChange={(e) => setSounds({ volume: Number(e.target.value) })} onPointerUp={() => playSound(sounds.fim === 'nenhum' ? 'sino' : sounds.fim, sounds.volume)} />
          </Field>
        </div>
        <Check on={sounds.repetir} set={(x) => setSounds({ repetir: x })} label="Repetir o alarme" sub="Toca até você parar, por no máximo 5 minutos." />
        <Check on={sounds.vibrar} set={(x) => setSounds({ vibrar: x })} label="Vibrar no celular" />
      </section>

      <section className="ts-sec">
        <span className="label">Música de foco</span>
        <div className="ts-grid">
          <Field label="Faixa">
            <span className="row">
              <Picker value={music.track} options={TRACKS.map((t) => ({ value: t.id, label: t.label }))} onChange={(v) => v && setTimer({ music: { ...music, track: v as TrackId } })} placeholder="Faixa" search={false} ariaLabel="Faixa" />
              <button type="button" className="btn" onClick={() => setPreview(!preview)}><Icon name={preview ? 'pause' : 'play'} size={14} /> {preview ? 'Parar' : 'Ouvir'}</button>
            </span>
          </Field>
          <Field label={`Volume · ${Math.round(music.volume * 100)}%`}>
            <input type="range" min={0} max={1} step={0.05} value={music.volume} aria-label="Volume da música" onChange={(e) => setTimer({ music: { ...music, volume: Number(e.target.value) } })} />
          </Field>
        </div>
        <div className="small muted">Ligue pelo botão de música da tela cheia. Ela para quando você pausa e nas pausas do pomodoro, e volta junto com o estudo.</div>
      </section>

      <section className="ts-sec">
        <span className="label">Atalhos do timer (min)</span>
        <div className="ts-grid four">
          {timer.presets.map((m, i) => (
            <Num key={i} value={m} min={1} max={600} aria={`Atalho ${i + 1}`} onChange={(n) => setTimer({ presets: timer.presets.map((x, j) => (j === i ? n : x)) })} />
          ))}
        </div>
      </section>

      <section className="ts-sec">
        <span className="label">Pomodoro</span>
        <div className="ts-grid">
          <Field label="Sessão (min)"><Num value={pomo.focusMin} min={1} max={240} onChange={(n) => setPomo({ focusMin: n })} /></Field>
          <Field label="Pausa curta (min)"><Num value={pomo.shortMin} min={1} max={60} onChange={(n) => setPomo({ shortMin: n })} /></Field>
          <Field label="Pausa longa (min)"><Num value={pomo.longMin} min={1} max={120} onChange={(n) => setPomo({ longMin: n })} /></Field>
          <Field label="Sessões até a pausa longa"><Num value={pomo.rounds} min={1} max={12} onChange={(n) => setPomo({ rounds: n })} /></Field>
        </div>
        <Check on={pomo.autoStart} set={(x) => setPomo({ autoStart: x })} label="Iniciar sessões automaticamente" sub="Ao fim de uma pausa, o estudo começa sem você clicar." />
        <Check on={pomo.autoBreak} set={(x) => setPomo({ autoBreak: x })} label="Iniciar pausas automaticamente" sub="Ao fim de uma sessão, a pausa começa sozinha." />
      </section>
    </Modal>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ts-f"><span>{label}</span>{children}</div>
}

function Check({ on, set, label, sub }: { on: boolean; set: (x: boolean) => void; label: string; sub?: string }) {
  return (
    <label className="check ts-check">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span>{label}{sub && <small>{sub}</small>}</span>
    </label>
  )
}

/** só aplica ao sair do campo: digitar "50" não pode passar por "5" e encerrar a sessão em andamento */
function Num({ value, min, max, onChange, aria }: { value: number; min: number; max: number; onChange: (n: number) => void; aria?: string }) {
  return (
    <input
      key={value}
      className="in"
      type="number"
      min={min}
      max={max}
      defaultValue={value}
      aria-label={aria}
      onBlur={(e) => {
        const n = Math.round(Number(e.target.value))
        const ok = e.target.value !== '' && Number.isFinite(n) ? Math.min(Math.max(n, min), max) : value
        e.target.value = String(ok)
        if (ok !== value) onChange(ok)
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}
