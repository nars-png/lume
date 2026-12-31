import { useMemo, useState } from 'react'
import { useScope, useSubjectsInScope } from '../hooks'
import { useStore, live, uid } from '../store'
import { useUI } from '../uiStore'
import { Icon } from '../components/Icon'
import { PctTag, Empty, Modal } from '../components/ui'
import { TopicSelect } from '../components/TopicSelect'
import { TYPE_LABEL } from '../components/StudyForm'
import { effectiveReviews, reviewsInScope, totals } from '../lib/stats'
import { fmtDate, fmtMin, today, weekday, relDays, addDays } from '../lib/date'
import { bulletinName, bulletinUrl, isBulletinReading, parseBulletinId } from '../lib/bulletins'
import { openErrors, reviewMinutes, routineOf } from '../lib/routine'
import { reviewMix } from '../lib/errorReviews'
import type { ID, Review } from '../types'
import { Picker } from '../components/Picker'
import { DateField } from '../components/DateField'

const DIFF: Record<NonNullable<Review['difficulty']>, { l: string; c: string }> = {
  facil: { l: 'Fácil', c: 'ok' },
  media: { l: 'Média', c: 'warn' },
  dificil: { l: 'Difícil', c: 'bad' },
}

function RescheduleModal({ r, onClose }: { r: Review; onClose: () => void }) {
  const st = useStore()
  const [d, setD] = useState(r.dueDate)
  return (
    <Modal
      title="Reagendar revisão"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!d} onClick={() => { st.rescheduleReview(r.id, d); onClose() }}>Salvar</button>
        </>
      }
    >
      <label className="field"><span>Nova data</span><DateField value={d} onChange={(v) => setD(v)} /></label>
      <div className="row wrap" style={{ gap: 6 }}>
        {[1, 2, 3, 7].map((n) => <button key={n} className="btn sm" onClick={() => setD(addDays(today(), n))}>{n === 1 ? 'Amanhã' : `Em ${n} dias`}</button>)}
      </div>
    </Modal>
  )
}

function NewReviewModal({ onClose }: { onClose: () => void }) {
  const { data, scope } = useScope()
  const st = useStore()
  const subjects = useSubjectsInScope()
  const [sid, setSid] = useState<ID | null>(subjects[0]?.id ?? null)
  const [tid, setTid] = useState<ID | null>(null)
  const [d, setD] = useState(addDays(today(), 1))
  const save = () => {
    if (!sid || !tid || !d) return
    st.set('reviews', { id: uid(), updatedAt: Date.now(), topicId: tid, subjectId: sid, dueDate: d, sourceDate: today(), intervalDays: Math.max(0, Math.round((Date.parse(d) - Date.parse(today())) / 864e5)), status: 'pendente' })
    onClose()
  }
  return (
    <Modal
      title="Nova revisão"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!tid} onClick={save}>Agendar</button>
        </>
      }
    >
      <label className="field"><span>Disciplina</span>
        <Picker value={sid} options={subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => { setSid(v); setTid(null) }} placeholder="Escolha a disciplina" searchPlaceholder="Buscar disciplina" />
      </label>
      <label className="field"><span>Tópico</span><TopicSelect data={data} scope={scope} subjectId={sid} value={tid} onChange={setTid} /></label>
      <label className="field"><span>Data da revisão</span><DateField value={d} onChange={(v) => setD(v)} /></label>
    </Modal>
  )
}

export function ReviewItem({ r }: { r: Review }) {
  const { data } = useScope()
  const st = useStore()
  const openStudy = useUI((s) => s.openStudy)
  const [menu, setMenu] = useState<'' | 'main' | 'diff'>('')
  const [resched, setResched] = useState(false)
  const t = data.topics[r.topicId]
  const bul = r.bulletinId ? parseBulletinId(r.bulletinId) : null
  const s = data.subjects[t?.subjectId ?? r.subjectId]
  // o estudo que gerou a revisão (mesmo tópico, no dia de origem); se não houver, o total do tópico
  const tl = live(data.logs).filter((l) => (bul ? l.bulletinId === r.bulletinId && isBulletinReading(l) : l.topicId === r.topicId))
  const src = tl.filter((l) => l.date === r.sourceDate)
  const tt = totals(src.length ? src : tl)
  const srcType = src[0]?.type
  const late = r.status === 'pendente' && r.dueDate < today()
  const done = r.status === 'feita'
  const close = () => setMenu('')
  const quest = r.kind === 'questoes'
  const short = r.kind === 'erros'
  const notify = useUI((s) => s.notify)
  const wrong = !bul && r.status === 'pendente' ? openErrors(data.logs, today()).get(r.topicId)?.count ?? 0 : 0
  const mix = reviewMix(data, r, wrong)
  const tick = () => {
    st.setReviewStatus(r.id, done ? 'pendente' : 'feita')
    if (!done && wrong) notify(`Revisão feita. Sem o registro das questões, ${wrong === 1 ? 'o erro deste assunto continua' : `os ${wrong} erros deste assunto continuam`} na lista.`)
  }
  const review = () => bul ? openStudy({ type: 'revisao', subjectId: r.subjectId, reviewId: r.id, bulletinId: r.bulletinId, minutes: reviewMinutes(r, routineOf(data.settings)), note: `Revisão do informativo ${bulletinName(bul)}` }) : openStudy({ type: quest ? 'questoes' : 'revisao', topicId: r.topicId, subjectId: r.subjectId, reviewId: r.id })
  return (
    <div className={'rev-item' + (done ? ' done' : '') + (r.status === 'ignorada' ? ' ignored' : '')}>
      <label className="rev-check" data-tip={done ? 'Voltar para pendente' : 'Marcar como feita, sem registro de estudo'}>
        <input type="checkbox" checked={done} onChange={tick} />
      </label>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <b className="rev-title">{bul ? `Informativo ${bulletinName(bul)}` : t?.title ?? '(tópico removido)'}</b>
          {quest ? <span className="tag ok">Questões do dia seguinte · revisão de 24h</span> : short ? <span className="tag warn">Revisão curta · só os erros</span> : <span className="tag">Revisão de {r.intervalDays} {r.intervalDays === 1 ? 'dia' : 'dias'}</span>}
          {r.status === 'pendente' && <span className="xs muted">{fmtMin(reviewMinutes(r, routineOf(data.settings)))}</span>}
          {r.difficulty && <span className={'tag ' + DIFF[r.difficulty].c}>{DIFF[r.difficulty].l}</span>}
          {late && <span className="tag bad">atrasada {relDays(r.dueDate)}</span>}
        </div>
        <div className="rev-subj" style={{ color: s?.color }}>{s?.name}</div>
        {bul && <a className="small ext" href={bulletinUrl(bul)} target="_blank" rel="noreferrer">Versão resumida no Dizer o Direito <Icon name="external" size={13} /></a>}
        {wrong > 0 && (
          <div className="rev-redo">
            <Icon name="review" size={14} />
            <span>{short ? 'Refaça' : 'Comece refazendo'} <b>{mix.redo < wrong ? `${mix.redo} dos ${wrong} erros` : wrong === 1 ? '1 erro' : `${wrong} erros`}</b>{mix.fresh > 0 ? <> e complete com {mix.fresh === 1 ? '1 questão nova' : `${mix.fresh} questões novas`}</> : mix.redo < wrong ? '; o resto fica para a próxima' : ''}.</span>
          </div>
        )}
        <div className="rev-meta">
          <span><Icon name="calendar" size={13} /> {bul ? 'Lido em' : 'Estudado em'} {fmtDate(r.sourceDate)}</span>
          {srcType && <span className="tag pri">{TYPE_LABEL[srcType]}</span>}
          {tt.minutes > 0 && <span><Icon name="timer" size={13} /> {fmtMin(tt.minutes)}</span>}
          {tt.qTotal > 0 && <span>{tt.qRight} / {tt.qTotal} <PctTag pct={tt.pct} /></span>}
          {done && r.doneAt && <span>· feita em {fmtDate(r.doneAt)}</span>}
        </div>
      </div>
      {r.status === 'pendente' && (
        <button className="btn sm primary" onClick={review}>
          <Icon name="play" size={13} /> <span className="hide-m">{quest ? 'Fazer questões' : short ? 'Refazer erros' : 'Revisar agora'}</span>
        </button>
      )}
      <div style={{ position: 'relative' }}>
        <button className="btn icon" onClick={() => setMenu(menu ? '' : 'main')} aria-label="Mais opções"><Icon name="dots" /></button>
        {menu && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 20 }} onClick={close} />
            <div className="pop-menu">
              {menu === 'main' ? (
                <>
                  <button onClick={() => { close(); review() }}><Icon name="edit" size={16} /> Registrar manualmente</button>
                  <button onClick={() => { close(); setResched(true) }}><Icon name="calendar" size={16} /> Reagendar</button>
                  <button onClick={() => setMenu('diff')}><Icon name="signal" size={16} /> Dificuldade <Icon name="right" size={14} className="end" /></button>
                  {r.status === 'pendente' ? (
                    <button onClick={() => { st.setReviewStatus(r.id, 'ignorada'); close() }}><Icon name="ban" size={16} /> Ignorar revisão</button>
                  ) : (
                    <button onClick={() => { st.setReviewStatus(r.id, 'pendente'); close() }}><Icon name="review" size={16} /> Voltar para pendente</button>
                  )}
                  <button className="danger" onClick={() => { close(); if (confirm('Excluir esta revisão?')) st.remove('reviews', r.id) }}><Icon name="trash" size={16} /> Excluir revisão</button>
                </>
              ) : (
                <>
                  <button onClick={() => setMenu('main')}><Icon name="left" size={14} /> Dificuldade</button>
                  {(Object.keys(DIFF) as (keyof typeof DIFF)[]).map((k) => (
                    <button key={k} onClick={() => { st.set('reviews', { ...r, difficulty: r.difficulty === k ? undefined : k }); close() }}>
                      <span className={'tag ' + DIFF[k].c}>{DIFF[k].l}</span> {r.difficulty === k && <Icon name="check" size={15} className="end" />}
                    </button>
                  ))}
                </>
              )}
            </div>
          </>
        )}
      </div>
      {resched && <RescheduleModal r={r} onClose={() => setResched(false)} />}
    </div>
  )
}

type Tab = 'programadas' | 'atrasadas' | 'ignoradas' | 'concluidas'

export default function Reviews() {
  const { data, scope } = useScope()
  const subjects = useSubjectsInScope()
  const [tab, setTab] = useState<Tab>('programadas')
  const [subj, setSubj] = useState('')
  const [filters, setFilters] = useState(false)
  const [creating, setCreating] = useState(false)
  const t = today()
  const all = useMemo(
    () => effectiveReviews(reviewsInScope(data, scope), t).filter((r) => !subj || (data.topics[r.topicId]?.subjectId ?? r.subjectId) === subj),
    [data, scope, t, subj]
  )
  const byDue = (a: Review, b: Review) => (a.dueDate < b.dueDate ? -1 : 1)
  const lists: Record<Tab, Review[]> = {
    programadas: all.filter((r) => r.status === 'pendente' && r.dueDate >= t).sort(byDue),
    atrasadas: all.filter((r) => r.status === 'pendente' && r.dueDate < t).sort(byDue),
    ignoradas: all.filter((r) => r.status === 'ignorada').sort(byDue),
    concluidas: all.filter((r) => r.status === 'feita').sort((a, b) => ((a.doneAt ?? '') > (b.doneAt ?? '') ? -1 : 1)),
  }
  const list = lists[tab]
  const groups: [string, Review[]][] = []
  list.forEach((r) => {
    const k = tab === 'concluidas' ? r.doneAt ?? r.dueDate : r.dueDate
    const g = groups.find((x) => x[0] === k)
    if (g) g[1].push(r)
    else groups.push([k, [r]])
  })
  const TABS: [Tab, string][] = [['programadas', 'Programadas'], ['atrasadas', 'Atrasadas'], ['ignoradas', 'Ignoradas'], ['concluidas', 'Concluídas']]

  return (
    <div className="stack">
      <div className="row wrap between">
        <div className="tabs">
          {TABS.map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {l} {k === 'atrasadas' && lists.atrasadas.length > 0 && <span className="tag bad">{lists.atrasadas.length}</span>}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" onClick={() => setCreating(true)}><Icon name="calPlus" size={16} /> Nova revisão</button>
          <button className={'btn' + (subj ? ' primary' : '')} onClick={() => setFilters(!filters)}><Icon name="filter" size={15} /> Filtros <Icon name={filters ? 'up' : 'down'} size={14} /></button>
        </div>
      </div>
      {filters && (
        <div className="card row wrap" style={{ gap: 12 }}>
          <label className="field" style={{ minWidth: 240 }}><span>Disciplina</span>
            <Picker value={subj || null} options={subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => setSubj(v ?? '')} placeholder="Todas as disciplinas" emptyLabel="Todas as disciplinas" searchPlaceholder="Buscar disciplina" />
          </label>
          <span className="small muted grow">Intervalos padrão: {data.settings.reviewIntervals.join(', ')} dias (mude em Ajustes).</span>
        </div>
      )}
      {!list.length && (
        <div className="card">
          <Empty title={tab === 'atrasadas' ? 'Nenhuma revisão atrasada' : 'Nada por aqui'}>As revisões são criadas quando você registra o primeiro estudo de um tópico, ou em “Nova revisão”.</Empty>
        </div>
      )}
      {groups.slice(0, 80).map(([k, rs]) => (
        <div key={k} className="card">
          <div className="card-h rev-day">
            <span><b>{k === t ? 'Hoje' : fmtDate(k, k.slice(0, 4) !== t.slice(0, 4))}</b> <span className="muted">{weekday(k)}</span></span>
            <span className="small muted">{rs.length} {rs.length === 1 ? 'revisão' : 'revisões'}</span>
          </div>
          {rs.map((r) => <ReviewItem key={r.id} r={r} />)}
        </div>
      ))}
      {creating && <NewReviewModal onClose={() => setCreating(false)} />}
    </div>
  )
}
