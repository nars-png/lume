import { useMemo, useState } from 'react'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { ChallengesTab } from '../components/Challenges'
import { Icon } from '../components/Icon'
import { MedalArt, plateText } from '../components/Medal'
import { Bar, Empty, Modal } from '../components/ui'
import { achievements, currentStreak, earnedMedals, FAMILY, fmtN, missingText, nearest, targetText, totalMedals, type FamilyId, type FamilyState } from '../lib/achievements'
import { fmtDate, today } from '../lib/date'

const GROUPS: { l: string; ids: FamilyId[] }[] = [
  { l: 'Revisão e erros', ids: ['revisoes', 'erros', 'virada', 'dominio'] },
  { l: 'Questões e prova', ids: ['acertos', 'simulados', 'corte', 'informativos'] },
  { l: 'Ritmo', ids: ['semanas', 'sequencia', 'desafios'] },
  { l: 'Marcos', ids: ['primeira', 'recomeco'] },
]

export default function Achievements() {
  const tab = useUI((s) => s.awardsTab)
  const setTab = useUI((s) => s.setAwardsTab)
  return (
    <div className="stack">
      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        <button className={tab === 'medalhas' ? 'on' : ''} onClick={() => setTab('medalhas')}>Medalhas</button>
        <button className={tab === 'desafios' ? 'on' : ''} onClick={() => setTab('desafios')}>Desafios</button>
      </div>
      {tab === 'desafios' ? <ChallengesTab /> : <Medals />}
    </div>
  )
}

function Medals() {
  const data = useData()
  const t = today()
  const states = useMemo(() => achievements(data, t), [data, t])
  const earned = useMemo(() => earnedMedals(states), [states])
  const streak = useMemo(() => currentStreak(data, t), [data, t])
  const [open, setOpen] = useState<FamilyId | null>(null)
  const by = Object.fromEntries(states.map((s) => [s.family.id, s])) as Record<FamilyId, FamilyState>
  const near = nearest(states, 3)

  return (
    <div className="stack">
      <div className="grid g-main">
        <div className="card">
          <div className="card-h"><span className="label">Sua estante</span><span className="small muted"><b>{earned.length}</b> de {totalMedals} luzes acesas</span></div>
          {earned.length ? (
            <div className="shelf">
              {earned.slice(0, 12).map((m) => (
                <button key={m.id} onClick={() => setOpen(m.family.id)} aria-label={`${m.family.name}, ${targetText(m.family, m.target)}, ${fmtDate(m.date, true)}`}>
                  <MedalArt id={m.family.id} level={m.level} rays={m.family.levels.length} plate={plateText(m.family.id, m.target, m.family.percent)} size={84} />
                  <span className="xs muted">{fmtDate(m.date, true)}</span>
                </button>
              ))}
            </div>
          ) : (
            <Empty title="Tudo pronto para acender">A primeira luz sai com o seu primeiro estudo registrado.</Empty>
          )}
        </div>
        <div className="card">
          <span className="label">Mais perto de acender</span>
          <div className="mt">
            {near.map((s) => (
              <button key={s.family.id} className="near" onClick={() => setOpen(s.family.id)}>
                <MedalArt id={s.family.id} level={s.level} rays={s.family.levels.length} size={40} />
                <span className="grow"><b className="small">{s.family.name}</b><span className="xs muted">{missingText(s)}</span><Bar pct={100 * s.progress} kind="accent" /></span>
              </button>
            ))}
            {!near.length && <div className="small muted">Aparece depois dos primeiros registros.</div>}
          </div>
          {streak > 0 && <div className="small mt"><Icon name="flame" size={14} /> <b>{streak}</b> {streak === 1 ? 'dia' : 'dias'} de estudo em sequência agora, sem contar a folga.</div>}
        </div>
      </div>

      {GROUPS.map((g) => (
        <section key={g.l}>
          <h2 className="aw-h">{g.l}</h2>
          <div className="aw-grid">
            {g.ids.map((id) => {
              const s = by[id]
              const target = s.next ?? s.family.levels.at(-1)!
              return (
                <button key={id} className={'card aw' + (s.level ? ' on' : '')} onClick={() => setOpen(id)}>
                  <MedalArt id={id} level={s.level} rays={s.family.levels.length} plate={plateText(id, s.level ? s.family.levels[s.level - 1] : target, s.family.percent)} size={104} />
                  <b>{s.family.name}</b>
                  <span className="xs muted">{s.level ? `Nível ${s.level} de ${s.family.levels.length} · ${fmtDate(s.dates.at(-1)!, true)}` : 'Ainda apagada'}</span>
                  <span className="aw-next">
                    {s.next ? <><Bar pct={100 * s.progress} kind="accent" /><span className="xs">{missingText(s)}</span></> : <span className="tag ok"><Icon name="check" size={12} /> completa</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
      <div className="small muted">Conta tudo o que está registrado no Lume, em todos os planos. Não há medalha por horas num dia só nem por estudar até tarde.</div>
      {open && <Detail s={by[open]} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Detail({ s, onClose }: { s: FamilyState; onClose: () => void }) {
  const f = FAMILY[s.family.id]
  return (
    <Modal title={f.name} onClose={onClose}>
      <div className="small">{f.rule}</div>
      <div className="small muted">{f.percent ? (s.value ? `Sua melhor nota: ${s.value}%` : 'Nenhum simulado com nota ainda') : `Até agora: ${fmtN(s.value)} ${f.unit[s.value === 1 ? 0 : 1]}`}{s.next && s.value > 0 && !f.percent ? ` · ${missingText(s)}` : ''}</div>
      <div className="aw-levels">
        {f.levels.map((n, i) => (
          <div key={n}>
            <MedalArt id={f.id} level={i < s.level ? i + 1 : 0} rays={f.levels.length} plate={plateText(f.id, n, f.percent)} size={78} />
            <span className="xs">{targetText(f, n)}</span>
            <span className="xs muted">{s.dates[i] ? fmtDate(s.dates[i], true) : 'apagada'}</span>
          </div>
        ))}
      </div>
    </Modal>
  )
}
