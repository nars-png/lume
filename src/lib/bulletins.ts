// Informativos comentados do STF e do STJ (site Dizer o Direito): meta semanal de leitura.
// Arquivo puro (sem React nem store): também é usado pelo robô das notificações, por meio de notify.ts.
//
// A leitura vai sempre da edição mais nova para a mais antiga. O app não consulta o site: a edição mais
// recente fica em settings.bulletins.latest, e ela avisa no app quando sai uma nova.
import type { Bulletin, BulletinGoal, BulletinPace, Court, Data, ID, Settings, StudyLog } from '../types'
import { addDays, startOfWeek } from './date'

export const COURTS: Court[] = ['stf', 'stj']
export const COURT_LABEL: Record<Court, string> = { stf: 'STF', stj: 'STJ' }

/** primeira edição de cada ano (conferido no STF, no STJ e no Dizer o Direito em 22/12/2026) */
export const YEAR_START: Record<number, Record<Court, number>> = {
  2025: { stf: 1163, stj: 838 },
  2026: { stf: 1203, stj: 875 },
}
export const YEARS = Object.keys(YEAR_START).map(Number).sort()

/** edições novas por semana de cada tribunal: foram 40 do STF e 37 do STJ em 2025 */
const NEW_PER_WEEK = 0.75

export const DEFAULT_BULLETINS: BulletinGoal = {
  on: true,
  perWeek: { stf: 1, stj: 1 },
  extraFrom: '2027-03-01',
  extra: { stf: 1, stj: 1 },
  minutes: 45,
  reviewIntervals: [7, 30],
  reviewOn: false,
  fromYear: 2025,
  latest: { stf: 1238, stj: 911 },
}

export const bulletinGoalOf = (s: Settings): BulletinGoal => ({ ...DEFAULT_BULLETINS, ...(s.bulletins ?? {}) })

export interface BulletinRef {
  court: Court
  number: number
}
/** id fixo por edição: marcar a mesma edição em dois aparelhos não duplica */
export const bulletinId = (b: BulletinRef): ID => `${b.court}-${b.number}`
export const bulletinName = (b: BulletinRef) => `${COURT_LABEL[b.court]} ${b.number}`
export const parseBulletinId = (id: ID): BulletinRef => {
  const [court, n] = id.split('-')
  return { court: court as Court, number: Number(n) }
}
/** busca no site: o endereço de cada post muda com o mês, então não dá para montar o link direto */
export const bulletinUrl = (b: BulletinRef) => `https://www.dizerodireito.com.br/search?q=${encodeURIComponent(`informativo comentado ${b.number} ${COURT_LABEL[b.court]}`)}`

/** registro da leitura em si (os de revisão também têm bulletinId) */
export const isBulletinReading = (l: Pick<StudyLog, 'bulletinId' | 'reviewId'>) => !!l.bulletinId && !l.reviewId

const readList = (data: Data): Bulletin[] => Object.values(data.bulletins ?? {}).filter((b) => !b.deleted)

/** edições ainda não lidas, da mais nova para a mais antiga */
export function unread(data: Data, court: Court, fromYear = bulletinGoalOf(data.settings).fromYear): number[] {
  const read = new Set(readList(data).filter((b) => b.court === court).map((b) => b.number))
  const out: number[] = []
  for (let n = bulletinGoalOf(data.settings).latest[court]; n >= YEAR_START[fromYear][court]; n--) if (!read.has(n)) out.push(n)
  return out
}

/** quantas edições a semana pede (o extra vale a partir da semana que contém `extraFrom`) */
export function weekTarget(g: BulletinGoal, court: Court, weekStart: string): number {
  const p = g.past?.find((x) => weekStart < x.until) ?? g
  return p.perWeek[court] + (p.extraFrom && addDays(weekStart, 6) >= p.extraFrom ? p.extra[court] : 0)
}

/** muda a meta a partir desta semana; as semanas passadas continuam medidas pela meta que valia nelas */
export function changePace(g: BulletinGoal, pace: BulletinPace, t: string): BulletinGoal {
  const same = COURTS.every((c) => g.perWeek[c] === pace.perWeek[c] && g.extra[c] === pace.extra[c]) && g.extraFrom === pace.extraFrom
  if (same) return g
  const until = startOfWeek(t)
  const past = g.past ?? []
  const { perWeek, extraFrom, extra } = g
  return { ...g, ...pace, past: past.at(-1)?.until === until ? past : [...past, { until, perWeek, extraFrom, extra }] }
}

/** meta escolhida no botão: o número vale como está, sem o aumento automático em data marcada */
export const fixedPace = (g: BulletinGoal, perWeek: Record<Court, number>, t: string): BulletinGoal => ({ ...changePace(g, { perWeek, extraFrom: null, extra: g.extra }, t), on: true })

export interface BulletinWeek {
  /** lidas nesta semana */
  done: BulletinRef[]
  /** faltam para cumprir a meta, STF e STJ alternados */
  next: BulletinRef[]
  target: number
}

const readInWeek = (data: Data, court: Court, ws: string) =>
  readList(data)
    .filter((b) => b.court === court && b.readAt && b.readAt >= ws && b.readAt <= addDays(ws, 6))
    .sort((a, b) => b.number - a.number)

export function bulletinWeek(data: Data, t: string): BulletinWeek {
  const g = bulletinGoalOf(data.settings)
  const ws = startOfWeek(t)
  const done = COURTS.flatMap((c) => readInWeek(data, c, ws).map(({ court, number }) => ({ court, number })))
  const queues = COURTS.map((court) => unread(data, court).slice(0, Math.max(0, weekTarget(g, court, ws) - readInWeek(data, court, ws).length)).map((number) => ({ court, number })))
  const next: BulletinRef[] = []
  for (let i = 0; queues.some((q) => i < q.length); i++) for (const q of queues) if (q[i]) next.push(q[i])
  return { done, next, target: done.length + next.length }
}

/** semanas seguidas com a meta cumprida; a atual só entra quando estiver cumprida */
export function bulletinStreak(data: Data, t: string): number {
  const g = bulletinGoalOf(data.settings)
  const met = (ws: string) => {
    const targets = COURTS.map((c) => weekTarget(g, c, ws))
    return targets.some((n) => n > 0) && COURTS.every((c, i) => readInWeek(data, c, ws).length >= targets[i])
  }
  let ws = startOfWeek(t)
  let n = met(ws) ? 1 : 0
  for (ws = addDays(ws, -7); met(ws); ws = addDays(ws, -7)) n++
  return n
}

/** dia estimado para zerar as edições desde `fromYear`, contando as novas que vão saindo; null = nesse ritmo não acaba em 5 anos */
export function bulletinForecast(data: Data, t: string, fromYear: number): string | null {
  const g = bulletinGoalOf(data.settings)
  let last = t
  for (const court of COURTS) {
    let left = unread(data, court, fromYear).length
    let ws = startOfWeek(t)
    if (!left) continue
    left -= Math.max(0, weekTarget(g, court, ws) - readInWeek(data, court, ws).length)
    for (let i = 0; left > 0; i++) {
      if (i >= 260) return null
      ws = addDays(ws, 7)
      left += NEW_PER_WEEK - weekTarget(g, court, ws)
    }
    const end = addDays(ws, 6)
    if (end > last) last = end
  }
  return last
}
