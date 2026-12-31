import { useMemo, useState } from 'react'
import { live } from '../store'
import { useScope } from '../hooks'
import { useUI } from '../uiStore'
import { Icon } from './Icon'
import { GoalItem, goalLabel, goalsInScope, RescheduleModal } from './Goals'
import { BackupButton, LastBackup } from './Backup'
import { Bar, Empty, PctTag } from './ui'
import { addDays, fmtDate, fmtMin, startOfWeek, today } from '../lib/date'
import { balanceWeek, isSunday, lookAhead, weekBalance, weekTips, type BalanceInput, type GoalOutcome, type Tip, type WeekBalance } from '../lib/balance'
import { planSubjectOf, reviewsInScope, scopedLogs, totals } from '../lib/stats'
import type { PeriodKind } from '../lib/report'
import { ReportPage } from './Report'
import type { Goal } from '../types'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : null)

function useBalanceInput() {
  const { data, scope } = useScope()
  const input = useMemo<BalanceInput>(() => ({ goals: goalsInScope(data, scope), reviews: reviewsInScope(data, scope), logs: scopedLogs(data, scope).map((l) => ({ ...l, subjectId: planSubjectOf(data, scope, l) })), plan: scope.plan }), [data, scope])
  return { data, input }
}

/** uma sugestão com o botão que abre a tela onde ela decide; nada muda sozinho */
function TipRow({ tip, next }: { tip: Tip; next: boolean }) {
  const { data } = useScope()
  const go = useUI((s) => s.go)
  const notify = useUI((s) => s.notify)
  const [resch, setResch] = useState(false)
  const when = next ? 'A próxima semana' : 'O resto da semana'
  let title = ''
  let text = ''
  let action: { l: string; f: () => void }
  switch (tip.kind) {
    case 'atrasadas':
      title = `Remarcar ${plural(tip.goals.length, 'meta atrasada', 'metas atrasadas')} (${fmtMin(tip.minutes)})`
      text = `${tip.goals.length === 1 ? 'Ela entra' : 'Elas entram'} depois das revisões e na frente do conteúdo novo. Você vê como fica antes de confirmar.`
      action = { l: 'Ver como fica', f: () => setResch(true) }
      break
    case 'cheia':
      title = `${when} passa do tempo livre em ${fmtMin(tip.over)}`
      text = tip.cut.length ? `Se precisar adiar algo, comece pelo que menos cai: ${tip.cut.map((g) => goalLabel(data, g)).join('; ')}.` : 'Vale adiar as metas de menor peso.'
      action = { l: 'Abrir calendário', f: () => go('calendario') }
      break
    case 'ritmo':
      title = 'Diminuir as metas por dia'
      text = `Nas duas últimas semanas você cumpriu ${tip.pct[0]}% e ${tip.pct[1]}% do tempo planejado. Foram ${fmtMin(tip.perDay)} de estudo por dia, em média, e o limite está em ${fmtMin(tip.limit)}.`
      action = { l: 'Ajustar o ritmo', f: () => go('ciclo') }
      break
    case 'materia':
      title = `Reforçar ${data.subjects[tip.subjectId]?.name ?? 'a matéria'}`
      text = `Foram ${tip.pct}% de acerto em ${tip.total} questões, o menor da semana. As revisões já começam pelos erros; veja quais são e por quê.`
      action = { l: 'Ver os erros', f: () => go('erros') }
  }
  return (
    <div className="row wrap bal-tip">
      <div className="grow">
        <b>{title}</b>
        <div className="small muted">{text}</div>
      </div>
      <button className="btn sm" onClick={action.f}>{action.l}</button>
      {resch && tip.kind === 'atrasadas' && <RescheduleModal date={tip.goals[0].date} initial={tip.goals} onClose={() => setResch(false)} onDone={(_p, msg) => notify(msg)} />}
    </div>
  )
}

const OUTCOME: Record<Exclude<GoalOutcome, 'feita'>, (g: Goal) => { l: string; c: string }> = {
  atrasada: () => ({ l: 'Falta remarcar', c: 'bad' }),
  remarcada: (g) => ({ l: `Remarcada para ${fmtDate(g.date, true)}`, c: 'warn' }),
  depois: (g) => ({ l: `Feita em ${fmtDate(g.doneAt!, true)}`, c: 'ok' }),
  aberta: () => ({ l: 'Ainda dá tempo', c: '' }),
}

const reviewsPlanned = (b: WeekBalance) => b.reviewsDone + b.reviewsLeft

const PERIODS: { v: 'semana' | PeriodKind; l: string }[] = [
  { v: 'semana', l: 'Semana' },
  { v: 'mes', l: 'Mês' },
  { v: 'trimestre', l: 'Trimestre' },
  { v: 'semestre', l: 'Semestre' },
]

/** Página em Estatísticas: a semana é um balanço (planejado e cumprido); os períodos maiores, um boletim (agora e antes). */
export function BalancePage() {
  const [v, setV] = useState<'semana' | PeriodKind>('semana')
  return (
    <div className="stack">
      <div className="tabs" style={{ alignSelf: 'flex-start' }}>
        {PERIODS.map((p) => <button key={p.v} className={v === p.v ? 'on' : ''} onClick={() => setV(p.v)}>{p.l}</button>)}
      </div>
      {v === 'semana' ? <WeekBalancePage /> : <ReportPage key={v} kind={v} />}
    </div>
  )
}

function WeekBalancePage() {
  const { data, input } = useBalanceInput()
  const t = today()
  const cur = startOfWeek(t)
  const first = useMemo(() => {
    const d = [...input.logs.map((l) => l.date), ...input.goals.map((g) => g.lateFrom ?? g.date)].sort()[0]
    return d ? startOfWeek(d) : cur
  }, [input, cur])
  const [week, setWeek] = useState(() => (balanceWeek(t) < first ? cur : balanceWeek(t)))
  const b = useMemo(() => weekBalance(data, input, week, t), [data, input, week, t])
  const prev = useMemo(() => weekBalance(data, input, addDays(week, -7), t), [data, input, week, t])
  // sugestão é para agora: não faz sentido numa semana antiga
  const recent = week >= balanceWeek(t)
  const tips = useMemo(() => (recent ? weekTips(data, input, b, t) : []), [recent, data, input, b, t])
  const ahead = useMemo(() => lookAhead(data, input, t), [data, input, t])
  const behind = b.goals.filter((x) => x.outcome !== 'feita' && x.outcome !== 'aberta')
  const open = b.goals.filter((x) => x.outcome === 'aberta')
  const diff = prev.minutes ? Math.round((100 * (b.minutes - prev.minutes)) / prev.minutes) : null

  const weekLogs = input.logs.filter((l) => l.date >= b.start && l.date <= b.end)
  const subjectIds = new Set([...weekLogs.map((l) => l.subjectId), ...b.goals.flatMap((x) => (x.goal.subjectId ? [x.goal.subjectId] : []))])
  const subjects = [...subjectIds]
    .map((id) => {
      const mine = b.goals.filter((x) => x.goal.subjectId === id)
      return { s: data.subjects[id], t: totals(weekLogs.filter((l) => l.subjectId === id)), done: mine.filter((x) => x.outcome === 'feita').length, n: mine.length }
    })
    .filter((x) => x.s)
    .sort((x, y) => y.t.minutes - x.t.minutes || y.n - x.n)

  if (!live(data.logs).length && !live(data.goals).length) return <div className="card"><Empty title="Sem dados ainda">O balanço aparece depois das primeiras metas ou dos primeiros estudos.</Empty></div>

  return (
    <div className="stack">
      <div className="row wrap">
        <button className="btn icon sm" aria-label="Semana anterior" disabled={week <= first} onClick={() => setWeek(addDays(week, -7))}><Icon name="left" size={14} /></button>
        <b>{fmtDate(b.start, true)} a {fmtDate(b.end, true)}</b>
        <button className="btn icon sm" aria-label="Próxima semana" disabled={week >= cur} onClick={() => setWeek(addDays(week, 7))}><Icon name="right" size={14} /></button>
        {!b.closed && <span className="tag">em andamento</span>}
      </div>

      <div className="grid g4">
        <div className="card kpi">
          <div className="label">Metas cumpridas</div>
          <div className="v">{b.goals.length ? <>{b.goalsDone} <small>de {b.goals.length}</small></> : '—'}</div>
          <div className="s">{b.goals.length ? <>{fmtMin(b.doneMin)} de {fmtMin(b.plannedMin)}<div style={{ marginTop: 6 }}><Bar pct={pct(b.doneMin, b.plannedMin) ?? 0} kind="ok" /></div></> : 'Nenhuma meta nesta semana'}</div>
        </div>
        <div className="card kpi">
          <div className="label">Revisões feitas</div>
          <div className="v">{reviewsPlanned(b) ? <>{b.reviewsDone} <small>de {reviewsPlanned(b)}</small></> : '—'}</div>
          <div className="s">{!reviewsPlanned(b) ? 'Nenhuma venceu na semana' : b.reviewsLeft ? `${plural(b.reviewsLeft, 'ficou', 'ficaram')} para depois` : 'Todas em dia'}</div>
        </div>
        <div className="card kpi">
          <div className="label">Tempo de estudo</div>
          <div className="v">{fmtMin(b.minutes)}</div>
          <div className="s">{plural(b.days, 'dia', 'dias')} com estudo{b.closed && diff != null && ` · ${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)}% em relação à semana anterior`}</div>
        </div>
        <div className="card kpi">
          <div className="label">Questões</div>
          <div className="v">{b.qTotal}</div>
          <div className="s">{b.qTotal ? `${pct(b.qRight, b.qTotal)}% de acerto` : 'Nenhuma registrada'}{prev.qTotal > 0 && ` · ${pct(prev.qRight, prev.qTotal)}% na semana anterior`}</div>
        </div>
      </div>

      {recent && (
        <div className="card">
          <span className="label">Ajuste sugerido</span>
          {tips.map((x) => <TipRow key={x.kind} tip={x} next={ahead.next} />)}
          {!tips.length && <div className="mt">Nenhum ajuste por agora. Mantenha o ritmo.</div>}
          <div className="small muted bal-ahead">
            {ahead.next ? 'Próxima semana' : 'Até domingo'}: {ahead.goalsN ? `${plural(ahead.goalsN, 'meta', 'metas')} (${fmtMin(ahead.goalsMin)})` : 'nenhuma meta marcada'}, com {fmtMin(ahead.freeMin)} livres depois das revisões{data.settings.routine?.mockDay === null ? '' : ' e do simulado'}.
          </div>
        </div>
      )}

      <div className="grid g-main">
        <div className="stack">
          <div className="card">
            <span className="label">O que ficou para trás{behind.length > 0 && ` · ${behind.length}`}</span>
            <div className="mt">
              {behind.map(({ goal: g, outcome }) => {
                const o = OUTCOME[outcome as Exclude<GoalOutcome, 'feita'>](g)
                return (
                  <div key={g.id} className="row wrap bal-late">
                    <span className="dot" style={{ background: g.subjectId ? data.subjects[g.subjectId]?.color : 'var(--muted)' }} />
                    <div className="grow">
                      <div className="small"><b>{goalLabel(data, g)}</b></div>
                      <div className="xs muted">Era de {fmtDate(g.lateFrom && g.lateFrom >= b.start ? g.lateFrom : g.date, true)} · {fmtMin(g.minutes)}</div>
                    </div>
                    <span className={'tag ' + o.c}>{o.l}</span>
                  </div>
                )
              })}
              {!behind.length && <div className="small muted">{b.goals.length ? 'Nenhuma meta ficou para trás.' : 'Não havia metas marcadas nesta semana.'}</div>}
            </div>
            {open.length > 0 && (
              <>
                <div className="label mt">Ainda dá tempo</div>
                {open.map(({ goal }) => <GoalItem key={goal.id} g={goal} />)}
              </>
            )}
            {b.goals.length > 0 && <div className="xs muted mt">Meta que você mudou de dia antes de atrasar conta na semana nova.</div>}
          </div>
          <div className="card">
            <span className="label">Por disciplina</span>
            {subjects.length ? (
              <table className="t bal-subj mt">
                <thead><tr><th>Disciplina</th><th>Metas</th><th>Tempo</th><th>Acerto</th></tr></thead>
                <tbody>
                  {subjects.map((x) => (
                    <tr key={x.s.id}><td>{x.s.name}</td><td>{x.n ? `${x.done}/${x.n}` : '—'}</td><td>{fmtMin(x.t.minutes)}</td><td><PctTag pct={x.t.pct} /></td></tr>
                  ))}
                </tbody>
              </table>
            ) : <div className="small muted mt">Nada registrado nesta semana.</div>}
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <span className="label">Também na semana</span>
            <div className="mt">
              {b.mock && <div className="row small bal-line"><span className="grow">Simulado</span>{b.mock.done ? <b>{b.mock.total ? `${b.mock.right} de ${b.mock.total}` : 'Feito'}</b> : <span className="muted">{b.end >= t ? 'A fazer' : 'Não registrado'}</span>}</div>}
              {b.bulletins && <div className="row small bal-line"><span className="grow">Informativos lidos</span><b>{b.bulletins.done} de {b.bulletins.target}</b></div>}
              <div className="row wrap small bal-line"><span className="grow"><LastBackup /></span><BackupButton /></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Resumo curto no Início, só aos domingos. */
export function SundayBalance() {
  const { data, input } = useBalanceInput()
  const go = useUI((s) => s.go)
  const setTab = useUI((s) => s.setStatsTab)
  const t = today()
  const b = useMemo(() => weekBalance(data, input, startOfWeek(t), t), [data, input, t])
  // as atrasadas já têm o botão Replanejar no bloco Hoje, logo abaixo
  const tips = useMemo(() => weekTips(data, input, b, t), [data, input, b, t])
  const tip = tips.find((x) => x.kind !== 'atrasadas')
  const saved = !!data.settings.lastBackup && data.settings.lastBackup >= b.start
  return (
    <div className="card">
      <div className="card-h">
        <span className="label">Balanço da semana</span>
        <button className="btn sm primary" onClick={() => { setTab('balanco'); go('estatisticas') }}>Ver balanço <Icon name="right" size={14} /></button>
      </div>
      <div className="bal-sum">
        {b.goals.length > 0 && <span><b>{b.goalsDone} de {b.goals.length}</b> metas</span>}
        {reviewsPlanned(b) > 0 && <span><b>{b.reviewsDone} de {reviewsPlanned(b)}</b> revisões</span>}
        <span><b>{fmtMin(b.minutes)}</b> de estudo</span>
        {b.qTotal > 0 && <span><b>{pct(b.qRight, b.qTotal)}%</b> em {b.qTotal} questões</span>}
      </div>
      {tip ? <TipRow tip={tip} next={isSunday(t)} /> : !tips.length && <div className="small muted mt">Nenhum ajuste por agora. Mantenha o ritmo.</div>}
      {!saved && <div className="row wrap small bal-ahead"><span className="grow muted"><LastBackup /></span><BackupButton /></div>}
    </div>
  )
}
