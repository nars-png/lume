import { useState } from 'react'
import { useStore, live } from '../store'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { Bar, Modal } from './ui'
import { Icon } from './Icon'
import { Picker } from './Picker'
import { fmtMin, today, WEEKDAYS } from '../lib/date'
import { bulletinGoalOf, bulletinId, bulletinName, bulletinStreak, bulletinUrl, bulletinWeek, COURTS, COURT_LABEL, YEARS, type BulletinRef } from '../lib/bulletins'
import type { BulletinGoal, Data } from '../types'

/** disciplina sugerida no registro; ela pode trocar no formulário */
function guessSubject(data: Data, b: BulletinRef) {
  const re = b.court === 'stf' ? /constitucional/i : /^direito civil/i
  return live(data.subjects).find((s) => re.test(s.name) && !/process/i.test(s.name))?.id
}

export function BulletinItem({ b, done }: { b: BulletinRef; done?: boolean }) {
  const data = useData()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const id = bulletinId(b)
  const name = bulletinName(b)
  const minutes = bulletinGoalOf(data.settings).minutes
  return (
    <div className={'goal' + (done ? ' done' : '')} style={{ borderLeftColor: 'var(--accent)' }}>
      <input type="checkbox" checked={!!done} onChange={() => (done ? st.remove('bulletins', id) : st.readBulletin(id, today()))} aria-label={`${name} lido`} />
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="small" style={{ fontWeight: 600 }}>Informativo {name}</span>
          {done ? <span className="tag ok">Lido</span> : <span className="tag">{fmtMin(minutes)}</span>}
        </div>
        <a className="small ext" href={bulletinUrl(b)} target="_blank" rel="noreferrer">Abrir no Dizer o Direito <Icon name="external" size={13} /></a>
      </div>
      {!done && (
        <button className="btn icon ghost" title="Registrar o tempo e marcar como lido" onClick={() => openStudy({ date: today(), type: 'leitura', minutes, note: `Informativo ${name}`, bulletinId: id, subjectId: guessSubject(data, b) })}>
          <Icon name="play" size={14} />
        </button>
      )}
    </div>
  )
}

/** Meta da semana: no Início e no topo da página Informativos (`full`) */
export function BulletinCard({ full }: { full?: boolean }) {
  const data = useData()
  const go = useUI((s) => s.go)
  const [open, setOpen] = useState(false)
  const g = bulletinGoalOf(data.settings)
  const t = today()
  const { done, next, target } = bulletinWeek(data, t)
  const streak = bulletinStreak(data, t)
  if (!g.on && !full) return null
  const days = [...g.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAYS[d].toLowerCase())
  return (
    <div className="card">
      <div className="card-h">
        <span className="label">Informativos da semana{g.on && target > 0 && ` · ${done.length}/${target}`}</span>
        {full ? <button className="btn sm" onClick={() => setOpen(true)}><Icon name="edit" size={14} /> Ajustar</button> : <button className="btn sm ghost" onClick={() => go('informativos')}>Ver todos <Icon name="right" size={14} /></button>}
      </div>
      {!g.on ? (
        <div className="small muted">A meta semanal está desligada. Ligue em Ajustar para ela voltar ao Início.</div>
      ) : (
        <>
          {target > 0 && <Bar pct={(100 * done.length) / target} kind="accent" />}
          <div style={{ marginTop: 10 }}>
            {next.map((b) => <BulletinItem key={bulletinId(b)} b={b} />)}
            {done.map((b) => <BulletinItem key={bulletinId(b)} b={b} done />)}
          </div>
          <div className="small muted" style={{ marginTop: 8 }}>
            {!next.length && done.length > 0 ? 'Meta da semana cumprida.' : !target ? 'Nenhuma edição para ler. Quando sair uma nova, avise na página Informativos.' : days.length ? `Entra no bloco Hoje em: ${days.join(' e ')}.` : 'Sem dia fixo: leia quando couber na semana.'}
            {streak > 1 && <> <b>{streak} semanas seguidas</b> com a meta cumprida.</>}
          </div>
        </>
      )}
      {open && <BulletinModal onClose={() => setOpen(false)} />}
    </div>
  )
}

export function BulletinModal({ onClose }: { onClose: () => void }) {
  const data = useData()
  const update = useStore((s) => s.updateSettings)
  const [g, setG] = useState<BulletinGoal>(() => bulletinGoalOf(data.settings))
  const upd = (p: Partial<BulletinGoal>) => setG((x) => ({ ...x, ...p }))
  const num = (label: string, v: number, set: (n: number) => void) => (
    <label className="field"><span>{label}</span><input className="in" inputMode="numeric" value={v} onFocus={(e) => e.target.select()} onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, '')) || 0)} /></label>
  )
  const ok = g.minutes > 0 && COURTS.every((c) => g.latest[c] > 0)
  return (
    <Modal
      title="Meta de informativos"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!ok} onClick={() => { update({ bulletins: g }); onClose() }}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <label className="check"><input type="checkbox" checked={g.on} onChange={(e) => upd({ on: e.target.checked })} /> Ter uma meta semanal de informativos</label>
      <div className="grid g3">
        {COURTS.map((c) => <div key={c}>{num(`${COURT_LABEL[c]} por semana`, g.perWeek[c], (n) => upd({ perWeek: { ...g.perWeek, [c]: n } }))}</div>)}
        {num('Tempo por edição (min)', g.minutes, (n) => upd({ minutes: n }))}
      </div>
      <div className="field">
        <span>Dias de leitura</span>
        <div className="row wrap" style={{ gap: 4 }}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const on = g.days.includes(d)
            return <button key={d} type="button" aria-pressed={on} className={'btn sm' + (on ? ' primary' : '')} onClick={() => upd({ days: on ? g.days.filter((x) => x !== d) : [...g.days, d] })}>{WEEKDAYS[d]}</button>
          })}
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={!!g.extraFrom} onChange={(e) => upd({ extraFrom: e.target.checked ? '2027-03-01' : null })} /> Acelerar os atrasados a partir de uma data</label>
      {g.extraFrom && (
        <div className="grid g3">
          <label className="field"><span>A partir de</span><input className="in" type="date" value={g.extraFrom} onChange={(e) => e.target.value && upd({ extraFrom: e.target.value })} /></label>
          {COURTS.map((c) => <div key={c}>{num(`${COURT_LABEL[c]} a mais`, g.extra[c], (n) => upd({ extra: { ...g.extra, [c]: n } }))}</div>)}
        </div>
      )}
      <div className="grid g3">
        <label className="field"><span>Ler desde</span><Picker value={String(g.fromYear)} options={YEARS.map((y) => ({ value: String(y), label: String(y) }))} onChange={(v) => v && upd({ fromYear: +v })} placeholder="Ano" search={false} /></label>
        {COURTS.map((c) => <div key={c}>{num(`${COURT_LABEL[c]} mais recente`, g.latest[c], (n) => upd({ latest: { ...g.latest, [c]: n } }))}</div>)}
      </div>
      <div className="xs muted">A leitura vai da edição mais nova para a mais antiga. Nos dias de leitura, o informativo entra no bloco Hoje depois das revisões e antes do conteúdo novo, se couber no limite do dia.</div>
    </Modal>
  )
}
