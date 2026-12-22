import { useState } from 'react'
import { useStore, live } from '../store'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { Bar, Modal } from './ui'
import { Icon } from './Icon'
import { Picker } from './Picker'
import { fmtDate, fmtMin, today } from '../lib/date'
import { bulletinGoalOf, bulletinId, bulletinName, bulletinStreak, bulletinUrl, bulletinWeek, isBulletinReading, COURTS, COURT_LABEL, YEARS, type BulletinRef } from '../lib/bulletins'
import { routineOf } from '../lib/routine'
import type { BulletinGoal, Data } from '../types'

/** disciplina sugerida no registro; ela pode trocar no formulário */
function guessSubject(data: Data, b: BulletinRef) {
  const re = b.court === 'stf' ? /constitucional/i : /^direito civil/i
  return live(data.subjects).find((s) => re.test(s.name) && !/process/i.test(s.name))?.id
}

/** abre o registro da leitura: data, tempo e revisões; ao salvar, a edição fica lida e vai para o calendário */
export function useRegisterReading() {
  const data = useData()
  const openStudy = useUI((s) => s.openStudy)
  return (b: BulletinRef) =>
    openStudy({ date: today(), type: 'leitura', minutes: bulletinGoalOf(data.settings).minutes, note: `Informativo ${bulletinName(b)}`, bulletinId: bulletinId(b), subjectId: guessSubject(data, b) })
}

export function UnreadModal({ b, onClose }: { b: BulletinRef; onClose: () => void }) {
  const data = useData()
  const unread = useStore((s) => s.unreadBulletin)
  const id = bulletinId(b)
  const log = live(data.logs).find((l) => l.bulletinId === id && isBulletinReading(l))
  return (
    <Modal
      title={`Desmarcar ${bulletinName(b)}?`}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" onClick={() => { unread(id); onClose() }}>Desmarcar</button>
        </>
      }
    >
      <div className="small">{log ? `O informativo volta para a fila. O registro de ${fmtDate(log.date)} (${fmtMin(log.minutes)}) sai do calendário e das estatísticas, junto com as revisões pendentes dele. Para mudar só a data ou o tempo, edite o registro no Histórico.` : 'O informativo volta para a fila.'}</div>
    </Modal>
  )
}

export function BulletinItem({ b, done }: { b: BulletinRef; done?: boolean }) {
  const data = useData()
  const register = useRegisterReading()
  const [undo, setUndo] = useState(false)
  const name = bulletinName(b)
  const readAt = data.bulletins[bulletinId(b)]?.readAt
  return (
    <>
    <div className={'goal' + (done ? ' done' : '')} style={{ borderLeftColor: 'var(--accent)' }}>
      <input type="checkbox" checked={!!done} onChange={() => (done ? setUndo(true) : register(b))} aria-label={`${name} lido`} />
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="small" style={{ fontWeight: 600 }}>Informativo {name}</span>
          {done ? <span className="tag ok">Lido{readAt && ` em ${fmtDate(readAt)}`}</span> : <span className="tag">{fmtMin(bulletinGoalOf(data.settings).minutes)}</span>}
        </div>
        <a className="small ext" href={bulletinUrl(b)} target="_blank" rel="noreferrer">Abrir no Dizer o Direito <Icon name="external" size={13} /></a>
      </div>
      {!done && <button className="btn sm" onClick={() => register(b)}><Icon name="check" size={14} /> Já li</button>}
    </div>
    {/* fora do cartão: a transparência dele prenderia o aviso atrás do menu do celular */}
    {undo && <UnreadModal b={b} onClose={() => setUndo(false)} />}
    </>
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
          {(!next.length || streak > 1) && (
            <div className="small muted" style={{ marginTop: 8 }}>
              {!target ? 'Nenhuma edição para ler. Quando sair uma nova, avise na página Informativos.' : !next.length && 'Meta da semana cumprida.'}
              {streak > 1 && <> <b>{streak} semanas seguidas</b> com a meta cumprida.</>}
            </div>
          )}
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
  const [ivs, setIvs] = useState(() => g.reviewIntervals.join(', '))
  const [revMin, setRevMin] = useState(() => routineOf(data.settings).bulletinReviewMin)
  const intervals = [...new Set((ivs.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0))].sort((a, b) => a - b)
  const upd = (p: Partial<BulletinGoal>) => setG((x) => ({ ...x, ...p }))
  const num = (label: string, v: number, set: (n: number) => void) => (
    <label className="field"><span>{label}</span><input className="in" inputMode="numeric" value={v} onFocus={(e) => e.target.select()} onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, '')) || 0)} /></label>
  )
  const ok = g.minutes > 0 && revMin > 0 && intervals.length > 0 && COURTS.every((c) => g.latest[c] > 0)
  return (
    <Modal
      title="Meta de informativos"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!ok} onClick={() => { update({ bulletins: { ...g, reviewIntervals: intervals }, routine: { ...data.settings.routine, bulletinReviewMin: revMin } }); onClose() }}><Icon name="check" /> Salvar</button>
        </>
      }
    >
      <label className="check"><input type="checkbox" checked={g.on} onChange={(e) => upd({ on: e.target.checked })} /> Ter uma meta semanal de informativos</label>
      <div className="grid g3">
        {COURTS.map((c) => <div key={c}>{num(`${COURT_LABEL[c]} por semana`, g.perWeek[c], (n) => upd({ perWeek: { ...g.perWeek, [c]: n } }))}</div>)}
        {num('Tempo por edição (min)', g.minutes, (n) => upd({ minutes: n }))}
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
      <div className="grid g2">
        <label className="field"><span>Revisar depois de (dias)</span><input className="in" value={ivs} placeholder="Ex.: 7, 30" onChange={(e) => setIvs(e.target.value)} /></label>
        {num('Tempo de cada revisão (min)', revMin, setRevMin)}
      </div>
      <label className="check"><input type="checkbox" checked={g.reviewOn} onChange={(e) => upd({ reviewOn: e.target.checked })} /> Já deixar as revisões marcadas ao registrar uma leitura</label>
      <div className="xs muted">A leitura vai da edição mais nova para a mais antiga. As revisões são rápidas (versão resumida + Anki) e disputam o limite do dia com as outras.</div>
    </Modal>
  )
}
