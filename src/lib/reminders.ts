// Lembretes do calendário (com data, hora opcional e aviso).
// Arquivo puro, sem React nem store: usado pelo app e pelo robô das notificações (scripts/notificacoes.ts).
import type { CalEvent, Data } from '../types'
import type { Message } from './notify'

const alive = <T extends { deleted?: boolean }>(rec: Record<string, T> | undefined): T[] => Object.values(rec ?? {}).filter((x) => !x.deleted)

/** "YYYY-MM-DD HH:MM" para comparar como texto; sem hora fica no fim do dia */
export const whenKey = (e: Pick<CalEvent, 'date' | 'time'>) => `${e.date} ${e.time || '99:99'}`

export const byWhen = (a: Pick<CalEvent, 'date' | 'time'>, b: Pick<CalEvent, 'date' | 'time'>) => (whenKey(a) < whenKey(b) ? -1 : whenKey(a) > whenKey(b) ? 1 : 0)

/** minutos desde 00:00 de uma hora "HH:MM" */
export const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

const MS_DAY = 86400000
/** diferença em minutos entre dois instantes de relógio local (data + HH:MM) */
export function diffMinutes(aDate: string, aTime: string, bDate: string, bTime: string): number {
  const days = Math.round((Date.UTC(+aDate.slice(0, 4), +aDate.slice(5, 7) - 1, +aDate.slice(8, 10)) - Date.UTC(+bDate.slice(0, 4), +bDate.slice(5, 7) - 1, +bDate.slice(8, 10))) / MS_DAY)
  return days * 1440 + minutesOf(aTime) - minutesOf(bTime)
}

/** Lembretes com aviso cuja hora já chegou, há no máximo `windowMin` minutos, e ainda não avisados. */
export function dueReminders(data: Pick<Data, 'events'>, date: string, time: string, windowMin = 90, fired: Set<string> = new Set()): CalEvent[] {
  return alive(data.events)
    .filter((e) => e.notify && e.time && !e.done && !e.notifiedAt && !fired.has(e.id))
    .filter((e) => {
      const late = diffMinutes(date, time, e.date, e.time!)
      return late >= 0 && late <= windowMin
    })
    .sort(byWhen)
}

/** Próximos lembretes e provas a partir de hoje (e lembretes ainda não feitos dos últimos `pastDays` dias). */
export function upcomingReminders(events: CalEvent[], t: string, days = 14, pastDays = 7): CalEvent[] {
  const end = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) + days * MS_DAY).toISOString().slice(0, 10)
  const start = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) - pastDays * MS_DAY).toISOString().slice(0, 10)
  return events
    .filter((e) => !e.deleted && e.date <= end && (e.date >= t || (e.kind === 'lembrete' && !e.done && e.date >= start)))
    .sort(byWhen)
}

export function reminderMessage(e: CalEvent): Message {
  return {
    title: `${e.kind === 'prova' ? 'Prova' : 'Lembrete'}${e.time ? ` · ${e.time}` : ''}`,
    body: [e.title, e.note].filter(Boolean).join('\n'),
    tag: 'lume-lembrete-' + e.id,
  }
}
