// Termômetro: quanto ela faria hoje na objetiva de cada concurso, em faixa. Arquivo puro.
// A regra de cada prova (questões, pontos, mínimos) está em exams.ts; aqui fica só a conta.
import type { Data, ID, Plan, StudyLog, Topic } from '../types'
import { addDays } from './date'
import { ruleOf, type ExamGroup, type ExamRule } from './exams'
import { planSubjectOf, scopedLogs, scopeOf } from './stats'

/** só conta o desempenho recente: o termômetro é de hoje */
export const WINDOW = 90
/** com estes pontos a matéria tem dados suficientes: 20 questões do dia a dia ou 10 de simulado */
export const ENOUGH = 20
/** cada questão de simulado vale por duas: prova inteira, sem consulta e com matérias misturadas */
const MOCK_WEIGHT = 2
/** acerto que serve de alvo ao calcular onde dá para ganhar pontos; também é o teto do que não foi medido */
export const TARGET = 0.8
/** 80% central da curva normal */
const Z = 1.28
/** sem dados, a conta parte do chute */
const GUESS = { me5: 0.2, me4: 0.25, ce: 0.5, 'ce-': 0.5 }

const aliveTopics = (data: Data, ids: ID[]) => ids.map((id) => data.topics[id]).filter((t): t is Topic => !!t && !t.deleted)

/** matéria da prova (id da disciplina) de um tópico ou de um estudo; o subtópico segue o tópico-pai */
function areaOf(data: Data, rule: ExamRule, subjectId: ID, topicId: ID | null): ID | null {
  let cur = topicId
  for (let i = 0; cur && i < 20; i++) {
    if (rule.topics?.[cur]) return rule.topics[cur]
    cur = data.topics[cur]?.parentId ?? null
  }
  const into = rule.alias?.[subjectId]
  // sem tópico, uma questão de disciplina parcial pode ser de assunto que a prova não cobra
  return into ? (topicId ? into : null) : subjectId
}

function groupIndex(rule: ExamRule, area: ID): number {
  const i = rule.groups.findIndex((g) => g.subjects?.includes(area))
  return i >= 0 ? i : rule.groups.findIndex((g) => !g.subjects)
}

/** reparte `n` questões inteiras pelos pesos, com a soma exata (maiores restos) */
export function split(n: number, shares: number[]): number[] {
  const sum = shares.reduce((a, b) => a + b, 0)
  if (!sum) return shares.map(() => 0)
  const raw = shares.map((s) => (s * n) / sum)
  const out = raw.map((v) => Math.floor(v + 1e-9))
  const rest = n - out.reduce((a, b) => a + b, 0)
  raw.map((v, i) => ({ i, r: v - out[i] })).sort((a, b) => b.r - a.r || a.i - b.i).slice(0, rest).forEach(({ i }) => out[i]++)
  return out
}

export interface AreaReading {
  key: ID
  name: string
  group: number
  /** questões esperadas na prova */
  questions: number
  daily: { right: number; total: number }
  mock: { right: number; total: number }
  /** 0 a ENOUGH */
  points: number
  /** acerto ponderado; null = dados insuficientes para mostrar */
  score: number | null
  /** o que ganha, na unidade da prova, se chegar a 80%; null = sem dados suficientes */
  gain: number | null
  /** por onde começar: os mais cobrados ainda não concluídos */
  next: Topic[]
}

export interface GroupReading extends ExamGroup {
  /** valor do grupo inteiro */
  max: number
  low: number
  high: number
}

export interface Reading {
  plan: Plan
  rule: ExamRule
  /** nota máxima */
  max: number
  low: number
  high: number
  mid: number
  groups: GroupReading[]
  areas: AreaReading[]
  /** quanto da prova já está medido, 0 a 1 */
  coverage: number
  /** questões que entraram na conta */
  answered: number
  /** vazio = nenhuma questão; cedo = menos da metade da prova medida; medio = prova sem corte conhecido */
  status: 'vazio' | 'cedo' | 'medio' | 'acima' | 'linha' | 'abaixo'
}

/** acertos só das questões novas: refazer um erro não mede o que ela faria numa prova */
function fresh(l: StudyLog) {
  const total = Math.max(0, l.qTotal - (l.redo?.total ?? 0))
  return { total, right: Math.min(total, Math.max(0, l.qRight - (l.redo?.right ?? 0))) }
}

const failsMin = (g: ExamGroup, v: number) => g.min != null && (g.strict ? v <= g.min : v < g.min)

export function readThermometer(data: Data, planId: ID, t: string): Reading | null {
  const plan = data.plans[planId]
  if (!plan || plan.deleted) return null
  const rule = ruleOf(plan)
  const scope = scopeOf(data, planId)
  const guessRate = GUESS[rule.kind]
  const start = (guessRate + TARGET) / 2
  const neg = rule.kind === 'ce-'

  // matérias da prova: as do plano, juntando as que o edital cobra dentro de outra
  const map = new Map<ID, { rel: number; topics: Topic[]; daily: AreaReading['daily']; mock: AreaReading['mock'] }>()
  const area = (id: ID) => {
    if (!map.has(id)) map.set(id, { rel: 0, topics: [], daily: { right: 0, total: 0 }, mock: { right: 0, total: 0 } })
    return map.get(id)!
  }
  for (const ps of plan.subjects)
    for (const x of aliveTopics(data, ps.topicIds)) {
      const id = areaOf(data, rule, ps.subjectId, x.id)
      if (!id || groupIndex(rule, id) < 0) continue
      const v = plan.relevance?.[x.id] ?? 0
      const a = area(id)
      a.rel += v
      if (v > 0 && !x.done) a.topics.push(x)
    }
  const from = addDays(t, -WINDOW)
  for (const l of scopedLogs(data, scope)) {
    if (l.date <= from || l.date > t || l.bulletinId || !l.qTotal) continue
    const id = areaOf(data, rule, planSubjectOf(data, scope, l), l.topicId)
    const a = id ? map.get(id) : undefined
    if (!a) continue
    // simulado de outro concurso conta como questão comum
    const box = l.routine === 'simulado' && l.mockPlan === planId ? a.mock : a.daily
    const f = fresh(l)
    box.right += f.right
    box.total += f.total
  }
  if (!map.size) return null

  // um grupo sem nenhuma matéria no plano não pode ser estimado, mas continua valendo na prova
  const byGroup = rule.groups.map((_, g) => [...map].filter(([id]) => groupIndex(rule, id) === g))
  const rows = byGroup.flatMap((list, g) => {
    const rel = list.reduce((s, [, a]) => s + a.rel, 0)
    const src = list.length ? list : [['', { rel: 1, topics: [], daily: { right: 0, total: 0 }, mock: { right: 0, total: 0 } }] as (typeof list)[number]]
    return src.map(([id, a]) => {
      const raw = a.daily.total + MOCK_WEIGHT * a.mock.total
      const rate = raw ? (a.daily.right + MOCK_WEIGHT * a.mock.right) / raw : 0
      const miss = Math.max(0, 1 - raw / ENOUGH) // parte que ainda falta medir
      const used = (1 - miss) * rate + miss * start
      // o tamanho da amostra é o de questões de verdade; o peso do simulado só muda a média
      const eff = raw ? raw ** 2 / (a.daily.total + MOCK_WEIGHT ** 2 * a.mock.total) : 0
      const even = 1 / src.length
      const est = rel ? a.rel / rel : even
      return { id, a, g, raw, rate, miss, used, variance: (used * (1 - used)) / Math.max(eff, ENOUGH / MOCK_WEIGHT), est, even, share: rule.blend ? (est + even) / 2 : est }
    })
  })
  type Row = (typeof rows)[number]
  const ptsOf = (r: Row) => rule.pts[r.g] * (neg ? 2 : 1) // um acerto a mais também é um erro a menos

  /** centro e margem de uma parte da prova, para uma divisão das questões */
  const guess = (part: Row[], w: (r: Row) => number) => {
    let mid = 0, sampling = 0, exam = 0, blind = 0
    for (const r of part) {
      const q = rule.groups[r.g].q * w(r)
      const p = ptsOf(r)
      mid += q * (p * r.used - (neg ? rule.pts[r.g] : 0))
      sampling += (q * p) ** 2 * r.variance
      if (rule.unit !== 'percent') exam += q * p * p * r.used * (1 - r.used) // sorte e azar do dia da prova
      blind += (q * p * r.miss * (TARGET - guessRate)) / 2 // o que não foi medido soma direto, sem compensar
    }
    return { mid, half: Z * Math.sqrt(sampling + exam) + blind }
  }
  const band = (part: Row[], floor: number, max: number) => {
    const all = [guess(part, (r) => r.est), ...(rule.blend ? [guess(part, (r) => r.even)] : [])]
    const clip = (v: number) => Math.min(max, Math.max(floor, Math.round(v)))
    return { low: clip(Math.min(...all.map((g) => g.mid - g.half))), high: clip(Math.max(...all.map((g) => g.mid + g.half))) }
  }
  const maxOf = (g: number) => rule.groups[g].q * rule.pts[g]
  const max = rule.groups.reduce((s, _, g) => s + maxOf(g), 0)
  const groups = rule.groups.map((g, i) => ({ ...g, max: maxOf(i), ...band(rows.filter((r) => r.g === i), neg ? -maxOf(i) : 0, maxOf(i)) }))
  const total = band(rows, 0, max)
  const weight = (r: Row) => (maxOf(r.g) / max) * r.share
  const coverage = rows.reduce((s, r) => s + weight(r) * (1 - r.miss), 0)
  const answered = rows.reduce((s, r) => s + r.a.daily.total + r.a.mock.total, 0)
  const hasCut = rule.pass != null || groups.some((g) => g.min != null)
  const status: Reading['status'] = !answered ? 'vazio'
    : coverage < 0.5 ? 'cedo'
    : !hasCut ? 'medio'
    : (rule.pass != null && total.high < rule.pass) || groups.some((g) => failsMin(g, g.high)) ? 'abaixo'
    : (rule.pass == null || total.low >= rule.pass) && !groups.some((g) => failsMin(g, g.low)) ? 'acima'
    : 'linha'

  return {
    plan, rule, max, ...total, mid: Math.round(guess(rows, (r) => r.share).mid), groups, coverage, answered, status,
    areas: rows.filter((r) => r.id).map((r) => ({
      key: r.id, name: rule.names?.[r.id] ?? data.subjects[r.id]?.name ?? '(disciplina removida)', group: r.g,
      questions: rule.groups[r.g].q * r.share,
      daily: r.a.daily, mock: r.a.mock,
      points: Math.min(ENOUGH, r.raw),
      score: r.miss > 0 ? null : r.rate,
      gain: r.miss > 0 ? null : rule.groups[r.g].q * r.share * ptsOf(r) * Math.max(0, TARGET - r.rate),
      next: [...r.a.topics].sort((x, y) => (plan.relevance?.[y.id] ?? 0) - (plan.relevance?.[x.id] ?? 0)).slice(0, 2),
    })),
  }
}

/** a parte de baixo da faixa não alcança o mínimo do grupo */
export const atRisk = (g: GroupReading) => failsMin(g, g.low)

export interface MockSize { q: number; minutes: number }
/** meia prova (semanal) e prova inteira (mensal) */
export function mockSizes(rule: ExamRule): MockSize[] {
  if (rule.unit === 'percent') return [{ q: 40, minutes: 120 }]
  const q = rule.groups.reduce((s, g) => s + g.q, 0)
  const half = Math.round(q / 2)
  return [{ q: half, minutes: Math.round((rule.minutes * half) / q) }, { q, minutes: rule.minutes }]
}

/** quantas questões de cada matéria pôr no caderno do TEC */
export function mockRecipe(r: Reading, n: number): { subjectId: ID; name: string; q: number }[] {
  const per = split(n, r.rule.groups.map((g) => g.q))
  return r.rule.groups.flatMap((_, g) => {
    const list = r.areas.filter((a) => a.group === g)
    const q = split(per[g], list.map((a) => a.questions))
    return list.map((a, i) => ({ subjectId: a.key, name: a.name, q: q[i] }))
  }).filter((x) => x.q > 0)
}
