export const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function today(): string {
  return toISO(new Date())
}
export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(s: string, n: number): string {
  const d = parseISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000)
}
export function startOfWeek(s: string): string {
  const d = parseISO(s)
  const dow = (d.getDay() + 6) % 7 // segunda = 0
  return addDays(s, -dow)
}
export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function fmtDate(s: string, withYear = false): string {
  const d = parseISO(s)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}${withYear ? '/' + d.getFullYear() : ''}`
}
/** Texto digitado em dia/mês/ano para AAAA-MM-DD; '' se incompleto ou se o dia não existe. `short` aceita ano com 2 dígitos. */
export function parseBR(s: string, short = false): string {
  const m = s.trim().match(short ? /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/ : /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!m) return ''
  const [d, mo, y] = [+m[1], +m[2], m[3].length === 2 ? 2000 + +m[3] : +m[3]]
  if (y < 1900) return ''
  const iso = `${y}-${pad(mo)}-${pad(d)}`
  return toISO(new Date(y, mo - 1, d)) === iso ? iso : ''
}
/** Põe as barras enquanto a pessoa digita (21032027 vira 21/03/2027). Ao apagar ou editar no meio, não mexe no texto. */
export function maskDate(raw: string, prev = ''): string {
  const iso = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/) // data colada
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  const s = raw.replace(/[-. ]/g, '/').replace(/[^\d/]/g, '').replace(/\/{2,}/g, '/')
  if (s.length <= prev.length && prev.includes('/')) return s.slice(0, 10)
  const parts = s.split('/')
  if (parts.length > 3) return s.slice(0, 10)
  let out = ''
  parts.forEach((p, i) => {
    const closed = i < parts.length - 1
    let rest = closed && p.length === 1 ? '0' + p : p
    while (rest && out.split('/').length < 3) {
      out += rest.slice(0, 2)
      const full = rest.length >= 2
      rest = rest.slice(2)
      if (full) out += '/'
    }
    out += rest
  })
  return out.slice(0, 10)
}
/** Põe os dois-pontos enquanto a pessoa digita (1330 vira 13:30) e ignora o que passaria de 23:59. */
export function maskTime(raw: string, prev = ''): string {
  const s = raw.replace(/[h.]/gi, ':').replace(/[^\d:]/g, '')
  if (s.length <= prev.length && prev.includes(':')) return s.slice(0, 5)
  let [h, m = ''] = s.includes(':') ? s.split(':') : /^([01]\d|2[0-3])/.test(s) ? [s.slice(0, 2), s.slice(2)] : /^[3-9]/.test(s) ? [s[0], s.slice(1)] : [s.slice(0, 1), '']
  const closed = s.includes(':') || h.length === 2 || +h > 2
  if (!closed) return h
  if (h && +h > 23) h = h[0]
  m = m.slice(0, 2)
  if (+m[0] > 5) m = ''
  return `${h.padStart(2, '0')}:${m}`
}
/** Completa a hora digitada pela metade: 9 vira 09:00, 13:3 vira 13:30; '' se não for uma hora. */
export function completeTime(s: string): string {
  const m = s.match(/^(\d{1,2})(?::(\d{0,2}))?$/)
  if (!m || +m[1] > 23) return ''
  const min = (m[2] ?? '').padEnd(2, '0')
  return +min > 59 ? '' : `${m[1].padStart(2, '0')}:${min}`
}
/** Mesmo dia em outro mês; se não existir (31 em abril), o último dia do mês */
export function addMonths(s: string, n: number): string {
  const d = parseISO(s)
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0)
  last.setDate(Math.min(d.getDate(), last.getDate()))
  return toISO(last)
}
/** "maio de 2027" */
export const monthYear = (s: string) => `${MONTHS[parseISO(s).getMonth()]} de ${parseISO(s).getFullYear()}`
export function weekday(s: string): string {
  return WEEKDAYS[parseISO(s).getDay()]
}
export function fmtMin(min: number): string {
  min = Math.round(min)
  if (!min) return '0min'
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m}min`
  return m ? `${h}h${pad(m)}` : `${h}h`
}
export function fmtClock(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}
export function relDays(s: string): string {
  const d = diffDays(today(), s)
  if (d === 0) return 'hoje'
  if (d === 1) return 'ontem'
  if (d === -1) return 'amanhã'
  return d > 0 ? `há ${d} dias` : `em ${-d} dias`
}

const LONG_WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
/** "Sexta-feira" */
export function longWeekday(s: string): string {
  return LONG_WEEKDAYS[parseISO(s).getDay()]
}
