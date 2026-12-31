// Boletim: ela contra ela mesma, por mês, trimestre ou semestre.
// Arquivo puro (sem React nem store).
//
// Comparação justa: um período em curso só é comparado com o mesmo trecho dos anteriores (os primeiros N dias),
// tempo e questões entram como média por dia, e porcentagem só vira "subiu" ou "caiu" quando a diferença
// é maior do que o acaso explicaria para aquela quantidade de questões.
import type { ID, Review, StudyLog } from '../types'
import { addDays, diffDays, MONTHS, parseISO, toISO } from './date'
import { isStudyDay } from './goals'

export type PeriodKind = 'mes' | 'trimestre' | 'semestre'
const SPAN: Record<PeriodKind, number> = { mes: 1, trimestre: 3, semestre: 6 }

export interface Period {
  kind: PeriodKind
  start: string
  end: string
}

/** o período que contém o dia `d`; `shift` = -1 para o anterior, 1 para o seguinte */
export function periodOf(kind: PeriodKind, d: string, shift = 0): Period {
  const n = SPAN[kind]
  const x = parseISO(d)
  const m = Math.floor(x.getMonth() / n) * n + shift * n
  return { kind, start: toISO(new Date(x.getFullYear(), m, 1)), end: toISO(new Date(x.getFullYear(), m + n, 0)) }
}

export function periodLabel(p: Period): string {
  const d = parseISO(p.start)
  const y = d.getFullYear()
  if (p.kind === 'mes') return `${MONTHS[d.getMonth()]} de ${y}`
  return `${d.getMonth() / SPAN[p.kind] + 1}º ${p.kind} de ${y}`
}

export interface ReportInput {
  logs: StudyLog[]
  reviews: Review[]
  restDays: number[]
}

/** porcentagem com a base dela */
export interface Rate {
  hit: number
  of: number
}
export const rate = (r: Rate) => (r.of ? (100 * r.hit) / r.of : null)

export interface Measures {
  from: string
  to: string
  /** dias que contam: sem os anteriores ao primeiro registro e sem as folgas em que ela não estudou */
  days: number
  constancy: Rate
  minutes: number
  questions: number
  score: Rate
  onTime: Rate
}

/** dias com dados abaixo disso não servem de comparação */
export const MIN_DAYS = 7
/** questões (ou revisões) mínimas de cada lado para comparar porcentagens */
export const MIN_QUESTIONS = 30
export const MIN_SUBJECT_QUESTIONS = 20
const MIN_REVIEWS = 10
/** revisão feita até tantos dias depois da data ainda está em dia: o Lume passa para amanhã a que não cabe hoje */
export const LATE_OK = 2

const studied = (l: StudyLog) => l.minutes > 0 || l.qTotal > 0

/** primeiro dia com registro: antes dele não há dado, e não dia sem estudo */
export const firstDay = (logs: StudyLog[]) => logs.reduce<string | null>((a, l) => (!l.deleted && studied(l) && (!a || l.date < a) ? l.date : a), null)

/** último dia que conta: hoje só entra depois do primeiro registro do dia */
export const lastDay = (logs: StudyLog[], t: string) => (logs.some((l) => !l.deleted && l.date === t && studied(l)) ? t : addDays(t, -1))

export function measure(input: ReportInput, from: string, to: string, t: string): Measures {
  const first = firstDay(input.logs)
  const a = first && first > from ? first : from
  const logs = input.logs.filter((l) => !l.deleted && l.date >= a && l.date <= to)
  const on = new Set(logs.filter(studied).map((l) => l.date))
  let days = 0
  if (first) for (let d = a; d <= to; d = addDays(d, 1)) if (on.has(d) || isStudyDay(d, input.restDays)) days++
  const onTime: Rate = { hit: 0, of: 0 }
  for (const r of input.reviews) {
    if (r.deleted || r.status === 'ignorada' || r.dueDate < a || r.dueDate > to) continue
    const limit = addDays(r.dueDate, LATE_OK)
    const ok = r.status === 'feita' && (r.doneAt ?? r.dueDate) <= limit
    // a que ainda está no prazo não conta contra nem a favor
    if (!ok && limit >= t) continue
    onTime.of++
    if (ok) onTime.hit++
  }
  const sum = (k: 'minutes' | 'qRight' | 'qTotal') => logs.reduce((s, l) => s + l[k], 0)
  return { from: a, to, days, constancy: { hit: on.size, of: days }, minutes: sum('minutes'), questions: sum('qTotal'), score: { hit: sum('qRight'), of: sum('qTotal') }, onTime }
}

export type Verdict = 'subiu' | 'caiu' | 'igual' | 'pouco'

/** porcentagens: exige base mínima e diferença além do acaso (teste de duas proporções, 90%) */
export function compareRates(a: Rate, b: Rate, min: number): Verdict {
  if (a.of < min || b.of < min) return 'pouco'
  const p = (a.hit + b.hit) / (a.of + b.of)
  const se = Math.sqrt(p * (1 - p) * (1 / a.of + 1 / b.of))
  const diff = a.hit / a.of - b.hit / b.of
  if (!se || Math.abs(diff) / se < 1.645) return 'igual'
  return diff > 0 ? 'subiu' : 'caiu'
}

/** médias por dia: menos de 10% de diferença é a mesma coisa */
export function compareAverages(a: number, b: number): Verdict {
  if (!a && !b) return 'igual'
  if (Math.abs(a - b) < 0.1 * Math.max(a, b)) return 'igual'
  return a > b ? 'subiu' : 'caiu'
}

export type MetricId = 'constancia' | 'tempo' | 'questoes' | 'acerto' | 'revisoes'

export interface Metric {
  id: MetricId
  /** porcentagem, minutos por dia ou questões por dia; null = sem dado */
  now: number | null
  before: number | null
  verdict: Verdict
  /** o melhor dos períodos anteriores, quando há pelo menos dois para escolher */
  best: { value: number; period: Period } | null
  /** passou de todos os anteriores, e não por acaso */
  record: boolean
}

export interface SubjectLine {
  subjectId: ID
  minutes: number
  now: Rate
  before: Rate
  verdict: Verdict
}

export interface Report {
  period: Period
  closed: boolean
  now: Measures
  /** o mesmo trecho do período anterior; null = não há dados suficientes nele */
  before: Measures | null
  metrics: Metric[]
  subjects: SubjectLine[]
  /** períodos anteriores com dados, do mais recente para o mais antigo, no mesmo trecho */
  past: { period: Period; m: Measures }[]
}

const perDay = (n: number, m: Measures) => (m.days ? n / m.days : null)

const METRICS: { id: MetricId; value: (m: Measures) => number | null; compare: (a: Measures, b: Measures) => Verdict }[] = [
  // a constância não é uma amostra: menos de 5 pontos é a mesma coisa
  { id: 'constancia', value: (m) => rate(m.constancy), compare: (a, b) => { const d = (rate(a.constancy) ?? 0) - (rate(b.constancy) ?? 0); return Math.abs(d) < 5 ? 'igual' : d > 0 ? 'subiu' : 'caiu' } },
  { id: 'tempo', value: (m) => perDay(m.minutes, m), compare: (a, b) => compareAverages(perDay(a.minutes, a) ?? 0, perDay(b.minutes, b) ?? 0) },
  { id: 'questoes', value: (m) => perDay(m.questions, m), compare: (a, b) => compareAverages(perDay(a.questions, a) ?? 0, perDay(b.questions, b) ?? 0) },
  { id: 'acerto', value: (m) => rate(m.score), compare: (a, b) => compareRates(a.score, b.score, MIN_QUESTIONS) },
  { id: 'revisoes', value: (m) => rate(m.onTime), compare: (a, b) => compareRates(a.onTime, b.onTime, MIN_REVIEWS) },
]

export function buildReport(input: ReportInput, period: Period, t: string): Report {
  const last = lastDay(input.logs, t)
  const closed = period.end < t
  const to = closed ? period.end : last < period.start ? period.start : last
  const n = diffDays(to, period.start)
  const now = measure(input, period.start, to, t)
  const first = firstDay(input.logs)

  /** os primeiros n+1 dias do período, ou a partir do primeiro registro dela, se ele caiu ali;
   * um período inteiro é comparado inteiro, mesmo tendo mais ou menos dias */
  const stretch = (p: Period) => {
    const until = addDays(first && first > p.start ? first : p.start, n)
    return measure(input, p.start, closed || until > p.end ? p.end : until, t)
  }
  const past: Report['past'] = []
  for (let p = periodOf(period.kind, period.start, -1); first && p.end >= first; p = periodOf(period.kind, p.start, -1)) {
    const m = stretch(p)
    if (m.days >= MIN_DAYS) past.push({ period: p, m })
  }
  const prev = past[0]?.period.end === addDays(period.start, -1) ? past[0].m : null
  const enough = now.days >= MIN_DAYS

  const metrics = METRICS.map(({ id, value, compare }): Metric => {
    const vs = (m: Measures): Verdict => (enough ? compare(now, m) : 'pouco')
    const rated = past.filter((x) => value(x.m) != null && (id !== 'acerto' || x.m.score.of >= MIN_QUESTIONS) && (id !== 'revisoes' || x.m.onTime.of >= MIN_REVIEWS))
    const best = rated.reduce<Metric['best']>((b, x) => (!b || value(x.m)! > b.value ? { value: value(x.m)!, period: x.period } : b), null)
    return { id, now: value(now), before: prev && value(prev), verdict: prev ? vs(prev) : 'pouco', best: rated.length > 1 ? best : null, record: rated.length > 0 && rated.every((x) => vs(x.m) === 'subiu') }
  })

  const lines = new Map<ID, SubjectLine>()
  const add = (m: Measures | null, k: 'now' | 'before') => {
    if (!m) return
    for (const l of input.logs) {
      if (l.deleted || l.date < m.from || l.date > m.to) continue
      const s = lines.get(l.subjectId) ?? { subjectId: l.subjectId, minutes: 0, now: { hit: 0, of: 0 }, before: { hit: 0, of: 0 }, verdict: 'pouco' as Verdict }
      if (k === 'now') s.minutes += l.minutes
      s[k] = { hit: s[k].hit + l.qRight, of: s[k].of + l.qTotal }
      lines.set(l.subjectId, s)
    }
  }
  add(now, 'now')
  add(prev, 'before')
  const subjects = [...lines.values()]
    .filter((s) => s.minutes || s.now.of)
    .map((s) => ({ ...s, verdict: compareRates(s.now, s.before, MIN_SUBJECT_QUESTIONS) }))
    .sort((a, b) => b.minutes - a.minutes || b.now.of - a.now.of)
  return { period, closed, now, before: prev, metrics, subjects, past }
}

/** período que o boletim abre: o atual, ou o anterior enquanto o atual tem menos de uma semana */
export function openingPeriod(kind: PeriodKind, logs: StudyLog[], t: string): Period {
  const cur = periodOf(kind, t)
  const first = firstDay(logs)
  return diffDays(t, cur.start) < MIN_DAYS && first && first < cur.start ? periodOf(kind, t, -1) : cur
}
