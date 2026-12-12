import { useMemo, useState } from 'react'
import { useScope } from '../hooks'
import { useStore } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { PctTag, Empty } from '../components/ui'
import { effectiveReviews, reviewsInScope, totals } from '../lib/stats'
import { live } from '../store'
import { fmtDate, today, weekday, relDays, addDays } from '../lib/date'
import type { Review } from '../types'

export function ReviewItem({ r }: { r: Review }) {
  const { data } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const [menu, setMenu] = useState(false)
  const t = data.topics[r.topicId]
  const s = data.subjects[t?.subjectId ?? r.subjectId]
  const tl = live(data.logs).filter((l) => l.topicId === r.topicId)
  const tt = totals(tl)
  const late = r.status === 'pendente' && r.dueDate < today()
  return (
    <div className="list-item" style={{ position: 'relative' }}>
      <span className="dot" style={{ background: s?.color, width: 10, height: 10 }} />
      <div className="grow">
        <div className="row wrap" style={{ gap: 6 }}>
          <b className="small">{t?.title ?? '(tópico removido)'}</b>
          <span className="tag pri">Revisão de {r.intervalDays} {r.intervalDays === 1 ? 'dia' : 'dias'}</span>
          {late && <span className="tag bad">atrasada {relDays(r.dueDate)}</span>}
        </div>
        <div className="xs muted" style={{ marginTop: 3 }}>
          {s?.name} · estudado em {fmtDate(r.sourceDate)} {tt.qTotal > 0 && <>· {tt.qRight}/{tt.qTotal} <PctTag pct={tt.pct} /></>}
          {r.status === 'feita' && r.doneAt && <> · feita em {fmtDate(r.doneAt)}</>}
        </div>
      </div>
      {r.status === 'pendente' && (
        <button className="btn sm primary" onClick={() => openStudy({ type: 'revisao', topicId: r.topicId, subjectId: r.subjectId, reviewId: r.id })}>
          <Icon name="play" size={13} /> Revisar
        </button>
      )}
      <button className="btn icon ghost" onClick={() => setMenu(!menu)} aria-label="Mais opções"><Icon name="more" /></button>
      {menu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 20 }} onClick={() => setMenu(false)} />
          <div className="card" style={{ position: 'absolute', right: 0, top: '100%', zIndex: 21, padding: 6, display: 'flex', flexDirection: 'column', minWidth: 210 }}>
            {r.status !== 'feita' && <button className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => { st.setReviewStatus(r.id, 'feita'); setMenu(false) }}>Marcar como feita (sem registro)</button>}
            {r.status === 'pendente' && <button className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => { st.rescheduleReview(r.id, addDays(today(), 1)); setMenu(false) }}>Adiar para amanhã</button>}
            {r.status === 'pendente' && <button className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => { const d = prompt('Nova data (AAAA-MM-DD)', r.dueDate); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) st.rescheduleReview(r.id, d); setMenu(false) }}>Reagendar…</button>}
            {r.status === 'pendente' && <button className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => { st.setReviewStatus(r.id, 'ignorada'); setMenu(false) }}>Ignorar</button>}
            {r.status !== 'pendente' && <button className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => { st.setReviewStatus(r.id, 'pendente'); setMenu(false) }}>Voltar para pendente</button>}
          </div>
        </>
      )}
    </div>
  )
}

type Tab = 'pendentes' | 'proximas' | 'feitas' | 'ignoradas'

export default function Reviews() {
  const { data, scope } = useScope()
  const [tab, setTab] = useState<Tab>('pendentes')
  const t = today()
  const all = useMemo(() => effectiveReviews(reviewsInScope(data, scope), t), [data, scope, t])
  const pend = all.filter((r) => r.status === 'pendente' && r.dueDate <= t)
  const late = pend.filter((r) => r.dueDate < t).length
  const lists: Record<Tab, Review[]> = {
    pendentes: pend.sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1)),
    proximas: all.filter((r) => r.status === 'pendente' && r.dueDate > t).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1)),
    feitas: all.filter((r) => r.status === 'feita').sort((a, b) => ((a.doneAt ?? '') > (b.doneAt ?? '') ? -1 : 1)),
    ignoradas: all.filter((r) => r.status === 'ignorada'),
  }
  const list = lists[tab]
  const groups: [string, Review[]][] = []
  list.forEach((r) => {
    const k = tab === 'feitas' ? r.doneAt ?? r.dueDate : tab === 'pendentes' ? (r.dueDate < t ? 'atrasadas' : t) : r.dueDate
    const g = groups.find((x) => x[0] === k)
    if (g) g[1].push(r)
    else groups.push([k, [r]])
  })

  return (
    <div className="stack">
      <div className="row wrap between">
        <div className="tabs">
          <button className={tab === 'pendentes' ? 'on' : ''} onClick={() => setTab('pendentes')}>Para hoje {pend.length > 0 && <span className="tag bad">{pend.length}</span>}</button>
          <button className={tab === 'proximas' ? 'on' : ''} onClick={() => setTab('proximas')}>Próximas</button>
          <button className={tab === 'feitas' ? 'on' : ''} onClick={() => setTab('feitas')}>Concluídas</button>
          <button className={tab === 'ignoradas' ? 'on' : ''} onClick={() => setTab('ignoradas')}>Ignoradas</button>
        </div>
        <span className="small muted">Intervalos: {data.settings.reviewIntervals.join(', ')} dias {late > 0 && `· ${late} atrasadas`}</span>
      </div>
      {!list.length && <div className="card"><Empty title={tab === 'pendentes' ? 'Tudo em dia' : 'Nada por aqui'}>As revisões são criadas quando você registra o primeiro estudo de um tópico.</Empty></div>}
      {groups.slice(0, 80).map(([k, rs]) => (
        <div key={k} className="card">
          <div className="card-h">
            <b className="small">{k === 'atrasadas' ? 'Atrasadas' : k === t ? 'Hoje' : `${fmtDate(k, k.slice(0, 4) !== t.slice(0, 4))} · ${weekday(k)}`}</b>
            <span className="xs muted">{rs.length} {rs.length === 1 ? 'revisão' : 'revisões'}</span>
          </div>
          {rs.map((r) => <ReviewItem key={r.id} r={r} />)}
        </div>
      ))}
    </div>
  )
}
