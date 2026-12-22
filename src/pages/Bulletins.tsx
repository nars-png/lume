import { Fragment, useState } from 'react'
import { useStore } from '../store'
import { useData } from '../hooks'
import { useUI } from '../uiStore'
import { BulletinCard, UnreadModal, useRegisterReading } from '../components/Bulletins'
import { Icon } from '../components/Icon'
import { Bar } from '../components/ui'
import { bulletinForecast, bulletinGoalOf, bulletinId, bulletinName, bulletinUrl, COURTS, COURT_LABEL, unread, YEARS, YEAR_START } from '../lib/bulletins'
import { fmtDate, MONTHS, parseISO, today } from '../lib/date'
import type { Court } from '../types'

const monthYear = (d: string) => `${MONTHS[parseISO(d).getMonth()]} de ${parseISO(d).getFullYear()}`

export default function Bulletins() {
  const data = useData()
  const st = useStore()
  const notify = useUI((s) => s.notify)
  const [court, setCourt] = useState<Court>('stf')
  const [sel, setSel] = useState<number | null>(null)
  const [undo, setUndo] = useState(false)
  const register = useRegisterReading()
  const t = today()
  const g = bulletinGoalOf(data.settings)
  const latest = g.latest[court]
  const readOf = (n: number) => {
    const b = data.bulletins[bulletinId({ court, number: n })]
    return b && !b.deleted ? b : undefined
  }
  const years = YEARS.filter((y) => y >= g.fromYear).reverse()
  const cur = sel != null ? { court, number: sel } : null
  const curRead = sel != null ? readOf(sel) : undefined

  function published(c: Court) {
    const n = g.latest[c] + 1
    st.updateSettings({ bulletins: { ...g, latest: { ...g.latest, [c]: n } } })
    if (c === court) setSel(null)
    notify(`${COURT_LABEL[c]} ${n} entrou na lista.`)
  }

  return (
    <div className="grid g-main">
      {undo && cur && <UnreadModal b={cur} onClose={() => setUndo(false)} />}
      <div className="stack">
        <BulletinCard full />
        <div className="card">
          <div className="card-h">
            <span className="label">Edições</span>
            <div className="tabs">{COURTS.map((c) => <button key={c} className={court === c ? 'on' : ''} onClick={() => { setCourt(c); setSel(null) }}>{COURT_LABEL[c]}</button>)}</div>
          </div>
          <div className="small muted">Toque numa edição para abrir ou marcar como lida.</div>
          {years.map((y) => {
            const nextYear = YEAR_START[y + 1]
            const end = nextYear ? Math.min(latest, nextYear[court] - 1) : latest
            const nums = Array.from({ length: Math.max(0, end - YEAR_START[y][court] + 1) }, (_, i) => end - i)
            const read = nums.filter(readOf).length
            return (
              <div key={y} className="mt">
                <div className="row between small" style={{ marginBottom: 6 }}><b>{nextYear ? y : `${y} em diante`}</b><span className="muted">{read} de {nums.length} lidas</span></div>
                <Bar pct={nums.length ? (100 * read) / nums.length : 0} kind="ok" />
                <div className="bul-grid">
                  {nums.map((n) => (
                    <Fragment key={n}>
                      <button className={(readOf(n) ? 'read' : '') + (sel === n ? ' sel' : '')} aria-pressed={sel === n} aria-label={`${COURT_LABEL[court]} ${n}${readOf(n) ? ', lida' : ''}`} onClick={() => setSel(sel === n ? null : n)}>{n}</button>
                      {cur?.number === n && (
                        <div className="bul-sel">
                          <div className="grow">
                            <b>Informativo {bulletinName(cur)}</b>
                            <div className="xs muted">{curRead ? (curRead.readAt ? `Lido em ${fmtDate(curRead.readAt, true)}` : 'Lido antes de começar a meta') : 'Ainda não lido'}</div>
                          </div>
                          <a className="btn sm" href={bulletinUrl(cur)} target="_blank" rel="noreferrer"><Icon name="external" size={14} /> Abrir</a>
                          {curRead ? (
                            <button className="btn sm" onClick={() => setUndo(true)}>Desmarcar</button>
                          ) : (
                            <>
                              <button className="btn sm" onClick={() => st.readBulletin(bulletinId(cur), null)}>Já tinha lido antes</button>
                              <button className="btn sm primary" onClick={() => register(cur)}><Icon name="check" size={14} /> Registrar leitura</button>
                            </>
                          )}
                        </div>
                      )}
                    </Fragment>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="stack">
        <div className="card">
          <div className="card-h"><span className="label">Saiu edição nova?</span></div>
          <div className="small muted">O Lume não consulta o site sozinho. Quando sair uma edição, toque no botão e ela passa a ser a próxima da fila.</div>
          <div className="row wrap mt">
            {COURTS.map((c) => <button key={c} className="btn sm" onClick={() => published(c)}><Icon name="plus" size={14} /> Saiu o {COURT_LABEL[c]} {g.latest[c] + 1}</button>)}
          </div>
          <a className="small ext mt" href="https://www.dizerodireito.com.br/" target="_blank" rel="noreferrer">Ver o site Dizer o Direito <Icon name="external" size={13} /></a>
        </div>
        {g.on && (
          <div className="card">
            <div className="card-h"><span className="label">No ritmo da meta</span></div>
            {years.map((y) => {
              const left = COURTS.reduce((a, c) => a + unread(data, c, y).length, 0)
              const end = bulletinForecast(data, t, y)
              return (
                <div key={y} className="list-item small">
                  <div className="grow"><b>Desde {y}</b><div className="xs muted">{left} {left === 1 ? 'edição' : 'edições'} para ler</div></div>
                  <span>{!left ? 'em dia' : end ? monthYear(end) : 'não termina'}</span>
                </div>
              )
            })}
            <div className="xs muted" style={{ marginTop: 6 }}>Quando você ficaria em dia, já contando as edições novas (cerca de 3 por mês de cada tribunal).</div>
          </div>
        )}
        <div className="card">
          <div className="card-h"><span className="label">Como ler</span></div>
          <ul className="rhythm small">
            <li>Abra o PDF completo e comece pelos julgados das matérias que você já está estudando.</li>
            <li>Pule o que não está nos seus editais.</li>
            <li>Leve para o Anki só a tese que você erraria numa questão.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
