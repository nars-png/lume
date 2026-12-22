// Pausar, parar, retomar e encerrar o planejamento de um plano.
// Arquivo puro (sem React nem store): também é usado pelo robô das notificações.
import type { Cycle, Data, Goal, ID, Plan, PlanHold } from '../types'
import { fmtDate, today } from './date'
import { addStudyDays, byDateOrder, isPending, isStudyDay, nextStudyDay, studyDayFrom, type Changes } from './goals'

/** A pausa ou parada em vigor em `t`. Com data de volta, ela acaba sozinha quando o dia chega. */
export function holdOf(plan: Plan | null | undefined, t: string): PlanHold | null {
  const h = plan?.hold
  return h && (!h.until || h.until > t) ? h : null
}

/** Metas pendentes somem do calendário, dos atrasos e das notificações quando o plano está parado sem data
 * de volta, encerrado ou apagado. As cumpridas continuam aparecendo, porque são histórico.
 * Com data de volta não é preciso esconder: as metas já foram levadas para a data. */
export function goalVisible(data: Pick<Data, 'plans'>, g: Goal): boolean {
  if (g.deleted) return false
  const plan = g.planId ? data.plans?.[g.planId] : undefined
  if (g.done || !plan) return true
  return !plan.deleted && !plan.archived && !(plan.hold && !plan.hold.until)
}

/** Leva as metas para começarem em `start`, mantendo a ordem e a distância entre elas em dias de estudo. */
export function shiftTo(goals: Goal[], start: string, restDays: number[]): Changes {
  const out: Changes = {}
  const sorted = [...goals].sort(byDateOrder)
  if (!sorted.length) return out
  let from = studyDayFrom(sorted[0].date, restDays)
  let to = addStudyDays(start, 0, restDays)
  let order = 0
  for (const g of sorted) {
    const d = isStudyDay(g.date, restDays) ? g.date : studyDayFrom(g.date, restDays)
    while (from < d) {
      from = nextStudyDay(from, restDays)
      to = nextStudyDay(to, restDays)
      order = 0
    }
    if (g.date !== to || g.order !== order) out[g.id] = { date: to, order }
    order++
  }
  return out
}

export interface ResumeOptions {
  /** dia da volta; hoje = volta agora */
  date: string
  /** continuar = de onde parou; recomecar = nova volta do ciclo */
  mode: 'continuar' | 'recomecar'
  /** só com recomecar: metas cumpridas voltam a ficar pendentes e o ciclo volta à volta 1 */
  zero?: boolean
}

export interface ResumePreview {
  changes: Changes
  /** metas cumpridas que voltam a ficar pendentes */
  reopen: ID[]
  /** quantas metas ficam no cronograma */
  count: number
  last: string | null
}

export function resumePreview(data: Data, planId: ID, o: ResumeOptions): ResumePreview {
  const mine = Object.values(data.goals).filter((g) => !g.deleted && g.planId === planId)
  const zero = o.mode === 'recomecar' && !!o.zero
  const moving = zero ? mine : mine.filter(isPending)
  const changes = shiftTo(moving, o.date, data.settings.restDays ?? [])
  const last = moving.reduce<string | null>((mx, g) => {
    const d = changes[g.id]?.date ?? g.date
    return !mx || d > mx ? d : mx
  }, null)
  return { changes, reopen: zero ? mine.filter((g) => g.done).map((g) => g.id) : [], count: moving.length, last }
}

/** Ciclo depois de recomeçar: volta nova a partir do dia escolhido. */
export function restartCycle(c: Cycle, date: string, t: string, now: number, zero?: boolean): Cycle {
  return { ...c, roundStart: date, roundStartTs: date === t ? now : 0, rounds: zero ? 0 : c.rounds }
}

export function holdLabel(h: PlanHold): string {
  const verb = h.kind === 'parada' ? 'Parado' : 'Pausado'
  if (!h.until) return `${verb} desde ${fmtDate(h.since)}`
  return `${verb} até ${fmtDate(h.until, h.until.slice(0, 4) !== today().slice(0, 4))}`
}

/** texto do botão que abre a retomada: com data marcada, o comum é mudar a data */
export function resumeLabel(h: PlanHold): string {
  return h.until ? 'Mudar data' : h.kind === 'parada' ? 'Recomeçar' : 'Continuar'
}
