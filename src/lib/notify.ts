// Textos das notificações (resumo do dia e lembrete do que falta).
// Arquivo puro, sem React nem store: é usado pelo app e pelo robô do GitHub Actions
// que envia as notificações com o app fechado (scripts/notificacoes.ts).
import type { Data, Goal, Review } from '../types'
import { bulletinGoalOf, bulletinName } from './bulletins'
import { fmtMin } from './date'
import { overdueGoals } from './goals'
import { goalVisible } from './hold'
import { effectiveReviews } from './reviews'
import { pendingErrors, planDay, topicPriority } from './routine'

export interface Message {
  title: string
  body: string
  /** notificações com a mesma tag substituem a anterior em vez de empilhar */
  tag: string
}

const alive = <T extends { deleted?: boolean }>(rec: Record<string, T> | undefined): T[] => Object.values(rec ?? {}).filter((x) => !x.deleted)
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export interface DayAgenda {
  goals: Goal[]
  pendingGoals: Goal[]
  lateGoals: Goal[]
  reviews: Review[]
  /** caderno de erros, simulado e informativos do dia */
  special: string[]
  reminders: string[]
}

/** O que há para hoje, em todos os planos. `t` = data de hoje (YYYY-MM-DD) no fuso do aparelho. */
export function dayAgenda(data: Data, t: string): DayAgenda {
  const allGoals = alive(data.goals).filter((g) => goalVisible(data, g)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order))
  const goals = allGoals.filter((g) => g.date === t)
  const topicOk = (r: Review) => data.topics?.[r.topicId] && !data.topics[r.topicId].deleted
  const reviews = effectiveReviews(alive(data.reviews).filter(topicOk), t)
    .filter((r) => r.status === 'pendente' && r.dueDate <= t)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
  const reminders = alive(data.events)
    .filter((e) => e.date === t && !e.done)
    .sort((a, b) => (a.time ?? '99') < (b.time ?? '99') ? -1 : 1)
    .map((e) => `${e.time ? e.time + ' ' : ''}${e.kind === 'prova' ? `Prova: ${e.title}` : e.title}`)
  // só o que cabe no limite do dia, na mesma ordem do bloco Hoje
  const logs = alive(data.logs)
  const errorCount = pendingErrors(logs, t, topicPriority(data, null, t)).length
  const day = planDay(data, t, { goals, reviews, logs, plan: null, errorCount })
  const special = day.special.map((s) => `${s.kind === 'erros' ? 'Caderno de erros' : 'Simulado da semana'} (${fmtMin(s.minutes)})`)
  special.push(...day.bulletins.map((b) => `Ler o informativo ${bulletinName(b)} (${fmtMin(bulletinGoalOf(data.settings).minutes)})`))
  return { goals, pendingGoals: day.goals.map((g) => g.goal), lateGoals: overdueGoals(allGoals, t), reviews: day.reviews, special, reminders }
}

function goalLabel(data: Data, g: Goal): string {
  const subj = g.subjectId ? data.subjects?.[g.subjectId]?.name : undefined
  const topic = g.topicId ? data.topics?.[g.topicId]?.title : undefined
  const name = g.title || subj || 'Meta'
  return topic && !name.includes(topic) ? `${name} (${topic})` : name
}

function reviewLabel(data: Data, r: Review): string {
  return data.topics?.[r.topicId]?.title ?? data.subjects?.[r.subjectId]?.name ?? 'Revisão'
}

function list(items: string[], max: number): string {
  const shown = items.slice(0, max).map((x) => `• ${x}`)
  if (items.length > max) shown.push(`• e mais ${items.length - max}`)
  return shown.join('\n')
}

/** Resumo da manhã. Devolve null quando não há nada para hoje. */
export function morningMessage(data: Data, t: string): Message | null {
  const a = dayAgenda(data, t)
  if (!a.pendingGoals.length && !a.reviews.length && !a.special.length && !a.reminders.length && !a.lateGoals.length) return null
  const parts: string[] = []
  const head: string[] = []
  if (a.pendingGoals.length) head.push(`${plural(a.pendingGoals.length, 'meta', 'metas')} (${fmtMin(a.pendingGoals.reduce((s, g) => s + g.minutes, 0))})`)
  if (a.reviews.length) head.push(plural(a.reviews.length, 'revisão', 'revisões'))
  if (a.reminders.length) parts.push(...a.reminders.map((r) => `📌 ${r}`))
  if (a.special.length) parts.push(list(a.special, 4))
  if (a.pendingGoals.length) parts.push(list(a.pendingGoals.map((g) => goalLabel(data, g)), 4))
  if (a.reviews.length) parts.push(`Revisar: ${a.reviews.slice(0, 3).map((r) => reviewLabel(data, r)).join(', ')}${a.reviews.length > 3 ? ` e mais ${a.reviews.length - 3}` : ''}`)
  if (a.lateGoals.length) parts.push(`${plural(a.lateGoals.length, 'meta atrasada', 'metas atrasadas')} de dias anteriores`)
  return {
    title: head.length ? `Hoje: ${head.join(' · ')}` : 'Lume · seu dia',
    body: parts.join('\n'),
    tag: 'lume-dia',
  }
}

/** Lembrete do fim do dia. Só aparece se ainda faltar meta ou revisão de hoje. */
export function eveningMessage(data: Data, t: string): Message | null {
  const a = dayAgenda(data, t)
  if (!a.pendingGoals.length && !a.reviews.length) return null
  const falta: string[] = []
  if (a.pendingGoals.length) falta.push(plural(a.pendingGoals.length, 'meta', 'metas'))
  if (a.reviews.length) falta.push(plural(a.reviews.length, 'revisão', 'revisões'))
  const done = a.goals.filter((g) => g.done).length
  return {
    title: `Ainda falta${a.pendingGoals.length + a.reviews.length > 1 ? 'm' : ''} ${falta.join(' e ')} hoje`,
    body: [
      done ? `Você já cumpriu ${done} de ${a.goals.length} metas.` : '',
      a.pendingGoals.length ? list(a.pendingGoals.map((g) => goalLabel(data, g)), 3) : `Revisar: ${a.reviews.slice(0, 3).map((r) => reviewLabel(data, r)).join(', ')}`,
    ]
      .filter(Boolean)
      .join('\n'),
    tag: 'lume-falta',
  }
}

/** Data de hoje (YYYY-MM-DD), hora e "HH:MM" atuais num fuso horário. */
export function localNow(tz: string, at = new Date()): { date: string; hour: number; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at)
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? ''
  const hour = parseInt(get('hour'), 10) % 24
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour, time: `${String(hour).padStart(2, '0')}:${get('minute')}` }
}

/** Qual mensagem (se alguma) um aparelho deve receber nesta hora. */
export function messageFor(data: Data, dev: { tz: string; morningHour: number | null; eveningHour: number | null }, at = new Date()): Message | null {
  const { date, hour } = localNow(dev.tz || 'America/Sao_Paulo', at)
  if (dev.morningHour === hour) return morningMessage(data, date)
  if (dev.eveningHour === hour) return eveningMessage(data, date)
  return null
}
